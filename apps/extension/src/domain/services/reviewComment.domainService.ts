import {Array, Context, Effect, Layer, Order, Result, String} from "effect";

import type {ReviewCommentEntity} from "@/entities/reviewComment/reviewComment.entity.ts";
import type {ProjectPathValueObject} from "@/valueObjects/projectPath.valueObject.ts";

const FOLDER_PATH_SEPARATOR = "/";
const REVIEW_PROMPT_CITE_PREFIX = "cite: ";
const REVIEW_PROMPT_LINE_RANGE_SEPARATOR = ":";
const REVIEW_PROMPT_FILE_VERSION_PREFIX = " (as in ";
const REVIEW_PROMPT_FILE_VERSION_SUFFIX = ")";
const REVIEW_PROMPT_QUOTED_LINE_PREFIX = "> ";
const FILE_VERSION_LINE_BREAK = /\r?\n/u;
const REVIEW_PROMPT_LINE_SEPARATOR = "\n";
const REVIEW_PROMPT_BLOCK_SEPARATOR = "\n\n";
const REVIEW_PROMPT_HEADER = "\n-----Answer/Fix the following:\n";
const REVIEW_PROMPT_FOOTER = "\n\n-----\n";

const ReviewCommentPromptOrder = Order.combine(
  Order.mapInput(Order.String, (reviewComment: ReviewCommentEntity) => reviewComment.filePath),
  Order.mapInput(Order.Number, (reviewComment: ReviewCommentEntity) => reviewComment.startLine)
);

export class ReviewCommentDomainService extends Context.Service<ReviewCommentDomainService>()(
  "aggregor-app/domain/services/reviewComment.domainService/ReviewCommentDomainService",
  {
    make: Effect.fn("ReviewCommentDomainService.make")(function* () {
      const findReviewCommentsInFolder = Effect.fn("ReviewCommentDomainService.findReviewCommentsInFolder")(function* (
        reviewComments: readonly ReviewCommentEntity[],
        folderPath: ProjectPathValueObject
      ) {
        const folderPathPrefix = `${folderPath}${FOLDER_PATH_SEPARATOR}`;
        const folderReviewComments = Array.filter(reviewComments, (reviewComment) =>
          String.startsWith(folderPathPrefix)(reviewComment.filePath)
        );

        return Array.sort(folderReviewComments, ReviewCommentPromptOrder);
      });

      const findRelativeFilePath = Effect.fn("ReviewCommentDomainService.findRelativeFilePath")(function* (
        reviewComment: ReviewCommentEntity,
        folderPath: ProjectPathValueObject
      ) {
        return String.slice(`${folderPath}${FOLDER_PATH_SEPARATOR}`.length)(reviewComment.filePath);
      });

      const formatFileVersionCiteSuffix = Effect.fn("ReviewCommentDomainService.formatFileVersionCiteSuffix")(
        function* (reviewComment: ReviewCommentEntity) {
          return reviewComment.fileVersionName === undefined
            ? ""
            : `${REVIEW_PROMPT_FILE_VERSION_PREFIX}${reviewComment.fileVersionName}${REVIEW_PROMPT_FILE_VERSION_SUFFIX}`;
        }
      );

      const formatQuotedFileVersionLines = Effect.fn("ReviewCommentDomainService.formatQuotedFileVersionLines")(
        function* (reviewComment: ReviewCommentEntity) {
          return Result.fromNullishOr(reviewComment.fileVersionLinesText, () => undefined).pipe(
            Result.map(String.split(FILE_VERSION_LINE_BREAK)),
            Result.map(Array.map((fileVersionLine) => `${REVIEW_PROMPT_QUOTED_LINE_PREFIX}${fileVersionLine}`)),
            Result.getOrElse(() => [])
          );
        }
      );

      const formatReviewPromptBlock = Effect.fn("ReviewCommentDomainService.formatReviewPromptBlock")(function* (
        reviewComment: ReviewCommentEntity,
        folderPath: ProjectPathValueObject
      ) {
        const relativeFilePath = yield* findRelativeFilePath(reviewComment, folderPath);
        const fileVersionCiteSuffix = yield* formatFileVersionCiteSuffix(reviewComment);
        const citeLine = `${REVIEW_PROMPT_CITE_PREFIX}${relativeFilePath}${REVIEW_PROMPT_LINE_RANGE_SEPARATOR}${reviewComment.lineRange}${fileVersionCiteSuffix}`;
        const quotedFileVersionLines = yield* formatQuotedFileVersionLines(reviewComment);

        return Array.join([citeLine, ...quotedFileVersionLines, reviewComment.body], REVIEW_PROMPT_LINE_SEPARATOR);
      });

      const formatReviewPrompt = Effect.fn("ReviewCommentDomainService.formatReviewPrompt")(function* (
        reviewComments: readonly ReviewCommentEntity[],
        folderPath: ProjectPathValueObject
      ) {
        const orderedReviewComments = Array.sort(reviewComments, ReviewCommentPromptOrder);
        const reviewPromptBlocks = yield* Effect.forEach(
          orderedReviewComments,
          (reviewComment) => formatReviewPromptBlock(reviewComment, folderPath),
          {concurrency: "unbounded"}
        );

        return `${REVIEW_PROMPT_HEADER}${Array.join(reviewPromptBlocks, REVIEW_PROMPT_BLOCK_SEPARATOR)}${REVIEW_PROMPT_FOOTER}`;
      });

      return {findRelativeFilePath, findReviewCommentsInFolder, formatReviewPrompt};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make());
}
