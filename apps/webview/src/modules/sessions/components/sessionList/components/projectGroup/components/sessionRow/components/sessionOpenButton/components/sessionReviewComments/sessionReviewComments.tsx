import {cn} from "cn";
import {MessageSquareTextIcon} from "lucide-react";

import {SessionReviewCommentItem} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionReviewComments/sessionReviewCommentItem.tsx";
import {useSessionReviewComments} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionReviewComments/sessionReviewComments.hook.ts";
import {makeReviewCommentsTooltip} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionReviewComments/sessionReviewComments.utils.ts";
import {
  REVIEW_COMMENT_LOCATIONS_ATTRIBUTE,
  REVIEW_COMMENTS_SEND_ATTRIBUTE
} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/sessionOpenButton.constant.ts";
import {ATTENTION_PULSE} from "@/modules/sessions/sessions.constant.ts";
import {ContextMenu, ContextMenuContent, ContextMenuTrigger} from "@pkg/ui/src/components/base/context-menu.tsx";

import type {SessionReviewCommentDto} from "@/dtos/session.dto.ts";

interface SessionReviewCommentsProps {
  readonly pendingReviewComments: readonly SessionReviewCommentDto[];
}

// Its menu sits inside the row's own, so the right-click stops here rather than opening the row's menu too.
export const SessionReviewComments = (props: SessionReviewCommentsProps) => {
  const sessionReviewCommentsView = useSessionReviewComments();

  return (
    <ContextMenu>
      <ContextMenuTrigger
        {...{[REVIEW_COMMENTS_SEND_ATTRIBUTE]: true}}
        className={cn(
          "flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1 tabular-nums underline-offset-2 hover:underline",
          ATTENTION_PULSE
        )}
        onContextMenu={sessionReviewCommentsView.keepRightClickFromRow}
        render={<span />}
        title={makeReviewCommentsTooltip(props.pendingReviewComments.length)}>
        <MessageSquareTextIcon aria-hidden className="size-3.5 shrink-0" />
        <span>{props.pendingReviewComments.length}</span>
      </ContextMenuTrigger>
      <ContextMenuContent {...{[REVIEW_COMMENT_LOCATIONS_ATTRIBUTE]: true}} className="w-auto max-w-80 min-w-48">
        {props.pendingReviewComments.map((pendingReviewComment) => (
          <SessionReviewCommentItem
            key={pendingReviewComment.reviewCommentId}
            onRevealReviewComment={sessionReviewCommentsView.revealReviewComment}
            pendingReviewComment={pendingReviewComment}
          />
        ))}
      </ContextMenuContent>
    </ContextMenu>
  );
};
