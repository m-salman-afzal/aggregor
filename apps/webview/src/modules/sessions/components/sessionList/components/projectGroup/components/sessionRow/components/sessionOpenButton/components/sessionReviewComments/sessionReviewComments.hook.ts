import {useValueChangePop} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/hooks/valueChangePop.hook.ts";
import {runCommandOnHost} from "@/modules/sessions/sessions.service.ts";
import {REVIEW_COMMENT_COMMANDS} from "@pkg/constants/src/reviewComment.constant.ts";

import type {MouseEvent} from "react";

import type {SessionReviewCommentDto} from "@/dtos/session.dto.ts";

interface UseSessionReviewCommentsProps {
  readonly pendingReviewComments: readonly SessionReviewCommentDto[];
}

export const useSessionReviewComments = (props: UseSessionReviewCommentsProps) => {
  const countChangePop = useValueChangePop({watchedValue: `${props.pendingReviewComments.length}`});
  const keepRightClickFromRow = (rightClick: MouseEvent<HTMLElement>) => {
    rightClick.stopPropagation();
  };
  const revealReviewComment = (reviewCommentId: string) => {
    runCommandOnHost(REVIEW_COMMENT_COMMANDS.REVEAL, {reviewCommentId});
  };

  return {countChangePop, keepRightClickFromRow, revealReviewComment};
};
