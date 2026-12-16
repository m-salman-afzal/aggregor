import {GitBranchIcon} from "lucide-react";

import {SessionDiffStats} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/components/sessionDiffStats.tsx";
import {SESSION_ROW_LABELS} from "@pkg/constants/src/sessionsView.constant.ts";

import type {SessionBranchDto} from "@/dtos/session.dto.ts";

interface SessionBranchNameRowProps {
  readonly sessionBranch: SessionBranchDto;
}

export const SessionBranchNameRow = (props: SessionBranchNameRowProps) => (
  <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
    <GitBranchIcon aria-hidden className="size-3.5 shrink-0" />
    <span className="min-w-0 flex-1 truncate" title={props.sessionBranch.branchName}>
      {props.sessionBranch.branchName}
    </span>
    {props.sessionBranch.diffStats !== undefined && props.sessionBranch.diffStats.changedFileCount > 0 && (
      <SessionDiffStats
        diffStats={props.sessionBranch.diffStats}
        tooltipText={SESSION_ROW_LABELS.BRANCH_DIFF_STATS_TOOLTIP(
          props.sessionBranch.diffStats.changedFileCount,
          props.sessionBranch.diffStats.insertionCount,
          props.sessionBranch.diffStats.deletionCount
        )}
      />
    )}
  </span>
);
