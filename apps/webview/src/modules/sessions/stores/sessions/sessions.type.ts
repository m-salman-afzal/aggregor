import type {ProjectSettingsDto} from "@/dtos/project.dto.ts";
import type {ImportedSessionDto} from "@/dtos/sessionImport.dto.ts";
import type {SessionProcessesDto} from "@/dtos/sessionProcess.dto.ts";
import type {VsCodeLookDto} from "@/dtos/settings.dto.ts";
import type {SkillListDto} from "@/dtos/skill.dto.ts";
import type {ChosenLeftovers, SessionListId, UserInput} from "@/modules/sessions/sessions.type.ts";
import type {
  AgentRowData,
  CommandRequest,
  ProjectRowData,
  SessionsViewMessage,
  WhatsNewReleaseRowData
} from "@/views/sessions/sessions.view.type.ts";

export type HostMessagesByTag = {[HostMessage in SessionsViewMessage as HostMessage["_tag"]]: HostMessage};

// The page reloads each time the view comes back into sight; VS Code keeps the folds and the session in front for it.
export interface SessionsData {
  readonly agentRows: readonly AgentRowData[];
  readonly appearance: {readonly accentColor: string; readonly fontSize: number} | undefined;
  readonly archiveProjectRows: readonly ProjectRowData[];
  // "" while the installed Aggregor is the newest published one.
  readonly availableAppVersion: string;
  readonly collapsedListIds: ReadonlySet<SessionListId>;
  readonly collapsedProjectKeys: ReadonlySet<string>;
  readonly isAgentSkillInstalled: boolean | undefined;
  readonly isAgentSkillOffered: boolean;
  readonly isDrawn: boolean;
  readonly isSkillListOpen: boolean;
  readonly isVsCodeLookOffered: boolean;
  readonly isWorkspaceTrustEnabled: boolean;
  readonly isWorktreeTrustHintHidden: boolean;
  readonly openDropdownSessionIds: ReadonlySet<string>;
  readonly projectRows: readonly ProjectRowData[];
  readonly sessionProcessesBySessionId: ReadonlyMap<string, SessionProcessesDto>;
  readonly skillList: SkillListDto | undefined;
  readonly skipAgentPicker: boolean;
  readonly styleNonce: string | undefined;
  readonly userInput: undefined | UserInput;
  readonly viewedSessionId: string | undefined;
  readonly vsCodeLook: undefined | VsCodeLookDto;
  readonly waitingCounts: Readonly<Record<SessionListId, number>>;
  readonly whatsNewReleases: readonly WhatsNewReleaseRowData[];
}

export interface SessionsState extends SessionsData {
  readonly answerWithText: (enteredText: string) => void;
  readonly closeUserInput: () => void;
  readonly closeWhatsNew: () => void;
  readonly confirmQuestion: () => void;
  readonly deleteChosenLeftovers: (chosenLeftovers: ChosenLeftovers) => void;
  readonly hideWorktreeTrustHint: () => void;
  readonly importChosenSessions: (importedSessions: readonly ImportedSessionDto[]) => void;
  readonly linkChosenPullRequest: (pullRequestNumber: number) => void;
  readonly markViewedSession: (sessionId: string) => void;
  readonly moveSessionToWorkingTree: (changeWorkingTreeRequest: CommandRequest) => void;
  readonly revealSessionsProject: (projectPath: string) => void;
  readonly saveProjectSettings: (projectSettings: ProjectSettingsDto) => void;
  readonly setListOpen: (listId: SessionListId, isOpen: boolean) => void;
  readonly setProjectOpen: (projectKey: string, isOpen: boolean) => void;
  readonly setSessionDropdownOpen: (sessionId: string, isOpen: boolean) => void;
  readonly setSkillListOpen: (isOpen: boolean) => void;
  readonly showUserInput: (userInput: UserInput) => void;
  readonly startNewSession: (newSessionRequest: CommandRequest) => void;
}
