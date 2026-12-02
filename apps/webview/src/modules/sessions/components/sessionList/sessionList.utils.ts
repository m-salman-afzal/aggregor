import {LIST_ACTION_GROUPS, LIST_INLINE_ACTIONS, ROW_ACTIONS} from "@/modules/sessions/sessions.constant.ts";
import {SESSION_LISTS} from "@pkg/constants/src/sessionsView.constant.ts";

import type {RowAction, SessionListId} from "@/modules/sessions/sessions.type.ts";
import type {SessionsState} from "@/modules/sessions/stores/sessions/sessions.type.ts";

export const selectAvailableAppVersion = (sessionsState: SessionsState) => sessionsState.availableAppVersion;

export const selectIsAgentSkillInstalled = (sessionsState: SessionsState) => sessionsState.isAgentSkillInstalled;

export const selectIsVsCodeLookOfferable = (sessionsState: SessionsState) =>
  sessionsState.vsCodeLook !== undefined && !sessionsState.vsCodeLook.isLayoutApplied;

export const selectIsListOpen = (listId: SessionListId) => (sessionsState: SessionsState) =>
  !sessionsState.collapsedListIds.has(listId);

export const selectIsAnyProjectLoading = (sessionsState: SessionsState) =>
  sessionsState.projectRows.some((projectRow) => projectRow.areSessionsLoading);

export const selectWaitingCount = (listId: SessionListId) => (sessionsState: SessionsState) =>
  sessionsState.waitingCounts[listId];

// The Sessions list's menu offers what is left to set up.
export const listSetUpActions = (
  listId: SessionListId,
  isAgentSkillInstalled: boolean | undefined,
  isVsCodeLookOfferable: boolean
): readonly RowAction[] =>
  listId === SESSION_LISTS.SESSIONS
    ? [
        ...(isAgentSkillInstalled === false ? [ROW_ACTIONS.INSTALL_AGENT_SKILL] : []),
        ...(isVsCodeLookOfferable ? [ROW_ACTIONS.APPLY_VSCODE_LOOK] : [])
      ]
    : [];

// Stopping asks first only for the running agents it knows, so it waits until every project's sessions are read.
export const listListActionGroups = (
  listId: SessionListId,
  isAnyProjectLoading: boolean,
  setUpActions: readonly RowAction[]
) => {
  const listActionGroups: readonly (readonly RowAction[])[] =
    setUpActions.length === 0 ? LIST_ACTION_GROUPS[listId] : [...LIST_ACTION_GROUPS[listId], setUpActions];

  return listActionGroups.map((actionGroup) =>
    actionGroup.filter((rowAction) => !isAnyProjectLoading || rowAction !== ROW_ACTIONS.STOP_ONGOING_AGENTS)
  );
};

// The update button leads the Sessions list's header while a newer Aggregor is published.
export const listListInlineActions = (listId: SessionListId, availableAppVersion: string): readonly RowAction[] =>
  listId === SESSION_LISTS.SESSIONS && availableAppVersion !== ""
    ? [ROW_ACTIONS.OPEN_APP_UPDATE, ...LIST_INLINE_ACTIONS[listId]]
    : LIST_INLINE_ACTIONS[listId];
