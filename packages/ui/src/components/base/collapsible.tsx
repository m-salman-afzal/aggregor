import {Collapsible as CollapsiblePrimitive} from "@base-ui/react/collapsible";
import {cn} from "cn";
import {createContext, useContext} from "react";

import type {CSSProperties, ReactNode} from "react";

const MAX_OPEN_DEPTH = 10;
// An open trigger takes its collapsible's depth shade, so each nested open row is a step above the one it sits in.
const OPEN_TRIGGER_HIGHLIGHT = "data-panel-open:bg-open-depth";
// A gap under an open trigger, so its highlight never touches the first row below it.
const PANEL_TOP_GAP = "*:first:mt-1";

const CollapsibleDepthContext = createContext(0);

const Collapsible = ({style, ...props}: CollapsiblePrimitive.Root.Props) => {
  const openDepth = Math.min(useContext(CollapsibleDepthContext) + 1, MAX_OPEN_DEPTH);
  const depthStyle = {"--open-depth": openDepth} as CSSProperties;

  return (
    <CollapsibleDepthContext value={openDepth}>
      <CollapsiblePrimitive.Root
        data-slot="collapsible"
        style={(rootState) => ({...depthStyle, ...(typeof style === "function" ? style(rootState) : style)})}
        {...props}
      />
    </CollapsibleDepthContext>
  );
};

// A surface of its own, such as a popover, starts its nesting again, so its first open row is one small step above it.
const CollapsibleDepthReset = (props: {readonly children: ReactNode}) => (
  <CollapsibleDepthContext value={0}>{props.children}</CollapsibleDepthContext>
);

const CollapsibleTrigger = ({className, ...props}: CollapsiblePrimitive.Trigger.Props) => (
  <CollapsiblePrimitive.Trigger
    className={(triggerState) =>
      cn(OPEN_TRIGGER_HIGHLIGHT, typeof className === "function" ? className(triggerState) : className)
    }
    data-slot="collapsible-trigger"
    {...props}
  />
);

const CollapsibleContent = ({className, ...props}: CollapsiblePrimitive.Panel.Props) => (
  <CollapsiblePrimitive.Panel
    className={(panelState) => cn(PANEL_TOP_GAP, typeof className === "function" ? className(panelState) : className)}
    data-slot="collapsible-content"
    {...props}
  />
);

export {Collapsible, CollapsibleContent, CollapsibleDepthReset, CollapsibleTrigger};
