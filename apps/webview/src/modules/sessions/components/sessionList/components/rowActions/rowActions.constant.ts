import type {SessionListItemDto} from "@/dtos/session.dto.ts";

export const ALWAYS_SHOWN_ACTION_BAR = "flex shrink-0 items-center gap-1 pr-2";

export const HOVER_ACTION_BAR =
  "absolute inset-y-0 right-0 flex items-center gap-1 rounded-r-lg bg-inherit pr-1.5 pl-2 opacity-0 " +
  "transition-opacity duration-150 group-hover/row:opacity-100 group-has-focus-visible/row:opacity-100 " +
  "has-data-popup-open:opacity-100 [@media(hover:none)]:opacity-100";

export const ROW_SURFACE =
  "group/row relative flex min-w-0 items-center rounded-lg bg-level transition-colors duration-150 " +
  "hover:[--level:1] has-focus-visible:[--level:1] has-data-popup-open:[--level:1] has-data-panel-open:bg-open-depth";

export const HEADER_SURFACE = "group/row relative flex min-w-0 items-center";

export const ACTION_BUTTON =
  "size-7 rounded-lg text-muted-foreground hover:text-foreground-strong aria-expanded:text-foreground-strong";

export const ACTION_ICON = "size-4";

// It draws the eye while an update waits: its ring fades in and out and sends waves out; with less motion, it holds still.
export const PULSING_ACTION_BUTTON =
  "text-brand ring-2 ring-brand/60 motion-ok:ring-0 " +
  "before:pointer-events-none before:absolute before:inset-0 before:rounded-[inherit] before:ring-2 before:ring-brand " +
  "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:ring-2 after:ring-brand/70 " +
  "before:hidden after:hidden motion-ok:before:block motion-ok:after:block " +
  "motion-ok:before:animate-ring-fade motion-ok:after:animate-ring-wave";

export const ATTENTION_DOT = "absolute top-1 right-1 size-1.5 rounded-full bg-destructive";

export const TURN_RUNNING_STATUSES: readonly SessionListItemDto["status"][] = ["working", "blocked"];
