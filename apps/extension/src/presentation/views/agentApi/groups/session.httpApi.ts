import {Schema} from "effect";
import {HttpApiEndpoint, HttpApiGroup} from "effect/http-api";

import {SessionPullRequestsDtoSchema} from "@/dtos/pullRequest.dto.ts";
import {ProjectSessionsDtoSchema} from "@/dtos/session.dto.ts";
import {SessionProcessesDtoSchema} from "@/dtos/sessionProcess.dto.ts";
import {ReadEndpointOptions} from "@/views/agentApi/groups/readEndpoint.httpApi.ts";
import {AGENT_API_ROUTES} from "@pkg/constants/src/agentApi.constant.ts";

export const SessionHttpApiGroup = HttpApiGroup.make("sessions").add(
  HttpApiEndpoint.get("listArchive", AGENT_API_ROUTES.ARCHIVE, {
    ...ReadEndpointOptions,
    success: Schema.Array(ProjectSessionsDtoSchema)
  }),
  HttpApiEndpoint.get("listSessionProcesses", AGENT_API_ROUTES.SESSION_PROCESSES, {
    ...ReadEndpointOptions,
    query: {sessionId: Schema.String},
    success: SessionProcessesDtoSchema
  }),
  HttpApiEndpoint.get("listSessionPullRequests", AGENT_API_ROUTES.SESSION_PULL_REQUESTS, {
    ...ReadEndpointOptions,
    query: {sessionId: Schema.String},
    success: SessionPullRequestsDtoSchema
  })
);
