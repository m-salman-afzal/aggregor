import {Array, Config, Context, Effect, Layer, Result, String} from "effect";
import {SecureRandom} from "effect/crypto";

import {SESSIONS_WEBVIEW, SESSIONS_WEBVIEW_HTML} from "@pkg/constants/src/sessionsView.constant.ts";
import {WHATS_NEW_FILES} from "@pkg/constants/src/whatsNew.constant.ts";
import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";
import {VsCodeApi} from "@pkg/vscode/src/vscode.api.ts";

import type {Uri, Webview} from "vscode";

import type {SessionListItemDto} from "@/dtos/session.dto.ts";

class SessionsPageUtilsErrors extends TaggedErrors({
  AgentWithoutIconError: {}
}) {}

export class SessionsPageUtils extends Context.Service<SessionsPageUtils>()(
  "aggregor-app/presentation/views/sessions/sessionsPage.utils/SessionsPageUtils",
  {
    make: Effect.fn("SessionsPageUtils.make")(function* () {
      const vsCodeApi = yield* VsCodeApi;
      const secureRandom = yield* SecureRandom.SecureRandom;

      const setUpWebviewOptions = Effect.fn("SessionsPageUtils.setUpWebviewOptions")(function* (webview: Webview) {
        yield* Effect.sync(() => {
          webview.options = {enableScripts: true, localResourceRoots: [vsCodeApi.extensionUri]};
        });
      });

      // Changing localResourceRoots makes VS Code reload the page, which asks to be drawn again.
      const allowIconFolder = Effect.fn("SessionsPageUtils.allowIconFolder")(function* (
        webview: Webview,
        iconFileUri: Uri
      ) {
        const iconFolderUri = vsCodeApi.Uri.joinPath(iconFileUri, "..");
        const allowedFolderUris =
          webview.options.localResourceRoots === undefined ? [] : webview.options.localResourceRoots;
        const isAllowed = Array.some(allowedFolderUris, (allowedFolderUri) =>
          String.startsWith(`${allowedFolderUri.toString()}/`)(`${iconFolderUri.toString()}/`)
        );
        if (isAllowed) return;

        yield* Effect.sync(() => {
          webview.options = {...webview.options, localResourceRoots: [...allowedFolderUris, iconFolderUri]};
        });
      });

      const makeIconWebviewUri = Effect.fn("SessionsPageUtils.makeIconWebviewUri")(function* (
        webview: Webview,
        iconPath: string
      ) {
        const iconFileUri = vsCodeApi.Uri.file(iconPath);
        yield* allowIconFolder(webview, iconFileUri);

        return webview.asWebviewUri(iconFileUri).toString();
      });

      const makeClipWebviewUri = Effect.fn("SessionsPageUtils.makeClipWebviewUri")(function* (
        webview: Webview,
        clipPath: string
      ) {
        const clipFileUri = vsCodeApi.Uri.joinPath(vsCodeApi.extensionUri, ...WHATS_NEW_FILES.NOTES_FOLDER, clipPath);

        return webview.asWebviewUri(clipFileUri).toString();
      });

      const getAgentIconUri = Effect.fn("SessionsPageUtils.getAgentIconUri")(
        function* (webview: Webview, sessionListItem: SessionListItemDto) {
          const iconPath = yield* Result.fromNullishOr(sessionListItem.icon, () =>
            SessionsPageUtilsErrors.AgentWithoutIconError.make()
          ).pipe(Effect.fromResult);

          return {agentIconUri: yield* makeIconWebviewUri(webview, iconPath)};
        },
        Effect.catchTag("AgentWithoutIconError", () => Effect.succeed({}))
      );

      const makeBuiltPageHtml = Effect.fn("SessionsPageUtils.makeBuiltPageHtml")(function* (
        webview: Webview,
        nonce: string
      ) {
        const buildFolderUri = vsCodeApi.Uri.joinPath(vsCodeApi.extensionUri, SESSIONS_WEBVIEW.BUILD_FOLDER);
        const styleUri = webview.asWebviewUri(vsCodeApi.Uri.joinPath(buildFolderUri, SESSIONS_WEBVIEW.STYLE_FILE_NAME));
        const scriptUri = webview.asWebviewUri(
          vsCodeApi.Uri.joinPath(buildFolderUri, SESSIONS_WEBVIEW.SCRIPT_FILE_NAME)
        );

        return SESSIONS_WEBVIEW_HTML.BUILT({
          cspSource: webview.cspSource,
          nonce,
          scriptUri: scriptUri.toString(),
          styleUri: styleUri.toString()
        });
      });

      const makeWebviewHtml = Effect.fn("SessionsPageUtils.makeWebviewHtml")(function* (webview: Webview) {
        const developmentServerUrl = yield* Config.withDefault(
          Config.String(SESSIONS_WEBVIEW.DEVELOPMENT_SERVER_URL_VARIABLE),
          ""
        );
        const nonce = yield* secureRandom.uuidV4();
        if (developmentServerUrl === "") return yield* makeBuiltPageHtml(webview, nonce);

        const developmentServerSocketUrl = String.replace(
          SESSIONS_WEBVIEW.HTTP_SCHEME_PATTERN,
          "ws"
        )(developmentServerUrl);

        return SESSIONS_WEBVIEW_HTML.DEVELOPMENT_SERVER({
          cspSource: webview.cspSource,
          developmentServerSocketUrl,
          developmentServerUrl,
          nonce
        });
      });

      return {getAgentIconUri, makeClipWebviewUri, makeIconWebviewUri, makeWebviewHtml, setUpWebviewOptions};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(Layer.provide(SecureRandom.layerWebCrypto));
}
