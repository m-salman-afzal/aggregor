import type {LucideIcon} from "lucide-react";

import type {ProjectSettingsDto} from "@/dtos/project.dto.ts";
import type {SessionPullRequestsDto} from "@/dtos/pullRequest.dto.ts";
import type {SessionListItemDto} from "@/dtos/session.dto.ts";
import type {ImportableSessionsDto, ImportedSessionDto} from "@/dtos/sessionImport.dto.ts";
import type {ProjectBranchesDto, ProjectLeftoversDto} from "@/dtos/worktree.dto.ts";
import type {MENU_GROUP_LAYOUTS, USER_INPUT_TAGS, WEBVIEW_ACTIONS} from "@/modules/sessions/sessions.constant.ts";
import type {CommandRequest} from "@/views/sessions/sessions.view.type.ts";
import type {SESSION_LISTS, SESSIONS_WEBVIEW_COMMANDS} from "@pkg/constants/src/sessionsView.constant.ts";

export interface ChosenLeftovers {
  readonly branchNames: readonly string[];
  readonly worktreePaths: readonly string[];
}

export type MenuGroupLayout = (typeof MENU_GROUP_LAYOUTS)[keyof typeof MENU_GROUP_LAYOUTS];

export interface RowAction {
  readonly commandId:
    | (typeof SESSIONS_WEBVIEW_COMMANDS)[number]
    | (typeof WEBVIEW_ACTIONS)[keyof typeof WEBVIEW_ACTIONS];
  readonly icon: LucideIcon;
  readonly iconPressMotion?: string;
  readonly isDestructive?: boolean;
  readonly isDisabled?: boolean;
  readonly isPulsing?: boolean;
  readonly label: string;
  readonly menuLayout?: MenuGroupLayout;
  readonly shortLabel?: string;
}

export type SessionListId = (typeof SESSION_LISTS)[keyof typeof SESSION_LISTS];

export type UserInput =
  | {
      readonly _tag: typeof USER_INPUT_TAGS.CLEAN_UP;
      readonly leftovers: ProjectLeftoversDto | undefined;
      readonly onDelete: (chosenLeftovers: ChosenLeftovers) => void;
      readonly projectPath: string;
      readonly title: string;
    }
  | {
      readonly _tag: typeof USER_INPUT_TAGS.IMPORT_SESSIONS;
      readonly importableSessions: ImportableSessionsDto | undefined;
      readonly onImport: (importedSessions: readonly ImportedSessionDto[]) => void;
      readonly projectPath: string;
      readonly title: string;
    }
  | {
      readonly _tag: typeof USER_INPUT_TAGS.NEW_SESSION;
      readonly branches: ProjectBranchesDto | undefined;
      readonly chosenProjectPath?: string | undefined;
      readonly onStart: (newSessionRequest: CommandRequest) => void;
      readonly title: string;
    }
  | {
      readonly _tag: typeof USER_INPUT_TAGS.PROJECT_SETTINGS;
      readonly onSave: (settings: ProjectSettingsDto) => void;
      readonly settings: ProjectSettingsDto;
      readonly title: string;
    }
  | {
      readonly _tag: typeof USER_INPUT_TAGS.PULL_REQUEST;
      readonly linkedSession: SessionListItemDto;
      readonly onLink: (pullRequestNumber: number) => void;
      readonly pullRequests: SessionPullRequestsDto | undefined;
      readonly submitLabel: string;
      readonly title: string;
    }
  | {
      readonly _tag: typeof USER_INPUT_TAGS.QUESTION;
      readonly answers: readonly UserInputAnswer[];
      readonly cancelLabel?: string;
      readonly details?: readonly UserInputDetail[];
      readonly onConfirm: () => void;
      readonly title: string;
    }
  | {
      readonly _tag: typeof USER_INPUT_TAGS.TEXT;
      readonly onEnterText: (enteredText: string) => void;
      readonly title: string;
      readonly value: string;
    }
  | {
      readonly _tag: typeof USER_INPUT_TAGS.WORKING_TREE;
      readonly branches: ProjectBranchesDto | undefined;
      readonly movedSession: SessionListItemDto;
      readonly onMove: (changeWorkingTreeRequest: CommandRequest) => void;
      readonly title: string;
    };

export interface UserInputAnswer {
  readonly answerId: string;
  readonly consequence: string;
  readonly isDestructive: boolean;
  readonly label: string;
}

export interface UserInputDetail {
  readonly description: string;
  readonly label: string;
}

export interface UserInputOption {
  readonly badge?: string;
  readonly description?: string;
  readonly iconUri?: string;
  readonly label: string;
  readonly optionId: string;
  readonly SecondaryActionIcon?: LucideIcon;
  readonly secondaryActionLabel?: string;
}
