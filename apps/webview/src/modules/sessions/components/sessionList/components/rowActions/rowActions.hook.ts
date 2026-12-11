import {
  HEADER_SURFACE,
  ROW_SURFACE
} from "@/modules/sessions/components/sessionList/components/rowActions/rowActions.constant.ts";
import {
  makeMenuGroups,
  runRowAction,
  selectActionBarClassName
} from "@/modules/sessions/components/sessionList/components/rowActions/rowActions.utils.ts";
import {useSessionsStore} from "@/modules/sessions/stores/sessions/sessions.store.ts";

import type {RowAction} from "@/modules/sessions/sessions.type.ts";
import type {RowCommandArgument} from "@/views/sessions/sessions.view.type.ts";

interface UseRowActionsProps {
  readonly actionGroups: readonly (readonly RowAction[])[];
  readonly areActionsAlwaysShown?: boolean | undefined;
  readonly commandArgument?: RowCommandArgument | undefined;
  readonly isActionBarOnTitleLine?: boolean | undefined;
}

export const useRowActions = (props: UseRowActionsProps) => {
  const isHeader = props.areActionsAlwaysShown === true;
  const agentRows = useSessionsStore({selectFromState: (sessionsState) => sessionsState.agentRows});
  const archiveProjectRows = useSessionsStore({selectFromState: (sessionsState) => sessionsState.archiveProjectRows});
  const projectRows = useSessionsStore({selectFromState: (sessionsState) => sessionsState.projectRows});
  const revealSessionsProject = useSessionsStore({
    selectFromState: (sessionsState) => sessionsState.revealSessionsProject
  });
  const showUserInput = useSessionsStore({selectFromState: (sessionsState) => sessionsState.showUserInput});
  const skipAgentPicker = useSessionsStore({selectFromState: (sessionsState) => sessionsState.skipAgentPicker});
  const vsCodeLook = useSessionsStore({selectFromState: (sessionsState) => sessionsState.vsCodeLook});
  const runAction = (rowAction: RowAction) => {
    runRowAction(
      {agentRows, archiveProjectRows, projectRows, revealSessionsProject, showUserInput, skipAgentPicker, vsCodeLook},
      rowAction,
      props.commandArgument
    );
  };

  return {
    actionBarClassName: selectActionBarClassName(isHeader, props.isActionBarOnTitleLine === true),
    menuGroups: makeMenuGroups(props.actionGroups),
    rowClassName: isHeader ? HEADER_SURFACE : ROW_SURFACE,
    runAction
  };
};
