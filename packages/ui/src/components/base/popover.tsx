import {Popover as PopoverPrimitive} from "@base-ui/react/popover";
import {cn} from "cn";
import * as React from "react";

import {CollapsibleDepthReset} from "@pkg/ui/src/components/base/collapsible.tsx";

const Popover = ({...props}: PopoverPrimitive.Root.Props) => <PopoverPrimitive.Root data-slot="popover" {...props} />;

const PopoverTrigger = ({...props}: PopoverPrimitive.Trigger.Props) => (
  <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
);

const PopoverContent = ({
  className,
  align = "center",
  alignOffset = 0,
  side = "bottom",
  sideOffset = 4,
  ...props
}: PopoverPrimitive.Popup.Props &
  Pick<PopoverPrimitive.Positioner.Props, "align" | "alignOffset" | "side" | "sideOffset">) => (
  <PopoverPrimitive.Portal>
    <PopoverPrimitive.Positioner
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      className="isolate z-50 outline-none">
      <CollapsibleDepthReset>
        <PopoverPrimitive.Popup
          data-slot="popover-content"
          className={cn(
            "z-50 scrollbar-minimal flex max-h-(--available-height) w-72 max-w-(--available-width) origin-(--transform-origin) flex-col gap-2.5 overflow-x-hidden overflow-y-auto rounded-xl bg-level p-1.5 text-sm text-popover-foreground shadow-xl ring-1 ring-brand/25 transition-[opacity,scale] duration-150 ease-out outline-none [--level:1] data-ending-style:opacity-0 data-starting-style:opacity-0 motion-ok:data-ending-style:scale-95 motion-ok:data-starting-style:scale-95",
            className
          )}
          {...props}
        />
      </CollapsibleDepthReset>
    </PopoverPrimitive.Positioner>
  </PopoverPrimitive.Portal>
);

const PopoverHeader = ({className, ...props}: React.ComponentProps<"div">) => (
  <div data-slot="popover-header" className={cn("flex flex-col gap-0.5 text-sm", className)} {...props} />
);

const PopoverTitle = ({className, ...props}: PopoverPrimitive.Title.Props) => (
  <PopoverPrimitive.Title data-slot="popover-title" className={cn("font-medium", className)} {...props} />
);

const PopoverDescription = ({className, ...props}: PopoverPrimitive.Description.Props) => (
  <PopoverPrimitive.Description
    data-slot="popover-description"
    className={cn("text-muted-foreground", className)}
    {...props}
  />
);

export {Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger};
