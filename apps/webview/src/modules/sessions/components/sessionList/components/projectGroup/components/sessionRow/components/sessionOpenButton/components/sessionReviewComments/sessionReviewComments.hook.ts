import {runCommandOnHost} from "@/modules/sessions/sessions.service.ts";
import {REVIEW_COMMENT_COMMANDS} from "@pkg/constants/src/reviewComment.constant.ts";

import type {MouseEvent} from "react";

export const useSessionReviewComments = () => {
  const keepRightClickFromRow = (rightClick: MouseEvent<HTMLElement>) => {
    rightClick.stopPropagation();
  };
  const revealReviewComment = (reviewCommentId: string) => {
    runCommandOnHost(REVIEW_COMMENT_COMMANDS.REVEAL, {reviewCommentId});
  };

  return {keepRightClickFromRow, revealReviewComment};
};
