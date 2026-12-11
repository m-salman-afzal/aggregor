import {SESSION_ROW_LABELS} from "@pkg/constants/src/sessionsView.constant.ts";

import type {SessionReviewCommentDto} from "@/dtos/session.dto.ts";

export const makeReviewCommentLocation = (pendingReviewComment: SessionReviewCommentDto) =>
  pendingReviewComment.startLine === pendingReviewComment.endLine
    ? SESSION_ROW_LABELS.REVIEW_COMMENT_LINE(pendingReviewComment.relativeFilePath, pendingReviewComment.startLine)
    : SESSION_ROW_LABELS.REVIEW_COMMENT_LINES(
        pendingReviewComment.relativeFilePath,
        pendingReviewComment.startLine,
        pendingReviewComment.endLine
      );

export const makeReviewCommentsTooltip = (pendingReviewCommentCount: number) =>
  pendingReviewCommentCount === 1
    ? SESSION_ROW_LABELS.REVIEW_COMMENT_TOOLTIP
    : SESSION_ROW_LABELS.REVIEW_COMMENTS_TOOLTIP(pendingReviewCommentCount);
