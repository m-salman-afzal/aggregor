import {Collapsible, CollapsibleContent} from "@pkg/ui/src/components/base/collapsible.tsx";

import type {ReactNode} from "react";

interface FoldingDockProps {
  readonly children: ReactNode;
  readonly header: ReactNode;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
}

export const FoldingDock = (props: FoldingDockProps) => (
  <Collapsible className="shrink-0 pt-1" onOpenChange={props.onOpenChange} open={props.isOpen}>
    {props.header}
    <CollapsibleContent className="scrollbar-minimal h-[40vh] overflow-y-auto data-ending-style:h-0 data-starting-style:h-0 motion-ok:transition-[height] motion-ok:duration-250 motion-ok:ease-out">
      {props.children}
    </CollapsibleContent>
  </Collapsible>
);
