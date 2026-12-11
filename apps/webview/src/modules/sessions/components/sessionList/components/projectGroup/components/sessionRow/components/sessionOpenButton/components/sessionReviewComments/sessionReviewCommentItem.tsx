import {makeReviewCommentLocation} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionReviewComments/sessionReviewComments.utils.ts";
import {ContextMenuItem} from "@pkg/ui/src/components/base/context-menu.tsx";

import type {SessionReviewCommentDto} from "@/dtos/session.dto.ts";

interface SessionReviewCommentItemProps {
  readonly onRevealReviewComment: (reviewCommentId: string) => void;
  readonly pendingReviewComment: SessionReviewCommentDto;
}

export const SessionReviewCommentItem = (props: SessionReviewCommentItemProps) => (
  <ContextMenuItem
    className="flex-col items-start gap-0.5"
    onClick={() => {
      props.onRevealReviewComment(props.pendingReviewComment.reviewCommentId);
    }}>
    <span className="max-w-full truncate font-mono text-xs">
      {makeReviewCommentLocation(props.pendingReviewComment)}
    </span>
    <span className="max-w-full truncate text-muted-foreground">{props.pendingReviewComment.textPreview}</span>
  </ContextMenuItem>
);
