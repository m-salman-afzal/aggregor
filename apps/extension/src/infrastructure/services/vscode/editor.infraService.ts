import {Context, Effect, Layer} from "effect";

import {IEditorInfraService, IEditorInfraServiceErrors} from "@/interfaces/editor.infraService.interface.ts";
import {VS_CODE_COMMANDS} from "@pkg/constants/src/vscode.constant.ts";
import {VsCodeApi} from "@pkg/vscode/src/vscode.api.ts";

import type {CommentThreadLocation} from "@/interfaces/editor.infraService.interface.ts";

export class EditorInfraService extends Context.Service<EditorInfraService>()(
  "aggregor-app/infrastructure/services/vscode/editor.infraService/EditorInfraService",
  {
    make: Effect.fn("EditorInfraService.make")(function* () {
      const vsCodeApi = yield* VsCodeApi;

      const showCommentThreadDocument = Effect.fn("EditorInfraService.showCommentThreadDocument")(function* (
        commentThreadLocation: CommentThreadLocation
      ) {
        const documentUri =
          commentThreadLocation.fileVersionDocumentUri === undefined
            ? vsCodeApi.Uri.file(commentThreadLocation.filePath)
            : vsCodeApi.Uri.parse(commentThreadLocation.fileVersionDocumentUri);
        // VS Code anchors a thread, and its focus command, to the thread's last line.
        const commentEndLine = commentThreadLocation.endLine - 1;

        yield* Effect.tryPromise({
          catch: (cause) => IEditorInfraServiceErrors.DocumentNotShownError.make({cause}),
          try: () =>
            vsCodeApi.window.showTextDocument(documentUri, {
              preserveFocus: false,
              selection: new vsCodeApi.Range(commentEndLine, 0, commentEndLine, 0)
            })
        });
      });

      // The API can't expand a thread; VS Code's own command expands the one on the cursor's line.
      const showCommentThread = Effect.fn("EditorInfraService.showCommentThread")(function* (
        commentThreadLocation: CommentThreadLocation
      ) {
        yield* showCommentThreadDocument(commentThreadLocation);
        yield* Effect.promise(() => vsCodeApi.commands.executeCommand(VS_CODE_COMMANDS.FOCUS_COMMENT_ON_CURRENT_LINE));
      });

      return {showCommentThread};
    })
  }
) {
  public static readonly layer = Layer.effect(IEditorInfraService, this.make());
}
