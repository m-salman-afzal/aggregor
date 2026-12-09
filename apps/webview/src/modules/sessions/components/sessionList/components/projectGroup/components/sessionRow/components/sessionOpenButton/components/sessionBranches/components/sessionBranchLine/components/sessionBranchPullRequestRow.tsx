import {SessionPullRequest} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/components/sessionPullRequest.tsx";
import {SESSION_ROW_LABELS} from "@pkg/constants/src/sessionsView.constant.ts";

import type {SessionBranchDto} from "@/dtos/session.dto.ts";

interface SessionBranchPullRequestRowProps {
  readonly sessionBranch: SessionBranchDto;
}

export const SessionBranchPullRequestRow = (props: SessionBranchPullRequestRowProps) => (
  <span className="flex min-w-0 items-center gap-2">
    {props.sessionBranch.pullRequest !== undefined && (
      <>
        <SessionPullRequest pullRequest={props.sessionBranch.pullRequest} />
        <span className="min-w-0 flex-1 truncate">{props.sessionBranch.pullRequest.title}</span>
      </>
    )}
    {props.sessionBranch.pullRequest === undefined && (
      <span className="min-w-0 flex-1 truncate text-muted-foreground">
        {props.sessionBranch.pullRequestLookupProblem === undefined
          ? SESSION_ROW_LABELS.NO_PULL_REQUEST
          : SESSION_ROW_LABELS.PULL_REQUEST_NOT_CHECKED}
      </span>
    )}
    {props.sessionBranch.isCheckedOut && (
      <span
        aria-label={SESSION_ROW_LABELS.CHECKED_OUT}
        className="size-2 shrink-0 rounded-full bg-diff-added ring-3 ring-diff-added/25"
        role="img"
        title={SESSION_ROW_LABELS.CHECKED_OUT}
      />
    )}
  </span>
);
