import {NodeServices} from "@effect/platform-node";
import {Array, Context, Effect, Layer, Result, String} from "effect";
import {FileSystem} from "effect/FileSystem";
import {Path} from "effect/Path";

import {AggregorFolderUtils} from "@/infraUtils/aggregorFolder.utils.ts";
import {IWhatsNewInfraService, IWhatsNewInfraServiceErrors} from "@/interfaces/whatsNew.infraService.interface.ts";
import {WHATS_NEW_FILES, WHATS_NEW_MARKDOWN} from "@pkg/constants/src/whatsNew.constant.ts";
import {VsCodeApi} from "@pkg/vscode/src/vscode.api.ts";

import type {ReleaseNoteItem, ReleaseNotes} from "@/interfaces/whatsNew.infraService.interface.ts";

export class WhatsNewInfraService extends Context.Service<WhatsNewInfraService>()(
  "aggregor-app/infrastructure/services/os/whatsNew.infraService/WhatsNewInfraService",
  {
    make: Effect.fn("WhatsNewInfraService.make")(function* () {
      const fileSystem = yield* FileSystem;
      const path = yield* Path;
      const vsCodeApi = yield* VsCodeApi;
      const aggregorFolderUtils = yield* AggregorFolderUtils;
      const aggregorFolderPath = yield* aggregorFolderUtils.getAggregorFolderPath;
      const seenVersionFilePath = path.join(aggregorFolderPath, WHATS_NEW_FILES.SEEN_VERSION_FILE_NAME);
      const notesFolderPath = path.join(vsCodeApi.extensionUri.fsPath, ...WHATS_NEW_FILES.NOTES_FOLDER);

      const readSeenVersion = Effect.fn("WhatsNewInfraService.readSeenVersion")(function* () {
        const seenVersionText = yield* Effect.mapError(fileSystem.readFileString(seenVersionFilePath), () =>
          IWhatsNewInfraServiceErrors.SeenVersionNotFoundError.make()
        );

        return String.trim(seenVersionText);
      });

      const saveSeenVersion = Effect.fn("WhatsNewInfraService.saveSeenVersion")(
        function* (version: string) {
          yield* Effect.annotateCurrentSpan({version});
          yield* fileSystem.makeDirectory(aggregorFolderPath, {recursive: true});
          yield* fileSystem.writeFileString(seenVersionFilePath, `${version}\n`);
        },
        Effect.mapError((cause) => IWhatsNewInfraServiceErrors.SeenVersionNotSavedError.make({cause}))
      );

      const makeReleaseNoteItem = Effect.fn("WhatsNewInfraService.makeReleaseNoteItem")(function* (
        title: string,
        bodyLines: readonly string[]
      ) {
        const clipMatch = Result.fromOption(
          Array.findFirst(bodyLines, (bodyLine) => WHATS_NEW_MARKDOWN.CLIP_LINE.test(bodyLine)),
          () => undefined
        );
        const descriptionLines = Array.filter(bodyLines, (bodyLine) => !WHATS_NEW_MARKDOWN.CLIP_LINE.test(bodyLine));
        const clipPath = Result.isSuccess(clipMatch)
          ? String.replace(WHATS_NEW_MARKDOWN.CLIP_LINE, "$<clipPath>")(clipMatch.success)
          : "";
        const releaseNoteItem: ReleaseNoteItem = {
          ...(clipPath === "" ? {} : {clipPath}),
          description: Array.join(Array.filter(descriptionLines, String.isNonEmpty), " "),
          title
        };

        return releaseNoteItem;
      });

      // Each `## Title` line starts an item that runs to the next one; text above the first is left out.
      const readReleaseNoteItems = Effect.fn("WhatsNewInfraService.readReleaseNoteItems")(function* (
        notesText: string
      ) {
        const itemTexts = Array.drop(String.split(WHATS_NEW_MARKDOWN.ITEM_HEADING)(notesText), 1);

        return yield* Effect.forEach(
          itemTexts,
          (itemText) => {
            const [titleLine, ...bodyLines] = String.split(WHATS_NEW_MARKDOWN.LINE_BREAK)(itemText);

            return makeReleaseNoteItem(String.trim(titleLine), Array.map(bodyLines, String.trim));
          },
          {concurrency: "unbounded"}
        );
      });

      const readReleaseNotes = Effect.fn("WhatsNewInfraService.readReleaseNotes")(
        function* (notesFileName: string) {
          yield* Effect.annotateCurrentSpan({notesFileName});
          const notesText = yield* fileSystem.readFileString(path.join(notesFolderPath, notesFileName));
          const isUnreleased = notesFileName === WHATS_NEW_FILES.UNRELEASED_NOTES_FILE_NAME;
          const releaseNotes: ReleaseNotes = {
            isUnreleased,
            items: yield* readReleaseNoteItems(notesText),
            version: isUnreleased ? "" : path.basename(notesFileName, WHATS_NEW_FILES.NOTES_EXTENSION)
          };

          return [releaseNotes];
        },
        Effect.catch((readError) => Effect.as(Effect.logDebug("Could not read release notes", readError), []))
      );

      const listReleaseNotes = Effect.fn("WhatsNewInfraService.listReleaseNotes")(function* () {
        const entryNames = yield* Effect.orElseSucceed(fileSystem.readDirectory(notesFolderPath), () => []);
        const notesFileNames = Array.filter(
          entryNames,
          (entryName) =>
            WHATS_NEW_FILES.RELEASED_NOTES_FILE_NAME.test(entryName) ||
            entryName === WHATS_NEW_FILES.UNRELEASED_NOTES_FILE_NAME
        );
        const releaseNotes = yield* Effect.forEach(notesFileNames, (notesFileName) => readReleaseNotes(notesFileName), {
          concurrency: "unbounded"
        });

        return Array.flatten(releaseNotes);
      });

      return {
        listReleaseNotes: listReleaseNotes(),
        readSeenVersion: readSeenVersion(),
        saveSeenVersion
      };
    })
  }
) {
  public static readonly layer = Layer.effect(IWhatsNewInfraService, this.make()).pipe(
    Layer.provide([AggregorFolderUtils.layer, NodeServices.layer])
  );
}
