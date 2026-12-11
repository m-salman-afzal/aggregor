import {ATTENTION_PULSE} from "@/modules/sessions/sessions.constant.ts";

export const SESSION_BRANCHES_ATTRIBUTE = "data-session-branches";

export const REVIEW_COMMENTS_SEND_ATTRIBUTE = "data-review-comments-send";

export const REVIEW_COMMENT_LOCATIONS_ATTRIBUTE = "data-review-comment-locations";

export const AGENT_ICON =
  "size-4.5 shrink-0 opacity-60 transition-opacity duration-150 group-hover/row:opacity-100 " +
  "in-aria-[current=true]:opacity-100";

export const REVIEW_COMMENT_COUNT = `flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1 tabular-nums underline-offset-2 hover:underline ${ATTENTION_PULSE}`;
