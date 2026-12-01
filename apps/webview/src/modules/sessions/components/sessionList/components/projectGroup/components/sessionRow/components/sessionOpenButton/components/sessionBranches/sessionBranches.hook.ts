import {useState} from "react";

import {runCommandOnHost} from "@/modules/sessions/sessions.service.ts";
import {GITHUB_CLI_COMMANDS} from "@pkg/constants/src/gitHubCli.constant.ts";

import type {SessionBranchDto, SessionListItemDto} from "@/dtos/session.dto.ts";

interface UseSessionBranchesProps {
  readonly sessionListItem: SessionListItemDto;
}

export const useSessionBranches = (props: UseSessionBranchesProps) => {
  const [isBranchListOpen, setIsBranchListOpen] = useState(false);
  const openBranchPullRequest = (sessionBranch: SessionBranchDto) => {
    runCommandOnHost(
      GITHUB_CLI_COMMANDS.OPEN_SESSION_PULL_REQUEST,
      sessionBranch.isCheckedOut
        ? {sessionId: props.sessionListItem.sessionId}
        : {branchName: sessionBranch.branchName, sessionId: props.sessionListItem.sessionId}
    );
    setIsBranchListOpen(false);
  };

  return {
    hasBranchList:
      props.sessionListItem.branches.length > 1 ||
      props.sessionListItem.branches.some((sessionBranch) => sessionBranch.pullRequest !== undefined),
    isBranchListOpen,
    openBranchPullRequest,
    setIsBranchListOpen
  };
};
