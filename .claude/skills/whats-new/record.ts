import fileSystem from "node:fs";
import path from "node:path";

import {findWorkbenchPage} from "../verify-in-vscode/cdp.ts";

interface ClipArea {
  readonly height: number;
  readonly left: number;
  readonly top: number;
  readonly width: number;
}

interface EncodedClip {
  readonly frames: readonly ScreencastFrame[];
  readonly height: number;
  readonly width: number;
}

interface ScreencastFrame {
  readonly data: string;
  readonly timestamp: number;
}

const FRAME_BATCH_SIZE = 20;
const FRAME_QUALITY = 0.8;
const LAST_FRAME_HOLD_MS = 1500;
const MIN_FRAME_MS = 80;
const FRAME_CHUNK_NAMES = new Set(["ALPH", "VP8 ", "VP8L"]);
// VP8X's flags: animation alone, or animation with alpha.
const ANIMATION_FLAGS = 0x02;
const ANIMATION_WITH_ALPHA_FLAGS = 0x12;

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null;

const isEncodedClip = (value: unknown): value is EncodedClip =>
  isRecord(value) && Array.isArray(value.frames) && typeof value.width === "number" && typeof value.height === "number";

const openWorkbenchSocket = async () => {
  const workbenchPage = await findWorkbenchPage();
  if (workbenchPage === undefined) throw new Error("No headless VS Code is running; run the verify skill's `start`.");
  const socket = new WebSocket(workbenchPage.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve);
    socket.addEventListener("error", reject);
  });

  return socket;
};

const makeCdpSender = (socket: WebSocket) => {
  let nextMessageId = 0;
  const pendingReplies = new Map<number, (reply: Readonly<Record<string, unknown>>) => void>();
  socket.addEventListener("message", (messageEvent) => {
    const message: unknown = JSON.parse(String(messageEvent.data));
    if (!isRecord(message) || typeof message.id !== "number") return;
    const resolveReply = pendingReplies.get(message.id);
    pendingReplies.delete(message.id);
    if (resolveReply !== undefined) resolveReply(message);
  });

  return async (method: string, parameters: Readonly<Record<string, unknown>> = {}) => {
    nextMessageId += 1;
    const messageId = nextMessageId;
    const reply = await new Promise<Readonly<Record<string, unknown>>>((resolve) => {
      pendingReplies.set(messageId, resolve);
      socket.send(JSON.stringify({id: messageId, method, params: parameters}));
    });
    if (isRecord(reply.error)) throw new Error(`${method} failed: ${String(reply.error.message)}`);

    return isRecord(reply.result) ? reply.result : {};
  };
};

// Chromium sends a frame only when the window repaints, so each frame lasts until the next one's timestamp.
const captureFrames = async (socket: WebSocket, recordingSeconds: number) => {
  const sendCdpCommand = makeCdpSender(socket);
  const screencastFrames: ScreencastFrame[] = [];
  socket.addEventListener("message", (messageEvent) => {
    const message: unknown = JSON.parse(String(messageEvent.data));
    if (!isRecord(message) || message.method !== "Page.screencastFrame" || !isRecord(message.params)) return;
    const frameParameters = message.params;
    const frameMetadata = isRecord(frameParameters.metadata) ? frameParameters.metadata : {};
    if (typeof frameParameters.data === "string" && typeof frameMetadata.timestamp === "number")
      screencastFrames.push({data: frameParameters.data, timestamp: frameMetadata.timestamp});
    sendCdpCommand("Page.screencastFrameAck", {sessionId: frameParameters.sessionId}).catch((ackError: unknown) => {
      process.stderr.write(`A frame wasn't acknowledged: ${String(ackError)}\n`);
    });
  });
  await sendCdpCommand("Page.startScreencast", {format: "jpeg", quality: 92});
  await new Promise((resolve) => {
    setTimeout(resolve, recordingSeconds * 1000);
  });
  await sendCdpCommand("Page.stopScreencast");

  return {screencastFrames, sendCdpCommand};
};

// VS Code's webviews can't play WebM or MP4, so each frame becomes a still WebP for an animated one.
const ENCODE_FRAMES_SCRIPT = `(async () => {
  const frames = window.__aggregorClipFrames;
  const area = window.__aggregorClipArea ?? {left: 0, top: 0, width: window.innerWidth, height: window.innerHeight};
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  const encodedFrames = [];
  let lastKeptTimestamp = -Infinity;
  for (const [frameIndex, frame] of frames.entries()) {
    const isLast = frameIndex === frames.length - 1;
    if (!isLast && frame.timestamp - lastKeptTimestamp < ${String(MIN_FRAME_MS / 1000)}) continue;
    lastKeptTimestamp = frame.timestamp;
    const bytes = Uint8Array.from(atob(frame.data), (character) => character.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], {type: "image/jpeg"}));
    const scale = image.width / window.innerWidth;
    canvas.width = Math.round(area.width * scale);
    canvas.height = Math.round(area.height * scale);
    context.drawImage(image, area.left * scale, area.top * scale, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
    const still = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", ${String(FRAME_QUALITY)}));
    const stillBytes = new Uint8Array(await still.arrayBuffer());
    let binary = "";
    for (const stillByte of stillBytes) binary += String.fromCharCode(stillByte);
    encodedFrames.push({data: btoa(binary), timestamp: frame.timestamp});
  }
  delete window.__aggregorClipFrames;
  delete window.__aggregorClipArea;
  return {frames: encodedFrames, height: canvas.height, width: canvas.width};
})()`;

const writeChunk = (fourCc: string, payload: Buffer) => {
  const chunkHeader = Buffer.alloc(8);
  chunkHeader.write(fourCc, 0, "ascii");
  chunkHeader.writeUInt32LE(payload.length, 4);

  return Buffer.concat([chunkHeader, payload, Buffer.alloc(payload.length % 2)]);
};

const writeUInt24 = (target: Buffer, value: number, offset: number) => {
  target.writeUIntLE(value, offset, 3);
};

// A still WebP is RIFF, WEBP, then its chunks; an animation frame keeps only its image data and alpha.
const readFrameChunks = (stillWebp: Buffer) => {
  const frameChunks: Buffer[] = [];
  for (let chunkOffset = 12; chunkOffset < stillWebp.length;) {
    const fourCc = stillWebp.toString("ascii", chunkOffset, chunkOffset + 4);
    const chunkSize = stillWebp.readUInt32LE(chunkOffset + 4);
    const chunkEnd = chunkOffset + 8 + chunkSize + (chunkSize % 2);
    if (FRAME_CHUNK_NAMES.has(fourCc)) frameChunks.push(stillWebp.subarray(chunkOffset, chunkEnd));
    chunkOffset = chunkEnd;
  }

  return Buffer.concat(frameChunks);
};

// Frames are full images drawn in place of the last (blend off, no disposal), each shown until the next one's time.
const writeAnimationFrame = (encodedClip: EncodedClip, frameImage: Buffer, frameIndex: number) => {
  const encodedFrame = encodedClip.frames[frameIndex];
  const nextFrame = encodedClip.frames[frameIndex + 1];
  const durationMs =
    encodedFrame === undefined || nextFrame === undefined
      ? LAST_FRAME_HOLD_MS
      : Math.round((nextFrame.timestamp - encodedFrame.timestamp) * 1000);
  const frameHeader = Buffer.alloc(16);
  writeUInt24(frameHeader, encodedClip.width - 1, 6);
  writeUInt24(frameHeader, encodedClip.height - 1, 9);
  writeUInt24(frameHeader, Math.min(durationMs, 0xffffff), 12);
  frameHeader.writeUInt8(0x02, 15);

  return writeChunk("ANMF", Buffer.concat([frameHeader, frameImage]));
};

const writeAnimatedWebp = (encodedClip: EncodedClip) => {
  const frameImages = encodedClip.frames.map((encodedFrame) =>
    readFrameChunks(Buffer.from(encodedFrame.data, "base64"))
  );
  const hasAlpha = frameImages.some((frameImage) => frameImage.includes("ALPH", 0, "ascii"));
  const canvasHeader = Buffer.alloc(10);
  canvasHeader.writeUInt8(hasAlpha ? ANIMATION_WITH_ALPHA_FLAGS : ANIMATION_FLAGS, 0);
  writeUInt24(canvasHeader, encodedClip.width - 1, 4);
  writeUInt24(canvasHeader, encodedClip.height - 1, 7);
  const webpBody = Buffer.concat([
    Buffer.from("WEBP", "ascii"),
    writeChunk("VP8X", canvasHeader),
    writeChunk("ANIM", Buffer.alloc(6)),
    ...frameImages.map((frameImage, frameIndex) => writeAnimationFrame(encodedClip, frameImage, frameIndex))
  ]);

  return Buffer.concat([writeChunk("RIFF", webpBody).subarray(0, 8), webpBody]);
};

const encodeClip = async (
  sendCdpCommand: ReturnType<typeof makeCdpSender>,
  screencastFrames: readonly ScreencastFrame[],
  clipArea: ClipArea | undefined
) => {
  await sendCdpCommand("Runtime.evaluate", {
    expression: `window.__aggregorClipFrames = []; window.__aggregorClipArea = ${JSON.stringify(clipArea)}`
  });
  const batchCount = Math.ceil(screencastFrames.length / FRAME_BATCH_SIZE);
  const batchStarts = Array.from(
    Array.from({length: batchCount}).keys(),
    (batchIndex) => batchIndex * FRAME_BATCH_SIZE
  );
  // Sent in order over one socket, so the window runs the pushes in order.
  await Promise.all(
    batchStarts.map((batchStart) =>
      sendCdpCommand("Runtime.evaluate", {
        expression: `window.__aggregorClipFrames.push(...${JSON.stringify(screencastFrames.slice(batchStart, batchStart + FRAME_BATCH_SIZE))})`
      })
    )
  );
  const encoding = await sendCdpCommand("Runtime.evaluate", {
    awaitPromise: true,
    expression: ENCODE_FRAMES_SCRIPT,
    returnByValue: true
  });
  const encodedClip = isRecord(encoding.result) ? encoding.result.value : undefined;
  if (!isEncodedClip(encodedClip)) throw new Error(`Encoding failed: ${JSON.stringify(encoding)}`);

  return writeAnimatedWebp(encodedClip);
};

const readClipArea = (clipAreaArgument: string | undefined): ClipArea | undefined => {
  if (clipAreaArgument === undefined) return undefined;
  const [left, top, width, height] = clipAreaArgument.split(",").map(Number);
  if ([left, top, width, height].some((areaPart) => areaPart === undefined || Number.isNaN(areaPart)))
    throw new Error("Pass the area as left,top,width,height in the window's CSS pixels.");

  return {height: Number(height), left: Number(left), top: Number(top), width: Number(width)};
};

const [clipPath = "", recordingSecondsArgument = "", clipAreaArgument] = process.argv.slice(2);
const recordingSeconds = Number(recordingSecondsArgument);
if (!path.isAbsolute(clipPath) || !clipPath.endsWith(".webp") || !(recordingSeconds > 0)) {
  process.stderr.write("Usage: record.ts <absolute clip path>.webp <seconds> [left,top,width,height]\n");
  process.exit(1);
}
const socket = await openWorkbenchSocket();
const capture = await captureFrames(socket, recordingSeconds);
if (capture.screencastFrames.length === 0) throw new Error("The window sent no frames.");
const clipBytes = await encodeClip(capture.sendCdpCommand, capture.screencastFrames, readClipArea(clipAreaArgument));
socket.close();
fileSystem.writeFileSync(clipPath, clipBytes);
process.stdout.write(
  `${clipPath} (${String(capture.screencastFrames.length)} frames, ${String(clipBytes.length)} bytes)\n`
);
