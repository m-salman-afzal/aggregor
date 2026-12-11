import {SessionBranchLine} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/components/sessionBranchLine/sessionBranchLine.tsx";
import {SessionBranchStack} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/components/sessionBranchStack.tsx";

import type {SessionBranchDto} from "@/dtos/session.dto.ts";
import type {SessionBranchListEntry} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/sessionBranches.type.ts";

interface SessionBranchListProps {
  readonly branchListEntries: readonly SessionBranchListEntry[];
  readonly onOpenPullRequest: (sessionBranch: SessionBranchDto) => void;
}

export const SessionBranchList = (props: SessionBranchListProps) =>
  props.branchListEntries.map((branchListEntry) =>
    branchListEntry.sessionBranchStack === undefined ? (
      <SessionBranchLine
        key={branchListEntry.sessionBranch.branchName}
        onOpenPullRequest={props.onOpenPullRequest}
        sessionBranch={branchListEntry.sessionBranch}
      />
    ) : (
      <SessionBranchStack
        key={`stack-${branchListEntry.sessionBranchStack.stackNumber}`}
        onOpenPullRequest={props.onOpenPullRequest}
        sessionBranchStack={branchListEntry.sessionBranchStack}
      />
    )
  );
