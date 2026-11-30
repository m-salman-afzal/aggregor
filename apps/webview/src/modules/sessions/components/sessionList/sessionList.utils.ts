import {LIST_ACTION_GROUPS, ROW_ACTIONS} from "@/modules/sessions/sessions.constant.ts";

import type {RowAction, SessionListId} from "@/modules/sessions/sessions.type.ts";
import type {SessionsState} from "@/modules/sessions/stores/sessions/sessions.type.ts";

export const selectIsAnyProjectLoading = (sessionsState: SessionsState) =>
  sessionsState.projectRows.some((projectRow) => projectRow.areSessionsLoading);

// Stopping asks first only for the running agents it knows, so it waits until every project's sessions are read.
export const listListActionGroups = (listId: SessionListId, isAnyProjectLoading: boolean) => {
  const listActionGroups: readonly (readonly RowAction[])[] = LIST_ACTION_GROUPS[listId];

  return listActionGroups.map((actionGroup) =>
    actionGroup.filter((rowAction) => !isAnyProjectLoading || rowAction !== ROW_ACTIONS.STOP_ONGOING_AGENTS)
  );
};
