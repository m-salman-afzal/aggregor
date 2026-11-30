import {cn} from "cn";
import * as React from "react";

const Skeleton = ({className, ...props}: React.ComponentProps<"div">) => (
  <div
    aria-hidden
    data-slot="skeleton"
    className={cn("animate-skeleton-in rounded-md bg-lift-1 motion-ok:animate-skeleton-in-and-pulse", className)}
    {...props}
  />
);

export {Skeleton};
