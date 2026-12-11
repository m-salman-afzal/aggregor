import {SessionBranchLine} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/components/sessionBranchLine/sessionBranchLine.tsx";
import {SessionBranchStackHeader} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/components/sessionBranchStackHeader.tsx";
import {COLLAPSIBLE_PANEL} from "@/modules/sessions/sessions.constant.ts";
import {Collapsible, CollapsibleContent} from "@pkg/ui/src/components/base/collapsible.tsx";

import type {SessionBranchDto} from "@/dtos/session.dto.ts";
import type {SessionBranchStack as SessionBranchStackShape} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/sessionBranches.type.ts";

interface SessionBranchStackProps {
  readonly onOpenPullRequest: (sessionBranch: SessionBranchDto) => void;
  readonly sessionBranchStack: SessionBranchStackShape;
}

export const SessionBranchStack = (props: SessionBranchStackProps) => {
  const topStackedBranch = props.sessionBranchStack.stackedBranches.at(-1);
  if (topStackedBranch === undefined) return null;

  return (
    <Collapsible className="flex min-w-0 flex-col">
      <SessionBranchStackHeader topStackedBranch={topStackedBranch} />
      <CollapsibleContent className={COLLAPSIBLE_PANEL}>
        <div className="flex min-w-0 flex-col gap-0.5 pt-0.5 pl-3">
          {props.sessionBranchStack.stackedBranches.map((stackedBranch) => (
            <SessionBranchLine
              key={stackedBranch.sessionBranch.branchName}
              onOpenPullRequest={props.onOpenPullRequest}
              sessionBranch={stackedBranch.sessionBranch}
            />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};
