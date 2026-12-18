import {APPEARANCE} from "@/modules/sessions/sessions.constant.ts";
import {GITHUB_COMMANDS} from "@pkg/constants/src/gitHub.constant.ts";
import {SESSION_ALERTS_VIEW_GESTURES} from "@pkg/constants/src/sessionAlert.constant.ts";
import {SESSION_LISTS, SESSIONS_WEBVIEW_MESSAGE_TAGS} from "@pkg/constants/src/sessionsView.constant.ts";

import type {SessionBranchDto} from "@/dtos/session.dto.ts";
import type {SessionListId} from "@/modules/sessions/sessions.type.ts";
import type {
  CommandRequest,
  SessionAlertNotification,
  SessionsViewMessage,
  SessionsWebviewMessage
} from "@/views/sessions/sessions.view.type.ts";

interface WebviewState {
  readonly collapsedListIds: readonly SessionListId[];
  readonly collapsedProjectKeys: readonly string[];
  readonly isAgentSkillOffered: boolean;
  readonly isVsCodeLookOffered: boolean;
  readonly isWorktreeTrustHintHidden: boolean;
  readonly openDropdownSessionIds: readonly string[];
  readonly viewedSessionId?: string | undefined;
}

// VS Code hands the API out once per page.
const vsCodeWebviewApi = acquireVsCodeApi<WebviewState>();

const postToHost = (sessionsWebviewMessage: SessionsWebviewMessage) => {
  vsCodeWebviewApi.postMessage(sessionsWebviewMessage);
};

export const askHostForBranches = (projectPath: string) => {
  postToHost({_tag: SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_BRANCHES, projectPath});
};

export const askHostForImportableSessions = (projectPath: string) => {
  postToHost({_tag: SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_IMPORTABLE_SESSIONS, projectPath});
};

export const askHostForLeftovers = (projectPath: string) => {
  postToHost({_tag: SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_LEFTOVERS, projectPath});
};

export const askHostForSkills = () => {
  postToHost({_tag: SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_SKILLS});
};

export const askHostForMoreSessions = (listId: SessionListId, projectPath: string) => {
  postToHost({_tag: SESSIONS_WEBVIEW_MESSAGE_TAGS.SHOW_MORE_SESSIONS, listId, projectPath});
};

export const askHostForPullRequests = (sessionId: string) => {
  postToHost({_tag: SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_PULL_REQUESTS, sessionId});
};

export const askHostToWatchSessionProcesses = (sessionIds: readonly string[]) => {
  postToHost({_tag: SESSIONS_WEBVIEW_MESSAGE_TAGS.WATCH_SESSION_PROCESSES, sessionIds});
};

export const askHostToDraw = () => {
  postToHost({_tag: SESSIONS_WEBVIEW_MESSAGE_TAGS.READY});
};

// The page's content security policy lets an inline style in only with this nonce.
export const readStyleNonce = () =>
  document.querySelector<HTMLMetaElement>(APPEARANCE.STYLE_NONCE_META_SELECTOR)?.nonce;

export const runCommandOnHost = (commandId: string, commandArgument?: CommandRequest) => {
  postToHost(
    commandArgument === undefined
      ? {_tag: SESSIONS_WEBVIEW_MESSAGE_TAGS.RUN_COMMAND, commandId}
      : {_tag: SESSIONS_WEBVIEW_MESSAGE_TAGS.RUN_COMMAND, commandArgument, commandId}
  );
};

// Electron drops the click of a notification that replaced another by its tag, so a session's older one is closed here.
const raisedSessionAlerts = new Map<string, Notification>();

export const raiseSessionAlert = (sessionAlertNotification: SessionAlertNotification) => {
  raisedSessionAlerts.get(sessionAlertNotification.sessionId)?.close();
  const notification = new Notification(sessionAlertNotification.projectName, {
    body:
      sessionAlertNotification.statusMessage === undefined
        ? sessionAlertNotification.headline
        : `${sessionAlertNotification.headline}\n${sessionAlertNotification.statusMessage}`
  });
  raisedSessionAlerts.set(sessionAlertNotification.sessionId, notification);
  notification.addEventListener("click", () => {
    runCommandOnHost(SESSION_ALERTS_VIEW_GESTURES.BRING_ALERTED_SESSION_FORWARD, {
      sessionId: sessionAlertNotification.sessionId
    });
  });
  notification.addEventListener("error", () => {
    runCommandOnHost(SESSION_ALERTS_VIEW_GESTURES.SHOW_REFUSED_SESSION_ALERT, {...sessionAlertNotification});
  });
};

export const openSessionBranchPullRequest = (sessionId: string, sessionBranch: SessionBranchDto) => {
  runCommandOnHost(
    GITHUB_COMMANDS.OPEN_SESSION_PULL_REQUEST,
    sessionBranch.isCheckedOut ? {sessionId} : {branchName: sessionBranch.branchName, sessionId}
  );
};

// Only the host posts to the page.
export const listenToHost = (onHostMessage: (sessionsViewMessage: SessionsViewMessage) => void) => {
  window.addEventListener("message", (messageEvent: MessageEvent<SessionsViewMessage>) => {
    onHostMessage(messageEvent.data);
  });
};

export const readWebviewState = (): WebviewState => {
  const savedState = vsCodeWebviewApi.getState();

  return {
    collapsedListIds: savedState?.collapsedListIds ?? [SESSION_LISTS.ARCHIVE],
    collapsedProjectKeys: savedState?.collapsedProjectKeys ?? [],
    isAgentSkillOffered: savedState?.isAgentSkillOffered ?? false,
    isVsCodeLookOffered: savedState?.isVsCodeLookOffered ?? false,
    isWorktreeTrustHintHidden: savedState?.isWorktreeTrustHintHidden ?? false,
    openDropdownSessionIds: savedState?.openDropdownSessionIds ?? [],
    viewedSessionId: savedState?.viewedSessionId
  };
};

export const saveWebviewState = (webviewState: WebviewState) => {
  vsCodeWebviewApi.setState(webviewState);
};
