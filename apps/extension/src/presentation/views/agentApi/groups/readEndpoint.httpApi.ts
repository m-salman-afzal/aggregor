import {Schema} from "effect";
import {HttpApiSchema} from "effect/http-api";

import {AGENT_API_ERRORS, AGENT_API_STATUSES} from "@pkg/constants/src/agentApi.constant.ts";

// HttpApi's JSON codecs would write a missing field as null.
export const ReadEndpointOptions = {
  disableCodecs: true,
  error: Schema.Struct({
    error: Schema.Literal(AGENT_API_ERRORS.READ_FAILED),
    message: Schema.String
  }).pipe(HttpApiSchema.status(AGENT_API_STATUSES.UNPROCESSABLE_CONTENT))
} as const;
