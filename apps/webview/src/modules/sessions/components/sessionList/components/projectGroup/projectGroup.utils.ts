import {ROW_ACTIONS} from "@/modules/sessions/sessions.constant.ts";
import {SESSION_LISTS} from "@pkg/constants/src/sessionsView.constant.ts";

import type {ProjectListItemDto} from "@/dtos/project.dto.ts";
import type {RowAction, SessionListId} from "@/modules/sessions/sessions.type.ts";

export const keepApplyingActions = (actionGroups: readonly (readonly (false | RowAction)[])[]) =>
  actionGroups
    .map((actionGroup) => actionGroup.filter((rowAction): rowAction is RowAction => rowAction !== false))
    .filter((actionGroup) => actionGroup.length > 0);

// Stopping asks first only for the running agents it knows, so it waits until the project's sessions are read.
export const listProjectActionGroups = (
  projectListItem: ProjectListItemDto,
  listId: SessionListId,
  areSessionsLoading: boolean
) =>
  listId === SESSION_LISTS.ARCHIVE
    ? [[ROW_ACTIONS.STOP_ARCHIVED_PROJECT_AGENTS]]
    : keepApplyingActions([
        [
          projectListItem.canMoveUp && ROW_ACTIONS.MOVE_PROJECT_UP,
          projectListItem.canMoveDown && ROW_ACTIONS.MOVE_PROJECT_DOWN
        ],
        [!areSessionsLoading && ROW_ACTIONS.STOP_PROJECT_AGENTS, ROW_ACTIONS.ARCHIVE_PROJECT_SESSIONS],
        [ROW_ACTIONS.IMPORT_SESSIONS],
        [ROW_ACTIONS.PROJECT_SETTINGS, projectListItem.isAdded && ROW_ACTIONS.REMOVE_PROJECT]
      ]);

export const listProjectInlineActions = (listId: SessionListId, hasLeftovers: boolean) => {
  if (listId !== SESSION_LISTS.SESSIONS) return [];

  return hasLeftovers
    ? [ROW_ACTIONS.CLEAN_UP_LEFTOVERS, ROW_ACTIONS.OPEN_PROJECT_TERMINAL, ROW_ACTIONS.NEW_SESSION]
    : [ROW_ACTIONS.OPEN_PROJECT_TERMINAL, ROW_ACTIONS.NEW_SESSION];
};
