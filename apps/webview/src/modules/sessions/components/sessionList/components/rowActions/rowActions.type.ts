import type {VsCodeLookDto} from "@/dtos/settings.dto.ts";
import type {MenuGroupLayout, RowAction, UserInput} from "@/modules/sessions/sessions.type.ts";
import type {AgentRowData, ProjectRowData, RowCommandArgument} from "@/views/sessions/sessions.view.type.ts";

export interface MenuGroup {
  readonly groupKey: string;
  readonly layout: MenuGroupLayout;
  readonly rowActions: readonly RowAction[];
}

export interface RowActionContext {
  readonly agentRows: readonly AgentRowData[];
  readonly archiveProjectRows: readonly ProjectRowData[];
  readonly projectRows: readonly ProjectRowData[];
  readonly revealSessionsProject: (projectPath: string) => void;
  readonly showUserInput: (userInput: UserInput) => void;
  readonly skipAgentPicker: boolean;
  readonly vsCodeLook: undefined | VsCodeLookDto;
}

export type UserInputAction = (
  rowActionContext: RowActionContext,
  rowAction: RowAction,
  commandArgument: RowCommandArgument
) => void;
