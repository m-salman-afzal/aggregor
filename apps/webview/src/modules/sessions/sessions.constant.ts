import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  ArrowBigUpDashIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  BroomIcon,
  CircleStopIcon,
  CopyIcon,
  FolderGit2Icon,
  FolderMinusIcon,
  FolderPlusIcon,
  GitBranchIcon,
  GitPullRequestIcon,
  ImportIcon,
  ListPlusIcon,
  LinkIcon,
  MessageSquareXIcon,
  PaletteIcon,
  PencilIcon,
  PlusIcon,
  SettingsIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  SquareTerminalIcon,
  Trash2Icon,
  UnlinkIcon
} from "lucide-react";

import {SESSION_IMPORT_LABELS} from "@pkg/constants/src/agentHistory.constant.ts";
import {APP_COMMANDS, APP_LABELS} from "@pkg/constants/src/app.constant.ts";
import {LEFTOVER_LABELS, WORKTREE_COMMANDS} from "@pkg/constants/src/git.constant.ts";
import {GITHUB_CLI_COMMANDS} from "@pkg/constants/src/gitHubCli.constant.ts";
import {PROJECT_COMMANDS, PROJECT_LABELS} from "@pkg/constants/src/project.constant.ts";
import {REVIEW_COMMENT_COMMANDS} from "@pkg/constants/src/reviewComment.constant.ts";
import {SESSION_COMMANDS} from "@pkg/constants/src/session.constant.ts";
import {SESSION_LISTS, SESSIONS_WEBVIEW} from "@pkg/constants/src/sessionsView.constant.ts";
import {VSCODE_LOOK_COMMANDS, VSCODE_LOOK_LABELS} from "@pkg/constants/src/settings.constant.ts";
import {AGENT_SKILL_COMMANDS, AGENT_SKILL_LABELS} from "@pkg/constants/src/skill.constant.ts";
import {TERMINAL_COMMANDS} from "@pkg/constants/src/terminal.constant.ts";
import {WHATS_NEW_COMMANDS, WHATS_NEW_LABELS} from "@pkg/constants/src/whatsNew.constant.ts";

import type {RowAction} from "@/modules/sessions/sessions.type.ts";

export const SESSIONS_LABELS = {
  ARCHIVE_EMPTY:
    "Sessions you are done with move here when you archive them from a … menu in the Sessions list: a session's, a " +
    "project's or the list's.",
  ARCHIVE_TITLE: "Archive",
  COPY_SESSION_ID_FAILED: "The clipboard refused the session ID; copy it from here",
  DETAIL_SEPARATOR: " · ",
  HIDDEN_SESSIONS: (hiddenSessionCount: number, totalSessionCount: number) =>
    `${hiddenSessionCount} of ${totalSessionCount} sessions not shown yet`,

  MISSING_AGENT: "Agent not in settings",
  MORE_ACTIONS: "More Actions…",
  NO_PROJECTS: "No projects yet.",
  OK: "OK",
  PROGRESS: (statusProgress: number) => `${statusProgress}%`,
  SESSIONS_TITLE: "Sessions",
  SHOW_MORE_SESSIONS: (shownMoreCount: number) => `Show ${shownMoreCount} more`,
  USER_INPUT_TEXT_FIELD: "userInputText",
  WAITING_COUNT: (waitingCount: number) => `${waitingCount} waiting on you`
} as const;

export const APPEARANCE = {
  ACCENT_CSS: (accentColor: string) => `:root{--aggregor-accent:${accentColor}}`,
  CUSTOM_ACCENT: "custom",
  CUSTOM_ACCENT_PREFIX: "#",
  FONT_SIZE_CSS: (fontSize: number) => `:root{--aggregor-font-size:${fontSize}px}`,
  STYLE_NONCE_META_SELECTOR: `meta[property="${SESSIONS_WEBVIEW.STYLE_NONCE_META_PROPERTY}"]`
} as const;

export const USER_INPUT_TAGS = {
  CLEAN_UP: "CleanUpInput",
  IMPORT_SESSIONS: "ImportSessionsInput",
  NEW_SESSION: "NewSessionInput",
  PROJECT_SETTINGS: "ProjectSettingsInput",
  PULL_REQUEST: "PullRequestInput",
  QUESTION: "QuestionInput",
  TEXT: "TextInput",
  WORKING_TREE: "WorkingTreeInput"
} as const;

export const WEBVIEW_ACTIONS = {
  COPY_SESSION_ID: "copySessionId"
} as const;

// It draws the eye to what waits on the user: its ring fades in and out and sends waves out; with less motion, it holds still.
export const LOADING_SHIMMER = "motion-ok:loading-shimmer";

export const ATTENTION_PULSE =
  "relative text-brand ring-2 ring-brand/60 motion-ok:ring-0 " +
  "before:pointer-events-none before:absolute before:inset-0 before:rounded-[inherit] before:ring-2 before:ring-brand " +
  "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:ring-2 after:ring-brand/70 " +
  "before:hidden after:hidden motion-ok:before:block motion-ok:after:block " +
  "motion-ok:before:animate-ring-fade motion-ok:after:animate-ring-wave";

export const MENU_GROUP_LAYOUTS = {
  ICON_BUTTONS: "iconButtons",
  LABELED_BUTTONS: "labeledButtons",
  LIST: "list"
} as const;

// A row button's icon acts out its action while pressed, and springs back on release.
export const ICON_PRESS_MOTIONS = {
  DROP: "motion-ok:group-active/button:translate-y-0.5",
  LIFT: "motion-ok:group-active/button:-translate-y-0.5",
  NUDGE: "motion-ok:group-active/button:translate-x-0.5",
  SWEEP: "motion-ok:group-active/button:-rotate-20",
  TURN: "motion-ok:group-active/button:rotate-90"
} as const;

export const ROW_ACTIONS = {
  ADD_PROJECT: {commandId: PROJECT_COMMANDS.ADD, icon: FolderPlusIcon, label: PROJECT_LABELS.ADD_FOLDERS},
  APPLY_VSCODE_LOOK: {
    commandId: VSCODE_LOOK_COMMANDS.APPLY,
    icon: PaletteIcon,
    label: VSCODE_LOOK_LABELS.APPLY_MENU
  },
  ARCHIVE: {
    commandId: SESSION_COMMANDS.ARCHIVE,
    icon: ArchiveIcon,
    iconPressMotion: ICON_PRESS_MOTIONS.DROP,
    label: "Archive"
  },
  ARCHIVE_ONGOING: {commandId: SESSION_COMMANDS.ARCHIVE_ONGOING, icon: ArchiveIcon, label: "Archive All Sessions"},
  ARCHIVE_PROJECT_SESSIONS: {
    commandId: SESSION_COMMANDS.ARCHIVE_PROJECT_SESSIONS,
    icon: ArchiveIcon,
    label: "Archive Sessions"
  },
  CHANGE_PULL_REQUEST: {
    commandId: GITHUB_CLI_COMMANDS.LINK_SESSION_PULL_REQUEST,
    icon: LinkIcon,
    label: "Change Pull Request…"
  },
  CHANGE_WORKING_TREE: {
    commandId: SESSION_COMMANDS.CHANGE_WORKING_TREE,
    icon: FolderGit2Icon,
    label: "Change Working Tree…"
  },
  CLEAN_UP_LEFTOVERS: {
    commandId: WORKTREE_COMMANDS.CLEAN_UP_LEFTOVERS,
    icon: BroomIcon,
    iconPressMotion: ICON_PRESS_MOTIONS.SWEEP,
    label: LEFTOVER_LABELS.CLEAN_UP
  },
  COPY_SESSION_ID: {
    commandId: WEBVIEW_ACTIONS.COPY_SESSION_ID,
    icon: CopyIcon,
    label: "Copy Session ID",
    menuLayout: MENU_GROUP_LAYOUTS.LABELED_BUTTONS,
    shortLabel: "Session ID"
  },
  DISCARD_REVIEW_COMMENTS: {
    commandId: REVIEW_COMMENT_COMMANDS.DISCARD_SESSION_COMMENTS,
    icon: MessageSquareXIcon,
    isDestructive: true,
    label: "Discard Comments"
  },
  IMPORT_SESSIONS: {commandId: SESSION_COMMANDS.IMPORT, icon: ImportIcon, label: SESSION_IMPORT_LABELS.MENU},
  INSTALL_AGENT_SKILL: {
    commandId: AGENT_SKILL_COMMANDS.INSTALL,
    icon: ListPlusIcon,
    label: AGENT_SKILL_LABELS.INSTALL_MENU
  },
  LINK_PULL_REQUEST: {
    commandId: GITHUB_CLI_COMMANDS.LINK_SESSION_PULL_REQUEST,
    icon: LinkIcon,
    label: "Link Pull Request…"
  },
  MOVE_PROJECT_DOWN: {
    commandId: PROJECT_COMMANDS.MOVE_DOWN,
    icon: ArrowDownIcon,
    label: "Move Down",
    menuLayout: MENU_GROUP_LAYOUTS.ICON_BUTTONS
  },
  MOVE_PROJECT_UP: {
    commandId: PROJECT_COMMANDS.MOVE_UP,
    icon: ArrowUpIcon,
    label: "Move Up",
    menuLayout: MENU_GROUP_LAYOUTS.ICON_BUTTONS
  },
  MOVE_SESSION_DOWN: {
    commandId: SESSION_COMMANDS.MOVE_DOWN,
    icon: ArrowDownIcon,
    label: "Move Down",
    menuLayout: MENU_GROUP_LAYOUTS.ICON_BUTTONS
  },
  MOVE_SESSION_UP: {
    commandId: SESSION_COMMANDS.MOVE_UP,
    icon: ArrowUpIcon,
    label: "Move Up",
    menuLayout: MENU_GROUP_LAYOUTS.ICON_BUTTONS
  },
  NEW_SESSION: {
    commandId: SESSION_COMMANDS.NEW_IN_CHOSEN_PROJECT,
    icon: PlusIcon,
    iconPressMotion: ICON_PRESS_MOTIONS.TURN,
    label: "New Session"
  },
  NEW_SESSION_ASKING_FOR_PROJECT: {
    commandId: SESSION_COMMANDS.NEW_IN_CHOSEN_PROJECT,
    icon: PlusIcon,
    label: "New Session…"
  },
  OPEN_APP_UPDATE: {
    commandId: WHATS_NEW_COMMANDS.OPEN_APP_UPDATE,
    icon: ArrowBigUpDashIcon,
    iconPressMotion: ICON_PRESS_MOTIONS.LIFT,
    isPulsing: true,
    label: WHATS_NEW_LABELS.UPDATE_AVAILABLE
  },
  OPEN_PROJECT_TERMINAL: {
    commandId: TERMINAL_COMMANDS.OPEN_PROJECT_TERMINAL,
    icon: SquareTerminalIcon,
    iconPressMotion: ICON_PRESS_MOTIONS.NUDGE,
    label: "Open Terminal"
  },
  OPEN_PULL_REQUEST: {
    commandId: GITHUB_CLI_COMMANDS.OPEN_SESSION_PULL_REQUEST,
    icon: GitPullRequestIcon,
    label: "Open Pull Request"
  },
  OPEN_SESSION_FOLDER_TERMINAL: {
    commandId: TERMINAL_COMMANDS.OPEN_SESSION_FOLDER_TERMINAL,
    icon: SquareTerminalIcon,
    iconPressMotion: ICON_PRESS_MOTIONS.NUDGE,
    label: "Open Terminal"
  },
  OPEN_SETTINGS: {
    commandId: APP_COMMANDS.OPEN_SETTINGS,
    icon: SettingsIcon,
    iconPressMotion: ICON_PRESS_MOTIONS.TURN,
    label: APP_LABELS.OPEN_SETTINGS
  },
  PROJECT_SETTINGS: {
    commandId: PROJECT_COMMANDS.SAVE_SETTINGS,
    icon: SlidersHorizontalIcon,
    label: "Project Settings…"
  },
  REMOVE_PROJECT: {
    commandId: PROJECT_COMMANDS.REMOVE,
    icon: FolderMinusIcon,
    isDestructive: true,
    label: "Remove Project",
    menuLayout: MENU_GROUP_LAYOUTS.ICON_BUTTONS
  },
  REMOVE_SESSION: {
    commandId: SESSION_COMMANDS.REMOVE,
    icon: Trash2Icon,
    isDestructive: true,
    label: "Remove",
    menuLayout: MENU_GROUP_LAYOUTS.ICON_BUTTONS
  },
  RENAME_BRANCH: {commandId: SESSION_COMMANDS.RENAME_BRANCH, icon: GitBranchIcon, label: "Rename Branch…"},
  RENAME_SESSION: {
    commandId: SESSION_COMMANDS.RENAME,
    icon: PencilIcon,
    label: "Rename",
    menuLayout: MENU_GROUP_LAYOUTS.LABELED_BUTTONS
  },
  SHOW_WHATS_NEW: {commandId: WHATS_NEW_COMMANDS.SHOW, icon: SparklesIcon, label: WHATS_NEW_LABELS.MENU},
  STOP_AGENT: {
    commandId: SESSION_COMMANDS.STOP_AGENT,
    icon: CircleStopIcon,
    label: "Stop Agent",
    menuLayout: MENU_GROUP_LAYOUTS.ICON_BUTTONS
  },
  STOP_ARCHIVED_AGENTS: {
    commandId: SESSION_COMMANDS.STOP_ARCHIVED_AGENTS,
    icon: CircleStopIcon,
    label: "Stop All Agents"
  },
  STOP_ARCHIVED_PROJECT_AGENTS: {
    commandId: SESSION_COMMANDS.STOP_ARCHIVED_PROJECT_AGENTS,
    icon: CircleStopIcon,
    label: "Stop Agents"
  },
  STOP_ONGOING_AGENTS: {
    commandId: SESSION_COMMANDS.STOP_ONGOING_AGENTS,
    icon: CircleStopIcon,
    label: "Stop All Agents"
  },
  STOP_PROJECT_AGENTS: {
    commandId: SESSION_COMMANDS.STOP_PROJECT_AGENTS,
    icon: CircleStopIcon,
    label: "Stop Agents",
    menuLayout: MENU_GROUP_LAYOUTS.ICON_BUTTONS
  },
  UNARCHIVE: {
    commandId: SESSION_COMMANDS.UNARCHIVE,
    icon: ArchiveRestoreIcon,
    iconPressMotion: ICON_PRESS_MOTIONS.LIFT,
    label: "Unarchive"
  },
  UNLINK_PULL_REQUEST: {
    commandId: GITHUB_CLI_COMMANDS.UNLINK_SESSION_PULL_REQUEST,
    icon: UnlinkIcon,
    label: "Unlink Pull Request"
  },
  UNLINK_WORKTREE: {commandId: SESSION_COMMANDS.UNLINK_WORKTREE, icon: UnlinkIcon, label: "Unlink Worktree"}
} as const satisfies Record<string, RowAction>;

export const LIST_INLINE_ACTIONS = {
  [SESSION_LISTS.ARCHIVE]: [],
  [SESSION_LISTS.SESSIONS]: [ROW_ACTIONS.OPEN_SETTINGS]
} as const;

export const LIST_ACTION_GROUPS = {
  [SESSION_LISTS.ARCHIVE]: [[ROW_ACTIONS.STOP_ARCHIVED_AGENTS]],
  [SESSION_LISTS.SESSIONS]: [
    [ROW_ACTIONS.NEW_SESSION_ASKING_FOR_PROJECT, ROW_ACTIONS.ADD_PROJECT],
    [ROW_ACTIONS.STOP_ONGOING_AGENTS, ROW_ACTIONS.ARCHIVE_ONGOING],
    [ROW_ACTIONS.SHOW_WHATS_NEW]
  ]
} as const;

// A panel clips what it holds while it moves, so focus rings inside it are drawn inset.
export const COLLAPSIBLE_PANEL =
  "h-(--collapsible-panel-height) overflow-hidden data-ending-style:h-0 data-starting-style:h-0 " +
  "motion-ok:transition-[height] motion-ok:duration-200 motion-ok:ease-out";
