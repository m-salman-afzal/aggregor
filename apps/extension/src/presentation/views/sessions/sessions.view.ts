import {Array, Context, Effect, Latch, Layer, Match, Schema, Stream, SubscriptionRef} from "effect";

import {SessionController} from "@/controllers/session.controller.ts";
import {SessionProcessController} from "@/controllers/sessionProcess.controller.ts";
import {SkillController} from "@/controllers/skill.controller.ts";
import {WhatsNewController} from "@/controllers/whatsNew.controller.ts";
import {SessionsDrawingUtils} from "@/views/sessions/sessionsDrawing.utils.ts";
import {SessionsPageUtils} from "@/views/sessions/sessionsPage.utils.ts";
import {AGENT_SETTINGS} from "@pkg/constants/src/agent.constant.ts";
import {SETTINGS_SECTION} from "@pkg/constants/src/app.constant.ts";
import {
  SESSION_LISTS,
  SESSIONS_VIEW,
  SESSIONS_VIEW_SETTINGS,
  SESSIONS_WEBVIEW_COMMANDS,
  SESSIONS_WEBVIEW_MESSAGE_TAGS
} from "@pkg/constants/src/sessionsView.constant.ts";
import {VSCODE_LOOK} from "@pkg/constants/src/settings.constant.ts";
import {TRACE_SPAN_OPTIONS} from "@pkg/constants/src/tracing.constant.ts";
import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";
import {VsCodeApi} from "@pkg/vscode/src/vscode.api.ts";
import {VscodeUtils} from "@pkg/vscode/src/vscode.utils.ts";

import type {Scope} from "effect";
import type {WebviewView} from "vscode";

import type {SessionListChangeDto} from "@/dtos/session.dto.ts";
import type {SessionProcessesDto} from "@/dtos/sessionProcess.dto.ts";
import type {CommandRequest, OpenDropdownSessionIds} from "@/views/sessions/sessions.view.type.ts";

class SessionsViewErrors extends TaggedErrors({
  RowCommandFailedError: {cause: Schema.Unknown, commandId: Schema.String}
}) {}

const SessionsWebviewMessageSchema = Schema.TaggedUnion({
  [SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_BRANCHES]: {projectPath: Schema.String},
  [SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_IMPORTABLE_SESSIONS]: {projectPath: Schema.String},
  [SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_LEFTOVERS]: {projectPath: Schema.String},
  [SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_PULL_REQUESTS]: {sessionId: Schema.String},
  [SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_SKILLS]: {},
  [SESSIONS_WEBVIEW_MESSAGE_TAGS.READY]: {},
  [SESSIONS_WEBVIEW_MESSAGE_TAGS.RUN_COMMAND]: {
    commandArgument: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
    commandId: Schema.Literals(SESSIONS_WEBVIEW_COMMANDS)
  },
  [SESSIONS_WEBVIEW_MESSAGE_TAGS.SHOW_MORE_SESSIONS]: {
    listId: Schema.Literals([SESSION_LISTS.ARCHIVE, SESSION_LISTS.SESSIONS]),
    projectPath: Schema.String
  },
  [SESSIONS_WEBVIEW_MESSAGE_TAGS.WATCH_SESSION_PROCESSES]: {sessionIds: Schema.Array(Schema.String)}
});

export class SessionsView extends Context.Service<SessionsView>()(
  "aggregor-app/presentation/views/sessions/sessions.view/SessionsView",
  {
    make: Effect.fn("SessionsView.make")(function* () {
      const sessionController = yield* SessionController;
      const sessionProcessController = yield* SessionProcessController;
      const skillController = yield* SkillController;
      const whatsNewController = yield* WhatsNewController;
      const sessionsDrawingUtils = yield* SessionsDrawingUtils;
      const sessionsPageUtils = yield* SessionsPageUtils;
      const vsCodeApi = yield* VsCodeApi;
      const vscodeUtils = yield* VscodeUtils;
      const openDropdownSessionIds: OpenDropdownSessionIds = yield* SubscriptionRef.make<readonly string[]>([]);
      const pageDrawnLatch = yield* Latch.make(true);

      const redrawChange = Effect.fn("SessionsView.redrawChange", TRACE_SPAN_OPTIONS.SESSIONS_VIEW_DRAWING)(
        function* (sessionListChange: SessionListChangeDto) {
          yield* sessionsDrawingUtils.drawChange(sessionListChange);
        },
        Effect.catchTag("WebviewNotShownError", () => Effect.void),
        Effect.catch((drawError) => Effect.logWarning("Could not redraw the Sessions view", drawError))
      );

      const redrawSessionProcesses = Effect.fn(
        "SessionsView.redrawSessionProcesses",
        TRACE_SPAN_OPTIONS.SESSIONS_VIEW_DRAWING
      )(
        function* (sessionProcesses: SessionProcessesDto) {
          yield* sessionsDrawingUtils.drawSessionProcesses(sessionProcesses);
        },
        Effect.catchTag("WebviewNotShownError", () => Effect.void)
      );

      const redrawViewedSession = Effect.fn(
        "SessionsView.redrawViewedSession",
        TRACE_SPAN_OPTIONS.SESSIONS_VIEW_DRAWING
      )(
        function* () {
          yield* sessionsDrawingUtils.drawViewedSession;
        },
        Effect.catchTag("WebviewNotShownError", () => Effect.void)
      );

      const runRowCommand = Effect.fn("SessionsView.runRowCommand")(function* (
        commandId: string,
        commandArgument: CommandRequest | undefined
      ) {
        const commandArguments = commandArgument === undefined ? [] : [commandArgument];
        yield* Effect.annotateCurrentSpan({commandId});

        yield* Effect.tryPromise({
          catch: (cause) => SessionsViewErrors.RowCommandFailedError.make({cause, commandId}),
          try: () => vsCodeApi.commands.executeCommand(commandId, ...commandArguments)
        });
      });

      // Until VS Code first shows the view there are no counts to draw, and a failed read leaves them as they were.
      const updateWaitingCounts = Effect.fn(
        "SessionsView.updateWaitingCounts",
        TRACE_SPAN_OPTIONS.SESSIONS_VIEW_DRAWING
      )(
        function* () {
          yield* sessionsDrawingUtils.drawWaitingCounts;
        },
        Effect.ignore({log: "Debug", message: "Could not update the Sessions view's badge and counts"})
      );

      const redrawAppearance = Effect.fn("SessionsView.redrawAppearance", TRACE_SPAN_OPTIONS.SESSIONS_VIEW_DRAWING)(
        function* () {
          yield* sessionsDrawingUtils.drawAppearance;
        },
        Effect.catchTag("WebviewNotShownError", () => Effect.void)
      );

      const redrawAgents = Effect.fn("SessionsView.redrawAgents", TRACE_SPAN_OPTIONS.SESSIONS_VIEW_DRAWING)(
        function* () {
          yield* sessionsDrawingUtils.drawAgents;
        },
        Effect.catchTag("WebviewNotShownError", () => Effect.void),
        Effect.catch((drawError) => Effect.logWarning("Could not redraw the Sessions view's agents", drawError))
      );

      const redrawVsCodeLook = Effect.fn("SessionsView.redrawVsCodeLook", TRACE_SPAN_OPTIONS.SESSIONS_VIEW_DRAWING)(
        function* () {
          yield* sessionsDrawingUtils.drawVsCodeLook;
        },
        Effect.catchTag("WebviewNotShownError", () => Effect.void)
      );

      const redrawAppUpdate = Effect.fn("SessionsView.redrawAppUpdate", TRACE_SPAN_OPTIONS.SESSIONS_VIEW_DRAWING)(
        function* () {
          yield* sessionsDrawingUtils.drawAppUpdate;
        },
        Effect.catchTag("WebviewNotShownError", () => Effect.void)
      );

      const showProgressUntilPageDrawn = Effect.fn("SessionsView.showProgressUntilPageDrawn")(function* () {
        yield* Latch.close(pageDrawnLatch);
        yield* Effect.forkScoped(
          vscodeUtils.runWithProgressIndicator({location: {viewId: SESSIONS_VIEW.ID}}, Latch.await(pageDrawnLatch))
        );
      });

      const drawWholePage = Effect.fn("SessionsView.drawWholePage", TRACE_SPAN_OPTIONS.SESSIONS_VIEW_DRAWING)(
        function* () {
          yield* sessionsDrawingUtils.drawEverything;
        },
        Effect.ensuring(Latch.open(pageDrawnLatch))
      );

      const handleWebviewMessage = Effect.fn("SessionsView.handleWebviewMessage", TRACE_SPAN_OPTIONS.COMMAND)(
        function* (webviewMessage: unknown) {
          const sessionsWebviewMessage = yield* vscodeUtils.decodeVsCodeArgument(
            SessionsWebviewMessageSchema,
            webviewMessage
          );

          yield* Match.valueTags(sessionsWebviewMessage, {
            [SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_BRANCHES]: (listBranches) =>
              sessionsDrawingUtils.drawBranches(listBranches.projectPath),
            [SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_IMPORTABLE_SESSIONS]: (listImportableSessions) =>
              sessionsDrawingUtils.drawImportableSessions(listImportableSessions.projectPath),
            [SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_LEFTOVERS]: (listLeftovers) =>
              sessionsDrawingUtils.drawLeftovers(listLeftovers.projectPath),
            [SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_PULL_REQUESTS]: (listPullRequests) =>
              sessionsDrawingUtils.drawPullRequests(listPullRequests.sessionId),
            [SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_SKILLS]: () => sessionsDrawingUtils.drawSkills,
            [SESSIONS_WEBVIEW_MESSAGE_TAGS.READY]: () => drawWholePage(),
            [SESSIONS_WEBVIEW_MESSAGE_TAGS.RUN_COMMAND]: (runCommand) =>
              runRowCommand(runCommand.commandId, runCommand.commandArgument),
            [SESSIONS_WEBVIEW_MESSAGE_TAGS.SHOW_MORE_SESSIONS]: (showMoreSessions) =>
              sessionsDrawingUtils.drawMoreSessions(showMoreSessions),
            [SESSIONS_WEBVIEW_MESSAGE_TAGS.WATCH_SESSION_PROCESSES]: (watchSessionProcesses) =>
              SubscriptionRef.set(openDropdownSessionIds, watchSessionProcesses.sessionIds)
          });
        },
        Effect.catch((messageError) => Effect.logWarning("Could not answer the Sessions view's webview", messageError))
      );

      const attachWebviewView = Effect.fn("SessionsView.attachWebviewView")(function* (webviewView: WebviewView) {
        yield* showProgressUntilPageDrawn();
        yield* sessionsPageUtils.setUpWebviewOptions(webviewView.webview);
        const webviewHtml = yield* sessionsPageUtils.makeWebviewHtml(webviewView.webview);
        yield* Effect.sync(() => {
          webviewView.webview.html = webviewHtml;
        });
        yield* sessionsDrawingUtils.setShownWebviewView(webviewView);
        yield* updateWaitingCounts();
      });

      const detachWebviewView = Effect.fn("SessionsView.detachWebviewView")(function* () {
        yield* sessionsDrawingUtils.clearShownWebviewView;
        yield* SubscriptionRef.set(openDropdownSessionIds, []);
        yield* Latch.open(pageDrawnLatch);
      });

      const makeRunPromise = Effect.fn("SessionsView.makeRunPromise")(function* () {
        const sessionsViewContext = yield* Effect.context<Scope.Scope>();
        const runPromise = Effect.runPromiseWith(sessionsViewContext);

        return runPromise;
      });

      // VS Code disposes the webview's events with it; the page stays alive while hidden, to raise desktop notifications.
      const registerWebviewViewProvider = Effect.fn("SessionsView.registerWebviewViewProvider")(function* () {
        const runPromise = yield* makeRunPromise();

        yield* vscodeUtils.acquireScopedDisposable(() =>
          vsCodeApi.window.registerWebviewViewProvider(
            SESSIONS_VIEW.ID,
            {
              resolveWebviewView: (webviewView) => {
                webviewView.webview.onDidReceiveMessage((webviewMessage) =>
                  runPromise(handleWebviewMessage(webviewMessage))
                );
                webviewView.onDidDispose(() => runPromise(detachWebviewView()));

                return runPromise(attachWebviewView(webviewView));
              }
            },
            {webviewOptions: {retainContextWhenHidden: true}}
          )
        );
      });

      const watchSettingChanges = Effect.fn("SessionsView.watchSettingChanges")(function* (
        settingKeys: readonly string[]
      ) {
        const configChanges = yield* vscodeUtils.streamVsCodeEvent(vsCodeApi.workspace.onDidChangeConfiguration);

        return Stream.filter(configChanges, (configChange) =>
          Array.some(settingKeys, (settingKey) =>
            configChange.affectsConfiguration(`${SETTINGS_SECTION}.${settingKey}`)
          )
        );
      });

      const watchVsCodeLookChanges = Effect.fn("SessionsView.watchVsCodeLookChanges")(function* () {
        const configChanges = yield* vscodeUtils.streamVsCodeEvent(vsCodeApi.workspace.onDidChangeConfiguration);

        return Stream.filter(configChanges, (configChange) =>
          Array.some(VSCODE_LOOK.SETTINGS, (lookSetting) =>
            configChange.affectsConfiguration(`${lookSetting.settingsSection}.${lookSetting.settingKey}`)
          )
        );
      });

      // Polled every 2 seconds, so its redraws go untraced.
      const startSessionProcessRedraws = Effect.fn("SessionsView.startSessionProcessRedraws")(function* () {
        const sessionProcessReadings = yield* sessionProcessController.watchSessionProcessesForSessionsView(
          SubscriptionRef.changes(openDropdownSessionIds)
        );

        yield* sessionProcessReadings.pipe(
          Stream.runForEach((sessionProcesses) =>
            Effect.withTracerEnabled(redrawSessionProcesses(sessionProcesses), false)
          ),
          Effect.forkScoped
        );
      });

      const startSettingRedraws = Effect.fn("SessionsView.startSettingRedraws")(function* () {
        const appearanceChanges = yield* watchSettingChanges([
          SESSIONS_VIEW_SETTINGS.FONT_SIZE,
          SESSIONS_VIEW_SETTINGS.ACCENT_COLOR
        ]);
        const agentSettingChanges = yield* watchSettingChanges([
          AGENT_SETTINGS.AGENTS,
          AGENT_SETTINGS.DEFAULT_AGENT,
          AGENT_SETTINGS.SKIP_AGENT_PICKER
        ]);
        const vsCodeLookChanges = yield* watchVsCodeLookChanges();

        yield* appearanceChanges.pipe(
          Stream.runForEach(() => redrawAppearance()),
          Effect.forkScoped
        );
        yield* agentSettingChanges.pipe(
          Stream.runForEach(() => redrawAgents()),
          Effect.forkScoped
        );
        yield* vsCodeLookChanges.pipe(
          Stream.runForEach(() => redrawVsCodeLook()),
          Effect.forkScoped
        );
      });

      yield* registerWebviewViewProvider();
      const sessionListChanges = yield* sessionController.watchSessionListChangesForSessionsView;
      const viewedSessionIds = yield* sessionController.watchViewedSessionIdsForSessionsView;

      // The counts read every stored session's status after each change, so they go untraced.
      yield* sessionListChanges.pipe(
        Stream.runForEach((sessionListChange) =>
          Effect.andThen(redrawChange(sessionListChange), Effect.withTracerEnabled(updateWaitingCounts(), false))
        ),
        Effect.forkScoped
      );
      const agentSkillInstalls = yield* skillController.watchAgentSkillInstallsForSessionsView;

      yield* viewedSessionIds.pipe(
        Stream.runForEach(() => redrawViewedSession()),
        Effect.forkScoped
      );
      yield* agentSkillInstalls.pipe(
        Stream.runForEach(() => redrawAgents()),
        Effect.forkScoped
      );
      const whatsNewRequests = yield* whatsNewController.watchWhatsNewRequestsForSessionsView;
      const availableVersions = yield* whatsNewController.watchAvailableVersionForSessionsView;
      yield* whatsNewRequests.pipe(
        Stream.runForEach(() => sessionsDrawingUtils.showWhatsNew),
        Effect.forkScoped
      );
      yield* availableVersions.pipe(
        Stream.runForEach(() => redrawAppUpdate()),
        Effect.forkScoped
      );
      yield* startSessionProcessRedraws();
      yield* startSettingRedraws();

      return {};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(
    Layer.provide([
      SessionController.layer,
      SessionProcessController.layer,
      SkillController.layer,
      WhatsNewController.layer,
      SessionsDrawingUtils.layer,
      SessionsPageUtils.layer
    ])
  );
}
