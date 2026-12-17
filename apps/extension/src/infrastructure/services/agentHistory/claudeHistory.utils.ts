import {NodeServices} from "@effect/platform-node";
import {Array, Context, Effect, Layer, Result, Schema, String} from "effect";
import {FileSystem} from "effect/FileSystem";
import {Path} from "effect/Path";

import {AgentHistoryUtils} from "@/infraServices/agentHistory/agentHistory.utils.ts";
import {CLAUDE_HISTORY, CLAUDE_HISTORY_LINE_TYPES} from "@pkg/constants/src/agentHistory.constant.ts";

import type {AgentConversation} from "@/interfaces/agentHistory.infraService.interface.ts";

const ClaudeHistoryLineJson = Schema.fromJsonString(
  Schema.Struct({
    aiTitle: Schema.optional(Schema.String),
    customTitle: Schema.optional(Schema.String),
    isMeta: Schema.optional(Schema.Boolean),
    message: Schema.optional(
      Schema.Struct({
        content: Schema.Union([
          Schema.String,
          Schema.Array(Schema.Struct({text: Schema.optional(Schema.String), type: Schema.String}))
        ])
      })
    ),
    type: Schema.String
  })
);

type ClaudeHistoryLine = typeof ClaudeHistoryLineJson.Type;

export class ClaudeHistoryUtils extends Context.Service<ClaudeHistoryUtils>()(
  "aggregor-app/infrastructure/services/agentHistory/claudeHistory.utils/ClaudeHistoryUtils",
  {
    make: Effect.fn("ClaudeHistoryUtils.make")(function* () {
      const agentHistoryUtils = yield* AgentHistoryUtils;
      const fileSystem = yield* FileSystem;
      const path = yield* Path;

      const findClaudeTitle = Effect.fn("ClaudeHistoryUtils.findClaudeTitle")(function* (
        tailLines: readonly ClaudeHistoryLine[]
      ) {
        const customTitles = Array.flatMap(tailLines, (historyLine) =>
          historyLine.customTitle === undefined ? [] : [historyLine.customTitle]
        );
        const aiTitles = Array.flatMap(tailLines, (historyLine) =>
          historyLine.aiTitle === undefined ? [] : [historyLine.aiTitle]
        );
        const latestCustomTitle = customTitles.at(-1);

        return Result.fromNullishOr(
          latestCustomTitle === undefined ? aiTitles.at(-1) : latestCustomTitle,
          () => undefined
        );
      });

      const readPromptText = Effect.fn("ClaudeHistoryUtils.readPromptText")(function* (historyLine: ClaudeHistoryLine) {
        return Result.fromNullishOr(historyLine.message, () => undefined).pipe(
          Result.filterOrFail(
            () => historyLine.type === CLAUDE_HISTORY_LINE_TYPES.USER && historyLine.isMeta !== true,
            () => undefined
          ),
          Result.map((promptMessage) =>
            typeof promptMessage.content === "string"
              ? promptMessage.content
              : Array.join(
                  Array.flatMap(promptMessage.content, (contentPart) =>
                    contentPart.text === undefined ? [] : [contentPart.text]
                  ),
                  " "
                )
          ),
          Result.map(String.trim),
          Result.filterOrFail(
            (promptText) =>
              String.isNonEmpty(promptText) && !String.startsWith(CLAUDE_HISTORY.COMMAND_MARKUP_PREFIX)(promptText),
            () => undefined
          )
        );
      });

      const findFirstPrompt = Effect.fn("ClaudeHistoryUtils.findFirstPrompt")(function* (
        headLines: readonly ClaudeHistoryLine[]
      ) {
        const promptTexts = yield* Effect.forEach(headLines, readPromptText, {concurrency: "unbounded"});

        return Result.fromOption(Array.head(Array.getSuccesses(promptTexts)), () => undefined);
      });

      const readClaudeTitleText = Effect.fn("ClaudeHistoryUtils.readClaudeTitleText")(function* (
        conversationFilePath: string
      ) {
        const headText = yield* agentHistoryUtils.readFileSlice({
          byteCount: CLAUDE_HISTORY.HEAD_BYTES,
          filePath: conversationFilePath,
          position: 0n
        });
        const tailText = yield* agentHistoryUtils.readFileTail(conversationFilePath, CLAUDE_HISTORY.TAIL_BYTES);
        const headLines = yield* agentHistoryUtils.decodeJsonLines(ClaudeHistoryLineJson, headText);
        const tailLines = yield* agentHistoryUtils.decodeJsonLines(ClaudeHistoryLineJson, tailText);
        const claudeTitle = yield* findClaudeTitle(tailLines);
        const firstPrompt = yield* findFirstPrompt(headLines);

        return Result.orElse(claudeTitle, () => firstPrompt);
      });

      const readClaudeConversation = Effect.fn("ClaudeHistoryUtils.readClaudeConversation")(function* (
        conversationFilePath: string
      ) {
        const fileInfo = yield* fileSystem.stat(conversationFilePath);
        const titleText = yield* readClaudeTitleText(conversationFilePath);
        if (Result.isFailure(titleText)) return Result.failVoid;
        const agentConversation: AgentConversation = {
          agentSessionId: path.basename(conversationFilePath, CLAUDE_HISTORY.CONVERSATION_FILE_EXTENSION),
          title: yield* agentHistoryUtils.formatTextAsOneLineTitle(titleText.success),
          updatedAtMillis: fileInfo.mtime.pipe(
            Result.fromOption(() => undefined),
            Result.map((modifiedAt) => modifiedAt.getTime()),
            Result.getOrElse(() => 0)
          )
        };

        return Result.succeed(agentConversation);
      });

      // Its subagents' transcripts sit in a folder per conversation, so only the files at the top are conversations.
      const listClaudeConversations = Effect.fn("ClaudeHistoryUtils.listClaudeConversations")(function* (
        folderPath: string
      ) {
        const configFolderPath = yield* agentHistoryUtils.readFolderFromEnvironment(
          CLAUDE_HISTORY.CONFIG_FOLDER_ENV,
          CLAUDE_HISTORY.DEFAULT_CONFIG_FOLDER
        );
        const historyFolderPath = path.join(
          configFolderPath,
          CLAUDE_HISTORY.PROJECTS_FOLDER,
          String.replaceAll(
            CLAUDE_HISTORY.FOLDER_NAME_SYMBOL,
            CLAUDE_HISTORY.FOLDER_NAME_SYMBOL_REPLACEMENT
          )(folderPath)
        );
        yield* Effect.annotateCurrentSpan({historyFolderPath});
        yield* agentHistoryUtils.confirmHistoryFound(historyFolderPath);
        const fileNames = yield* fileSystem.readDirectory(historyFolderPath);
        const conversationResults = yield* Effect.forEach(
          Array.filter(fileNames, (fileName) => String.endsWith(CLAUDE_HISTORY.CONVERSATION_FILE_EXTENSION)(fileName)),
          (fileName) => readClaudeConversation(path.join(historyFolderPath, fileName)),
          {concurrency: CLAUDE_HISTORY.READ_CONCURRENCY}
        );

        return Array.getSuccesses(conversationResults);
      });

      return {listClaudeConversations};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(
    Layer.provide([AgentHistoryUtils.layer, NodeServices.layer])
  );
}
