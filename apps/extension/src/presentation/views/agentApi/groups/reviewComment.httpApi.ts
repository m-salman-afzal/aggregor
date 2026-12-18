import {Schema} from "effect";
import {HttpApiEndpoint, HttpApiGroup} from "effect/http-api";

import {ReviewCommentDtoSchema} from "@/dtos/reviewComment.dto.ts";
import {ReadEndpointOptions} from "@/views/agentApi/groups/readEndpoint.httpApi.ts";
import {AGENT_API_ROUTES} from "@pkg/constants/src/agentApi.constant.ts";

export const ReviewCommentHttpApiGroup = HttpApiGroup.make("reviewComments").add(
  HttpApiEndpoint.get("listReviewComments", AGENT_API_ROUTES.REVIEW_COMMENTS, {
    ...ReadEndpointOptions,
    success: Schema.Array(ReviewCommentDtoSchema)
  })
);
