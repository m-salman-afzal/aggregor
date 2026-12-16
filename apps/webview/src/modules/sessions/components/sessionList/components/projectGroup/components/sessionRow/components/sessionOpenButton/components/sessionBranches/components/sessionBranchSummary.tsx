import {GitBranchIcon} from "lucide-react";

import {SessionDiffStats} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/components/sessionDiffStats.tsx";
import {SessionPullRequest} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/components/sessionPullRequest.tsx";
import {SESSION_ROW_LABELS} from "@pkg/constants/src/sessionsView.constant.ts";

import type {SessionListItemDto} from "@/dtos/session.dto.ts";

interface SessionBranchSummaryProps {
  readonly sessionListItem: SessionListItemDto;
}

export const SessionBranchSummary = (props: SessionBranchSummaryProps) => (
  <span className="flex min-w-0 items-center gap-2">
    {props.sessionListItem.pullRequest !== undefined && (
      <SessionPullRequest pullRequest={props.sessionListItem.pullRequest} />
    )}
    {props.sessionListItem.branchName !== undefined && (
      <span className="flex min-w-0 items-center gap-1" title={props.sessionListItem.branchName}>
        <GitBranchIcon aria-hidden className="size-3.5 shrink-0" />
        <span className="truncate">{props.sessionListItem.branchName}</span>
      </span>
    )}
    {props.sessionListItem.branches.length > 1 && (
      <span className="flex shrink-0 items-center gap-1 text-muted-foreground/70 tabular-nums">
        {props.sessionListItem.branchName === undefined && <GitBranchIcon aria-hidden className="size-3.5 shrink-0" />}
        {SESSION_ROW_LABELS.OTHER_BRANCH_COUNT(props.sessionListItem.branches.length - 1)}
      </span>
    )}
    {props.sessionListItem.diffStats !== undefined && props.sessionListItem.diffStats.changedFileCount > 0 && (
      <SessionDiffStats
        diffStats={props.sessionListItem.diffStats}
        tooltipText={SESSION_ROW_LABELS.SESSION_DIFF_STATS_TOOLTIP(
          props.sessionListItem.diffStats.changedFileCount,
          props.sessionListItem.diffStats.insertionCount,
          props.sessionListItem.diffStats.deletionCount
        )}
      />
    )}
  </span>
);
