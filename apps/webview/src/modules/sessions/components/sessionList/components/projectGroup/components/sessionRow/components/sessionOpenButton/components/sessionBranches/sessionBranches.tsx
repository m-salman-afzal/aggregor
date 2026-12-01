import {SessionBranchLine} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/components/sessionBranchLine/sessionBranchLine.tsx";
import {SessionBranchSummary} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/components/sessionBranchSummary.tsx";
import {useSessionBranches} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/sessionBranches.hook.ts";
import {SESSION_BRANCHES_ATTRIBUTE} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/sessionOpenButton.constant.ts";
import {SESSION_ROW_LABELS} from "@pkg/constants/src/sessionsView.constant.ts";
import {Popover, PopoverContent, PopoverTrigger} from "@pkg/ui/src/components/base/popover.tsx";

import type {SessionListItemDto} from "@/dtos/session.dto.ts";

interface SessionBranchesProps {
  readonly sessionListItem: SessionListItemDto;
}

// The trigger sits inside the row's button, which can't hold another button, so it renders as a span.
export const SessionBranches = (props: SessionBranchesProps) => {
  const sessionBranchesView = useSessionBranches(props);

  if (!sessionBranchesView.hasBranchList) return <SessionBranchSummary sessionListItem={props.sessionListItem} />;

  return (
    <Popover onOpenChange={sessionBranchesView.setIsBranchListOpen} open={sessionBranchesView.isBranchListOpen}>
      <PopoverTrigger
        {...{[SESSION_BRANCHES_ATTRIBUTE]: true}}
        className="-mx-1 flex min-w-0 cursor-pointer items-center rounded-md px-1 transition-colors duration-150 *:pointer-events-none hover:bg-lift-1 data-popup-open:bg-lift-2"
        delay={300}
        nativeButton={false}
        openOnHover
        render={<span />}
        title="">
        <SessionBranchSummary sessionListItem={props.sessionListItem} />
      </PopoverTrigger>
      <PopoverContent {...{[SESSION_BRANCHES_ATTRIBUTE]: true}} align="start" className="w-auto min-w-56 gap-0.5">
        <span className="px-2 pt-1 pb-0.5 text-xs font-medium text-muted-foreground">
          {SESSION_ROW_LABELS.BRANCHES_HEADING}
        </span>
        {props.sessionListItem.branches.map((sessionBranch) => (
          <SessionBranchLine
            key={sessionBranch.branchName}
            onOpenPullRequest={sessionBranchesView.openBranchPullRequest}
            sessionBranch={sessionBranch}
          />
        ))}
      </PopoverContent>
    </Popover>
  );
};
