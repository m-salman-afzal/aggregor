import type {Ref, SubscriptionRef} from "effect";

import type {AgentListItemDto} from "@/dtos/agent.dto.ts";
import type {ProjectListItemDto} from "@/dtos/project.dto.ts";
import type {SessionPullRequestsDto} from "@/dtos/pullRequest.dto.ts";
import type {SessionListItemDto, SessionPageDto, WorktreeListItemDto} from "@/dtos/session.dto.ts";
import type {ImportableSessionsDto} from "@/dtos/sessionImport.dto.ts";
import type {SessionProcessesDto} from "@/dtos/sessionProcess.dto.ts";
import type {VsCodeLookDto} from "@/dtos/settings.dto.ts";
import type {SkillListDto} from "@/dtos/skill.dto.ts";
import type {ProjectBranchesDto, ProjectLeftoversDto} from "@/dtos/worktree.dto.ts";
import type {
  SESSION_LISTS,
  SESSIONS_VIEW_MESSAGE_TAGS,
  SESSIONS_WEBVIEW_MESSAGE_TAGS
} from "@pkg/constants/src/sessionsView.constant.ts";

export interface SessionRowData {
  readonly agentIconUri?: string;
  readonly sessionListItem: SessionListItemDto;
}

export interface ProjectRowData {
  readonly areSessionsLoading: boolean;
  readonly hasLeftovers?: boolean;
  readonly projectListItem: ProjectListItemDto;
  readonly sessionPage: SessionPageDto;
  readonly sessionRows: readonly SessionRowData[];
  readonly worktrees?: readonly WorktreeListItemDto[];
  readonly worktreesRootPath?: string;
}

export interface AgentRowData {
  readonly agentListItem: AgentListItemDto;
  readonly iconUri: string;
}

export interface SessionAlertNotification {
  readonly headline: string;
  readonly sessionId: string;
  readonly statusMessage?: string | undefined;
}

export interface WhatsNewItemRowData {
  readonly clipUri?: string;
  readonly description: string;
  readonly title: string;
}

export interface WhatsNewReleaseRowData {
  readonly isUnreleased: boolean;
  readonly items: readonly WhatsNewItemRowData[];
  readonly version: string;
}

export type SessionListId = (typeof SESSION_LISTS)[keyof typeof SESSION_LISTS];

export type OpenDropdownSessionIds = SubscriptionRef.SubscriptionRef<readonly string[]>;

export type ShownSessionPages = Ref.Ref<Readonly<Record<SessionListId, Readonly<Record<string, number>>>>>;

export type RowCommandArgument = Readonly<Record<string, string>>;

export type CommandRequest = Readonly<Record<string, unknown>>;

export type SessionsViewMessage =
  | {
      readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.AGENTS_DRAWN;
      readonly agentRows: readonly AgentRowData[];
      readonly isAgentSkillInstalled: boolean;
      readonly isWorkspaceTrustEnabled: boolean;
      readonly skipAgentPicker: boolean;
    }
  | {readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.APP_UPDATE_DRAWN; readonly availableVersion: string}
  | {
      readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.APPEARANCE_DRAWN;
      readonly accentColor: string;
      readonly fontSize: number;
    }
  | {readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.ARCHIVE_DRAWN; readonly projectRows: readonly ProjectRowData[]}
  | {readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.BRANCHES_DRAWN; readonly branches: ProjectBranchesDto}
  | {
      readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.IMPORTABLE_SESSIONS_DRAWN;
      readonly importableSessions: ImportableSessionsDto;
    }
  | {readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.LEFTOVERS_DRAWN; readonly leftovers: ProjectLeftoversDto}
  | {readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.PROJECT_DRAWN; readonly projectRow: ProjectRowData}
  | {
      readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.PROJECT_LIST_DRAWN;
      readonly projectRows: readonly ProjectRowData[];
    }
  | {
      readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.PULL_REQUESTS_DRAWN;
      readonly pullRequests: SessionPullRequestsDto;
    }
  | {
      readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.SESSION_ALERT_RAISED;
      readonly sessionAlertNotification: SessionAlertNotification;
    }
  | {readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.SESSION_DRAWN; readonly sessionRow: SessionRowData}
  | {
      readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.SESSION_PROCESSES_DRAWN;
      readonly sessionProcesses: SessionProcessesDto;
    }
  | {readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.SKILLS_DRAWN; readonly skillList: SkillListDto}
  | {readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.VIEWED_SESSION_CHANGED; readonly sessionId: string}
  | {readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.VSCODE_LOOK_DRAWN; readonly vsCodeLook: VsCodeLookDto}
  | {
      readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.WAITING_COUNTS_DRAWN;
      readonly archiveWaitingCount: number;
      readonly sessionsWaitingCount: number;
    }
  | {
      readonly _tag: typeof SESSIONS_VIEW_MESSAGE_TAGS.WHATS_NEW_SHOWN;
      readonly whatsNewReleases: readonly WhatsNewReleaseRowData[];
    };

export type SessionsWebviewMessage =
  | {readonly _tag: typeof SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_BRANCHES; readonly projectPath: string}
  | {readonly _tag: typeof SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_IMPORTABLE_SESSIONS; readonly projectPath: string}
  | {readonly _tag: typeof SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_LEFTOVERS; readonly projectPath: string}
  | {readonly _tag: typeof SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_PULL_REQUESTS; readonly sessionId: string}
  | {readonly _tag: typeof SESSIONS_WEBVIEW_MESSAGE_TAGS.LIST_SKILLS}
  | {readonly _tag: typeof SESSIONS_WEBVIEW_MESSAGE_TAGS.READY}
  | {
      readonly _tag: typeof SESSIONS_WEBVIEW_MESSAGE_TAGS.RUN_COMMAND;
      readonly commandArgument?: CommandRequest;
      readonly commandId: string;
    }
  | {
      readonly _tag: typeof SESSIONS_WEBVIEW_MESSAGE_TAGS.SHOW_MORE_SESSIONS;
      readonly listId: SessionListId;
      readonly projectPath: string;
    }
  | {
      readonly _tag: typeof SESSIONS_WEBVIEW_MESSAGE_TAGS.WATCH_SESSION_PROCESSES;
      readonly sessionIds: readonly string[];
    };
