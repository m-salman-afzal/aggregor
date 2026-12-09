import {useState} from "react";

import {openSessionBranchPullRequest} from "@/modules/sessions/sessions.service.ts";

import type {SessionBranchDto, SessionListItemDto} from "@/dtos/session.dto.ts";

interface UseSessionBranchesProps {
  readonly sessionListItem: SessionListItemDto;
}

export const useSessionBranches = (props: UseSessionBranchesProps) => {
  const [isBranchListOpen, setIsBranchListOpen] = useState(false);
  const openBranchPullRequest = (sessionBranch: SessionBranchDto) => {
    openSessionBranchPullRequest(props.sessionListItem.sessionId, sessionBranch);
    setIsBranchListOpen(false);
  };

  return {
    hasBranchList:
      props.sessionListItem.branches.length > 1 ||
      props.sessionListItem.branches.some(
        (sessionBranch) =>
          sessionBranch.pullRequest !== undefined || sessionBranch.pullRequestLookupProblem !== undefined
      ),
    isBranchListOpen,
    openBranchPullRequest,
    setIsBranchListOpen
  };
};
