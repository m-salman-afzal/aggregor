import {ChevronRightIcon, LayersIcon} from "lucide-react";

import {SESSION_BRANCH_STACK_LABELS} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/sessionBranches.constant.ts";
import {CollapsibleTrigger} from "@pkg/ui/src/components/base/collapsible.tsx";

import type {StackedSessionBranch} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/sessionBranches.type.ts";

interface SessionBranchStackHeaderProps {
  readonly topStackedBranch: StackedSessionBranch;
}

export const SessionBranchStackHeader = (props: SessionBranchStackHeaderProps) => (
  <CollapsibleTrigger className="group/stack flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-left text-xs text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent data-panel-open:bg-accent data-panel-open:text-accent-foreground">
    <ChevronRightIcon
      aria-hidden
      className="size-3.5 shrink-0 group-data-panel-open/stack:rotate-90 motion-ok:transition-transform motion-ok:duration-200"
    />
    <LayersIcon aria-hidden className="size-3.5 shrink-0" />
    {SESSION_BRANCH_STACK_LABELS.HEADER(
      props.topStackedBranch.stack.number,
      props.topStackedBranch.stack.position,
      props.topStackedBranch.stack.size
    )}
  </CollapsibleTrigger>
);
