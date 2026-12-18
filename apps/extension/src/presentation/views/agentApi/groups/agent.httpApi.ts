import {Schema} from "effect";
import {HttpApiEndpoint, HttpApiGroup} from "effect/http-api";

import {AgentListItemDtoSchema} from "@/dtos/agent.dto.ts";
import {ReadEndpointOptions} from "@/views/agentApi/groups/readEndpoint.httpApi.ts";
import {AGENT_API_ROUTES} from "@pkg/constants/src/agentApi.constant.ts";

export const AgentHttpApiGroup = HttpApiGroup.make("agents").add(
  HttpApiEndpoint.get("listAgents", AGENT_API_ROUTES.AGENTS, {
    ...ReadEndpointOptions,
    success: Schema.Array(AgentListItemDtoSchema)
  })
);
