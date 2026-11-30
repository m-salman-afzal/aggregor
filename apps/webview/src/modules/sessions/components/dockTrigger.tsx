import {cn} from "cn";
import {ChevronUpIcon} from "lucide-react";

import {CollapsibleTrigger} from "@pkg/ui/src/components/base/collapsible.tsx";

import type {ReactNode} from "react";

interface DockTriggerProps {
  readonly children?: ReactNode;
  readonly className?: string | undefined;
  readonly title: string;
}

export const DockTrigger = (props: DockTriggerProps) => (
  <CollapsibleTrigger
    className={cn(
      "group flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-semibold tracking-wider text-muted-foreground uppercase transition-colors duration-150 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
      props.className
    )}>
    <span className="shrink-0">{props.title}</span>
    <ChevronUpIcon
      aria-hidden
      className="size-3.5 shrink-0 group-data-panel-open:rotate-180 motion-ok:transition-transform motion-ok:duration-200"
    />
    {props.children}
    <span
      aria-hidden
      className="h-px min-w-4 flex-1 bg-hairline transition-opacity duration-150 group-hover/row:opacity-0"
    />
  </CollapsibleTrigger>
);
