import {
  LIST_ACTION_GROUPS,
  ROW_ACTIONS,
  SESSIONS_ACTION_GROUPS_WITH_AGENT_SKILL
} from "@/modules/sessions/sessions.constant.ts";
import {SESSION_LISTS} from "@pkg/constants/src/sessionsView.constant.ts";

import type {RowAction, SessionListId} from "@/modules/sessions/sessions.type.ts";
import type {SessionsState} from "@/modules/sessions/stores/sessions/sessions.type.ts";

export const selectIsAgentSkillInstalled = (sessionsState: SessionsState) => sessionsState.isAgentSkillInstalled;

export const selectIsListOpen = (listId: SessionListId) => (sessionsState: SessionsState) =>
  !sessionsState.collapsedListIds.has(listId);

export const selectIsAnyProjectLoading = (sessionsState: SessionsState) =>
  sessionsState.projectRows.some((projectRow) => projectRow.areSessionsLoading);

// Stopping asks first only for the running agents it knows, so it waits until every project's sessions are read.
export const listListActionGroups = (
  listId: SessionListId,
  isAnyProjectLoading: boolean,
  isAgentSkillInstalled: boolean | undefined
) => {
  const listActionGroups: readonly (readonly RowAction[])[] =
    listId === SESSION_LISTS.SESSIONS && isAgentSkillInstalled === false
      ? SESSIONS_ACTION_GROUPS_WITH_AGENT_SKILL
      : LIST_ACTION_GROUPS[listId];

  return listActionGroups.map((actionGroup) =>
    actionGroup.filter((rowAction) => !isAnyProjectLoading || rowAction !== ROW_ACTIONS.STOP_ONGOING_AGENTS)
  );
};
