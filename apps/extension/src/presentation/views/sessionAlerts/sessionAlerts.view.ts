import {Context, Effect, FiberMap, Layer, Schema} from "effect";

import {SessionAlertController} from "@/controllers/sessionAlert.controller.ts";
import {SessionsDrawingUtils} from "@/views/sessions/sessionsDrawing.utils.ts";
import {SESSION_COMMANDS} from "@pkg/constants/src/session.constant.ts";
import {
  SESSION_ALERT_BLOCKED_HEADLINES,
  SESSION_ALERT_HEADLINES,
  SESSION_ALERT_LABELS,
  SESSION_ALERTS_VIEW_GESTURES,
  SESSION_LINK
} from "@pkg/constants/src/sessionAlert.constant.ts";
import {StreamListenerUtils} from "@pkg/streams/src/streamListener.utils.ts";
import {VsCodeApi} from "@pkg/vscode/src/vscode.api.ts";
import {VscodeUtils} from "@pkg/vscode/src/vscode.utils.ts";

import type {Uri} from "vscode";

import type {SessionAlertDto} from "@/dtos/sessionAlert.dto.ts";
import type {SessionAlertNotification} from "@/views/sessions/sessions.view.type.ts";

type ShownAlerts = FiberMap.FiberMap<string>;

const AlertedSessionSchema = Schema.Struct({sessionId: Schema.String});

const RefusedSessionAlertSchema = Schema.Struct({
  headline: Schema.String,
  projectName: Schema.String,
  sessionId: Schema.String,
  statusMessage: Schema.optional(Schema.String)
});

export class SessionAlertsView extends Context.Service<SessionAlertsView>()(
  "aggregor-app/presentation/views/sessionAlerts/sessionAlerts.view/SessionAlertsView",
  {
    make: Effect.fn("SessionAlertsView.make")(function* () {
      const streamListenerUtils = yield* StreamListenerUtils;
      const sessionAlertController = yield* SessionAlertController;
      const sessionsDrawingUtils = yield* SessionsDrawingUtils;
      const vsCodeApi = yield* VsCodeApi;
      const vscodeUtils = yield* VscodeUtils;
      const shownAlerts: ShownAlerts = yield* FiberMap.make<string>();

      const getSessionAlertHeadline = Effect.fn("SessionAlertsView.getSessionAlertHeadline")(function* (
        sessionAlert: SessionAlertDto
      ) {
        if (sessionAlert.statusKind !== undefined)
          return SESSION_ALERT_BLOCKED_HEADLINES[sessionAlert.statusKind](sessionAlert.displayName);

        return SESSION_ALERT_HEADLINES[sessionAlert.status](sessionAlert.displayName);
      });

      // Opens the session as its row's click does, so a failure shows the same way.
      const openAlertedSession = Effect.fn("SessionAlertsView.openAlertedSession")(function* (sessionId: string) {
        yield* Effect.promise(() => vsCodeApi.commands.executeCommand(SESSION_COMMANDS.OPEN, {sessionId}));
      });

      // VS Code can't close the notification later, so it can outlive the state it tells about.
      const showInWindow = Effect.fn("SessionAlertsView.showInWindow")(function* (
        sessionAlertNotification: SessionAlertNotification
      ) {
        const alertText =
          sessionAlertNotification.statusMessage === undefined
            ? `${sessionAlertNotification.projectName}\n${sessionAlertNotification.headline}`
            : `${sessionAlertNotification.projectName}\n${sessionAlertNotification.headline}\n${sessionAlertNotification.statusMessage}`;
        const pickedAction = yield* Effect.promise(() =>
          vsCodeApi.window.showInformationMessage(alertText, SESSION_ALERT_LABELS.OPEN)
        );

        if (pickedAction === SESSION_ALERT_LABELS.OPEN) yield* openAlertedSession(sessionAlertNotification.sessionId);
      });

      // asExternalUri adds this window's id, so VS Code hands the link to the window that sent the notification.
      const makeSessionLink = Effect.fn("SessionAlertsView.makeSessionLink")(function* (sessionId: string) {
        const sessionLink = vsCodeApi.Uri.from({
          authority: vsCodeApi.extensionId,
          path: SESSION_LINK.OPEN_SESSION_PATH,
          query: `${SESSION_LINK.SESSION_ID_PARAMETER}=${sessionId}`,
          scheme: vsCodeApi.env.uriScheme
        });

        return yield* Effect.promise(() => vsCodeApi.env.asExternalUri(sessionLink));
      });

      // Only the Sessions view's page can raise a desktop notification, so without a live one the window shows its own.
      const showOnDesktop = Effect.fn("SessionAlertsView.showOnDesktop")(
        function* (sessionAlertNotification: SessionAlertNotification) {
          yield* sessionsDrawingUtils.drawSessionAlert(sessionAlertNotification);
        },
        (shownOnDesktop, sessionAlertNotification) =>
          Effect.catchTag(shownOnDesktop, "WebviewNotShownError", () => showInWindow(sessionAlertNotification))
      );

      const showSessionAlert = Effect.fn("SessionAlertsView.showSessionAlert")(function* (
        sessionAlert: SessionAlertDto
      ) {
        const sessionAlertNotification = {
          headline: yield* getSessionAlertHeadline(sessionAlert),
          projectName: sessionAlert.projectName,
          sessionId: sessionAlert.sessionId,
          statusMessage: sessionAlert.statusMessage
        };

        // A session's newer alert interrupts the fiber still showing its older one.
        yield* FiberMap.run(
          shownAlerts,
          sessionAlert.sessionId,
          vsCodeApi.window.state.focused
            ? showInWindow(sessionAlertNotification)
            : showOnDesktop(sessionAlertNotification)
        );
      });

      // VS Code raises the window it hands a link to, but asks before an extension's first one, so the session opens first.
      const bringAlertedSessionForward = Effect.fn("SessionAlertsView.bringAlertedSessionForward")(
        function* (alertedSession: unknown) {
          const request = yield* vscodeUtils.decodeVsCodeArgument(AlertedSessionSchema, alertedSession);
          yield* openAlertedSession(request.sessionId);
          const sessionLink = yield* makeSessionLink(request.sessionId);
          yield* Effect.promise(() => vsCodeApi.env.openExternal(sessionLink));
        },
        Effect.catch((gestureError) => Effect.logWarning("Could not bring the alerted session forward", gestureError))
      );

      const showRefusedSessionAlert = Effect.fn("SessionAlertsView.showRefusedSessionAlert")(
        function* (refusedSessionAlert: unknown) {
          const sessionAlertNotification = yield* vscodeUtils.decodeVsCodeArgument(
            RefusedSessionAlertSchema,
            refusedSessionAlert
          );
          yield* FiberMap.run(shownAlerts, sessionAlertNotification.sessionId, showInWindow(sessionAlertNotification));
        },
        Effect.catch((gestureError) => Effect.logWarning("Could not show the refused session alert", gestureError))
      );

      const openLinkedSession = Effect.fn("SessionAlertsView.openLinkedSession")(function* (sessionLink: Uri) {
        const sessionId = new URLSearchParams(sessionLink.query).get(SESSION_LINK.SESSION_ID_PARAMETER);
        if (sessionLink.path === SESSION_LINK.OPEN_SESSION_PATH && sessionId !== null)
          return yield* openAlertedSession(sessionId);

        return yield* Effect.logWarning("Ignored a link that opens no session", sessionLink.toString(true));
      });

      const registerSessionLinkHandler = Effect.fn("SessionAlertsView.registerSessionLinkHandler")(function* () {
        const viewContext = yield* Effect.context<VsCodeApi>();
        const runPromise = Effect.runPromiseWith(viewContext);

        yield* vscodeUtils.acquireScopedDisposable(() =>
          vsCodeApi.window.registerUriHandler({handleUri: (sessionLink) => runPromise(openLinkedSession(sessionLink))})
        );
      });

      const registerGestures = Effect.fn("SessionAlertsView.registerGestures")(function* () {
        const viewContext = yield* Effect.context<VsCodeApi>();
        const runPromise = Effect.runPromiseWith(viewContext);

        yield* vscodeUtils.acquireScopedDisposable(() =>
          vsCodeApi.commands.registerCommand(
            SESSION_ALERTS_VIEW_GESTURES.BRING_ALERTED_SESSION_FORWARD,
            (alertedSession: unknown) => runPromise(bringAlertedSessionForward(alertedSession))
          )
        );
        yield* vscodeUtils.acquireScopedDisposable(() =>
          vsCodeApi.commands.registerCommand(
            SESSION_ALERTS_VIEW_GESTURES.SHOW_REFUSED_SESSION_ALERT,
            (refusedSessionAlert: unknown) => runPromise(showRefusedSessionAlert(refusedSessionAlert))
          )
        );
      });

      yield* registerSessionLinkHandler();
      yield* registerGestures();
      const sessionAlerts = yield* sessionAlertController.watchSessionAlertsForSessionAlertsView;

      yield* streamListenerUtils.startStreamListener(sessionAlerts, showSessionAlert);

      return {};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(
    Layer.provide([SessionAlertController.layer, SessionsDrawingUtils.layer])
  );
}
