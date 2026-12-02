import {
  listListActionGroups,
  listListInlineActions,
  listSetUpActions,
  selectAvailableAppVersion,
  selectIsAgentSkillInstalled,
  selectIsAnyProjectLoading,
  selectIsListOpen,
  selectIsVsCodeLookOfferable,
  selectWaitingCount
} from "@/modules/sessions/components/sessionList/sessionList.utils.ts";
import {SESSIONS_LABELS} from "@/modules/sessions/sessions.constant.ts";
import {runCommandOnHost} from "@/modules/sessions/sessions.service.ts";
import {useSessionsStore} from "@/modules/sessions/stores/sessions/sessions.store.ts";
import {PROJECT_COMMANDS} from "@pkg/constants/src/project.constant.ts";
import {SESSION_LISTS} from "@pkg/constants/src/sessionsView.constant.ts";

import type {SessionListId} from "@/modules/sessions/sessions.type.ts";

interface UseSessionListProps {
  readonly listId: SessionListId;
}

export const useSessionList = (props: UseSessionListProps) => {
  const isArchive = props.listId === SESSION_LISTS.ARCHIVE;
  const isOpen = useSessionsStore({selectFromState: selectIsListOpen(props.listId)});
  const projectRows = useSessionsStore({
    selectFromState: (sessionsState) => (isArchive ? sessionsState.archiveProjectRows : sessionsState.projectRows)
  });
  const isAnyProjectLoading = useSessionsStore({selectFromState: selectIsAnyProjectLoading});
  const waitingCount = useSessionsStore({selectFromState: selectWaitingCount(props.listId)});
  const isAgentSkillInstalled = useSessionsStore({selectFromState: selectIsAgentSkillInstalled});
  const isVsCodeLookOfferable = useSessionsStore({selectFromState: selectIsVsCodeLookOfferable});
  const availableAppVersion = useSessionsStore({selectFromState: selectAvailableAppVersion});
  const setUpActions = listSetUpActions(props.listId, isAgentSkillInstalled, isVsCodeLookOfferable);
  const setListOpen = useSessionsStore({selectFromState: (sessionsState) => sessionsState.setListOpen});
  const addProject = () => {
    runCommandOnHost(PROJECT_COMMANDS.ADD);
  };
  const setOpen = (isNowOpen: boolean) => {
    setListOpen(props.listId, isNowOpen);
  };

  return {
    actionGroups: listListActionGroups(props.listId, isAnyProjectLoading, setUpActions),
    addProject,
    inlineActions: listListInlineActions(props.listId, availableAppVersion),
    isOpen,
    projectRows,
    setOpen,
    title: isArchive ? SESSIONS_LABELS.ARCHIVE_TITLE : SESSIONS_LABELS.SESSIONS_TITLE,
    waitingCount
  };
};
