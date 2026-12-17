import {AGENT_COMMANDS} from "@pkg/constants/src/agent.constant.ts";
import {APP_COMMANDS} from "@pkg/constants/src/app.constant.ts";
import {WORKTREE_COMMANDS} from "@pkg/constants/src/git.constant.ts";
import {GITHUB_COMMANDS} from "@pkg/constants/src/gitHub.constant.ts";
import {PROJECT_COMMANDS} from "@pkg/constants/src/project.constant.ts";
import {REVIEW_COMMENT_COMMANDS} from "@pkg/constants/src/reviewComment.constant.ts";
import {SESSION_COMMANDS} from "@pkg/constants/src/session.constant.ts";
import {SESSION_ALERTS_VIEW_GESTURES} from "@pkg/constants/src/sessionAlert.constant.ts";
import {VSCODE_LOOK_COMMANDS} from "@pkg/constants/src/settings.constant.ts";
import {AGENT_SKILL_COMMANDS, SKILL_COMMANDS} from "@pkg/constants/src/skill.constant.ts";
import {TERMINAL_COMMANDS} from "@pkg/constants/src/terminal.constant.ts";
import {VS_CODE_COMMANDS} from "@pkg/constants/src/vscode.constant.ts";
import {WHATS_NEW_COMMANDS} from "@pkg/constants/src/whatsNew.constant.ts";

export const SESSIONS_VIEW = {
  ID: "aggregorApp.sessions"
} as const;

export const SESSIONS_WEBVIEW = {
  BUILD_FOLDER: "dist/webview",
  DEVELOPMENT_SERVER_ENTRY_PATH: "/src/main.tsx",
  DEVELOPMENT_SERVER_URL_VARIABLE: "AGGREGOR_WEBVIEW_DEV_SERVER_URL",
  HTTP_SCHEME_PATTERN: /^http/u,
  ROOT_ELEMENT_ID: "root",
  SCRIPT_FILE_NAME: "webview.js",
  STYLE_FILE_NAME: "webview.css",
  STYLE_NONCE_META_PROPERTY: "csp-nonce"
} as const;

export const SESSIONS_VIEW_MESSAGE_TAGS = {
  AGENTS_DRAWN: "AgentsDrawn",
  APP_UPDATE_DRAWN: "AppUpdateDrawn",
  APPEARANCE_DRAWN: "AppearanceDrawn",
  ARCHIVE_DRAWN: "ArchiveDrawn",
  BRANCHES_DRAWN: "BranchesDrawn",
  IMPORTABLE_SESSIONS_DRAWN: "ImportableSessionsDrawn",
  LEFTOVERS_DRAWN: "LeftoversDrawn",
  PROJECT_DRAWN: "ProjectDrawn",
  PROJECT_LIST_DRAWN: "ProjectListDrawn",
  PULL_REQUESTS_DRAWN: "PullRequestsDrawn",
  SESSION_ALERT_RAISED: "SessionAlertRaised",
  SESSION_DRAWN: "SessionDrawn",
  SESSION_PROCESSES_DRAWN: "SessionProcessesDrawn",
  SKILLS_DRAWN: "SkillsDrawn",
  VIEWED_SESSION_CHANGED: "ViewedSessionChanged",
  VSCODE_LOOK_DRAWN: "VsCodeLookDrawn",
  WAITING_COUNTS_DRAWN: "WaitingCountsDrawn",
  WHATS_NEW_SHOWN: "WhatsNewShown"
} as const;

export const SESSIONS_WEBVIEW_MESSAGE_TAGS = {
  LIST_BRANCHES: "ListBranches",
  LIST_IMPORTABLE_SESSIONS: "ListImportableSessions",
  LIST_LEFTOVERS: "ListLeftovers",
  LIST_PULL_REQUESTS: "ListPullRequests",
  LIST_SKILLS: "ListSkills",
  READY: "Ready",
  RUN_COMMAND: "RunCommand",
  SHOW_MORE_SESSIONS: "ShowMoreSessions",
  WATCH_SESSION_PROCESSES: "WatchSessionProcesses"
} as const;

export const SESSION_LISTS = {
  ARCHIVE: "archive",
  SESSIONS: "sessions"
} as const;

export const SESSIONS_WEBVIEW_COMMANDS = [
  AGENT_COMMANDS.SET_DEFAULT,
  AGENT_SKILL_COMMANDS.INSTALL,
  GITHUB_COMMANDS.LINK_SESSION_PULL_REQUEST,
  GITHUB_COMMANDS.OPEN_SESSION_PULL_REQUEST,
  GITHUB_COMMANDS.UNLINK_SESSION_PULL_REQUEST,
  APP_COMMANDS.OPEN_SETTINGS,
  PROJECT_COMMANDS.ADD,
  PROJECT_COMMANDS.MOVE_DOWN,
  PROJECT_COMMANDS.MOVE_UP,
  PROJECT_COMMANDS.REMOVE,
  PROJECT_COMMANDS.SAVE_SETTINGS,
  REVIEW_COMMENT_COMMANDS.DISCARD_SESSION_COMMENTS,
  REVIEW_COMMENT_COMMANDS.REVEAL,
  REVIEW_COMMENT_COMMANDS.SEND_TO_SESSION,
  SESSION_COMMANDS.ARCHIVE,
  SESSION_COMMANDS.ARCHIVE_ONGOING,
  SESSION_COMMANDS.ARCHIVE_PROJECT_SESSIONS,
  SESSION_COMMANDS.CHANGE_WORKING_TREE,
  SESSION_COMMANDS.IMPORT,
  SESSION_COMMANDS.MOVE_DOWN,
  SESSION_COMMANDS.MOVE_UP,
  SESSION_COMMANDS.NEW_IN_CHOSEN_PROJECT,
  SESSION_COMMANDS.OPEN,
  SESSION_COMMANDS.REMOVE,
  SESSION_COMMANDS.RENAME,
  SESSION_COMMANDS.RENAME_BRANCH,
  SESSION_COMMANDS.STOP_AGENT,
  SESSION_COMMANDS.STOP_ARCHIVED_AGENTS,
  SESSION_COMMANDS.STOP_ARCHIVED_PROJECT_AGENTS,
  SESSION_COMMANDS.STOP_ONGOING_AGENTS,
  SESSION_COMMANDS.STOP_PROJECT_AGENTS,
  SESSION_COMMANDS.UNARCHIVE,
  SESSION_COMMANDS.UNLINK_WORKTREE,
  SESSION_ALERTS_VIEW_GESTURES.BRING_ALERTED_SESSION_FORWARD,
  SESSION_ALERTS_VIEW_GESTURES.SHOW_REFUSED_SESSION_ALERT,
  SKILL_COMMANDS.OPEN,
  TERMINAL_COMMANDS.OPEN_PROJECT_TERMINAL,
  TERMINAL_COMMANDS.OPEN_SESSION_FOLDER_TERMINAL,
  VS_CODE_COMMANDS.MANAGE_WORKSPACE_TRUST,
  VSCODE_LOOK_COMMANDS.APPLY,
  WHATS_NEW_COMMANDS.MARK_SEEN,
  WHATS_NEW_COMMANDS.OPEN_APP_UPDATE,
  WHATS_NEW_COMMANDS.SHOW,
  WORKTREE_COMMANDS.CLEAN_UP_LEFTOVERS
] as const;

// Scripts and inline styles need the page's nonce, or come from the dev server; React's refresh runtime goes in first.
export const SESSIONS_WEBVIEW_HTML = {
  BUILT: (builtPage: Readonly<Record<"cspSource" | "nonce" | "scriptUri" | "styleUri", string>>) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${builtPage.cspSource}; font-src ${builtPage.cspSource}; style-src ${builtPage.cspSource} 'nonce-${builtPage.nonce}'; script-src 'nonce-${builtPage.nonce}'" />
    <meta property="${SESSIONS_WEBVIEW.STYLE_NONCE_META_PROPERTY}" nonce="${builtPage.nonce}" />
    <link rel="stylesheet" href="${builtPage.styleUri}" />
  </head>
  <body>
    <div id="${SESSIONS_WEBVIEW.ROOT_ELEMENT_ID}"></div>
    <script type="module" nonce="${builtPage.nonce}" src="${builtPage.scriptUri}"></script>
  </body>
</html>`,
  DEVELOPMENT_SERVER: (
    developmentServerPage: Readonly<
      Record<"cspSource" | "developmentServerSocketUrl" | "developmentServerUrl" | "nonce", string>
    >
  ) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${developmentServerPage.cspSource} ${developmentServerPage.developmentServerUrl}; font-src ${developmentServerPage.cspSource} ${developmentServerPage.developmentServerUrl}; style-src ${developmentServerPage.developmentServerUrl} 'unsafe-inline'; script-src 'nonce-${developmentServerPage.nonce}' ${developmentServerPage.developmentServerUrl}; connect-src ${developmentServerPage.developmentServerUrl} ${developmentServerPage.developmentServerSocketUrl}" />
    <meta property="${SESSIONS_WEBVIEW.STYLE_NONCE_META_PROPERTY}" nonce="${developmentServerPage.nonce}" />
    <script type="module" nonce="${developmentServerPage.nonce}">
      import RefreshRuntime from "${developmentServerPage.developmentServerUrl}/@react-refresh";
      RefreshRuntime.injectIntoGlobalHook(window);
      window.$RefreshReg$ = () => {};
      window.$RefreshSig$ = () => (type) => type;
      window.__vite_plugin_react_preamble_installed__ = true;
    </script>
    <script type="module" src="${developmentServerPage.developmentServerUrl}/@vite/client"></script>
  </head>
  <body>
    <div id="${SESSIONS_WEBVIEW.ROOT_ELEMENT_ID}"></div>
    <script type="module" src="${developmentServerPage.developmentServerUrl}${SESSIONS_WEBVIEW.DEVELOPMENT_SERVER_ENTRY_PATH}"></script>
  </body>
</html>`
} as const;

export const SESSIONS_VIEW_SETTINGS = {
  ACCENT_COLOR: "accentColor",
  ACCENT_COLOR_PATTERN: /^(?:neutral|theme|palette|#[\dA-Fa-f]{6})$/u,
  DEFAULT_ACCENT_COLOR: "neutral",
  DEFAULT_FONT_SIZE: 14,
  FONT_SIZE: "fontSize",
  FONT_SIZE_MAXIMUM: 24,
  FONT_SIZE_MINIMUM: 10
} as const;

export const STATUS_LABELS = {
  blocked: "needs input",
  done: "finished",
  error: "failed",
  exited: "exited",
  idle: "idle",
  interrupted: "stopped by a restart · click to resume",
  working: "working"
} as const;

export const PULL_REQUEST_STATE_LABELS = {
  closed: "closed",
  draft: "draft",
  merged: "merged",
  open: "open"
} as const;

export const STATUS_KIND_LABELS = {
  auth: "needs sign-in",
  permission: "needs permission",
  question: "has a question"
} as const;

export const VIEW_BADGE_LABELS = {
  TOOLTIP_LINE: (displayName: string, statusLabel: string) => `${displayName} · ${statusLabel}`
} as const;

export const SESSION_ROW_LABELS = {
  BRANCH_DIFF_STATS_TOOLTIP: (changedFileCount: number, insertionCount: number, deletionCount: number) =>
    `Since its pull request's base branch, or the branch it was cut from without one: files changed ${changedFileCount}, lines added ${insertionCount}, lines deleted ${deletionCount}`,
  CHECKED_OUT: "Checked out here",
  NO_PULL_REQUEST: "No pull request",
  OTHER_BRANCH_COUNT: (otherBranchCount: number) => `+${otherBranchCount}`,
  PULL_REQUEST: (pullRequestNumber: number) => `#${pullRequestNumber}`,
  PULL_REQUEST_NOT_CHECKED: "Couldn't check pull request",
  PULL_REQUEST_TOOLTIP: (pullRequestTitle: string, stateLabel: string) =>
    `${pullRequestTitle} · ${stateLabel} · click to open`,
  REVIEW_COMMENT_LINE: (relativeFilePath: string, startLine: number) => `${relativeFilePath}:${startLine}`,
  REVIEW_COMMENT_LINES: (relativeFilePath: string, startLine: number, endLine: number) =>
    `${relativeFilePath}:${startLine}-${endLine}`,
  REVIEW_COMMENT_TOOLTIP: "1 comment · click to send it to this session's agent · right-click to see where it is",
  REVIEW_COMMENTS_TOOLTIP: (pendingReviewCommentCount: number) =>
    `${pendingReviewCommentCount} comments · click to send them to this session's agent · right-click to see where they are`,
  SESSION_DIFF_STATS_TOOLTIP: (changedFileCount: number, insertionCount: number, deletionCount: number) =>
    `Changed in this session's folder since its base branch, uncommitted changes included: files changed ${changedFileCount}, lines added ${insertionCount}, lines deleted ${deletionCount}`,
  TOOLTIP_HEADING: (sessionName: string, statusLabel: string) => `${sessionName} · ${statusLabel}`,
  TOOLTIP_SESSION_ID: (agentConversationId: string) => `Session ID: ${agentConversationId}`
} as const;
