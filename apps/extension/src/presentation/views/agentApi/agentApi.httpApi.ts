import {Schema} from "effect";
import {HttpApi, HttpApiMiddleware, HttpApiSchema, OpenApi} from "effect/http-api";

import {AgentHttpApiGroup} from "@/views/agentApi/groups/agent.httpApi.ts";
import {CommandHttpApiGroup} from "@/views/agentApi/groups/command.httpApi.ts";
import {ProjectHttpApiGroup} from "@/views/agentApi/groups/project.httpApi.ts";
import {ReviewCommentHttpApiGroup} from "@/views/agentApi/groups/reviewComment.httpApi.ts";
import {SessionHttpApiGroup} from "@/views/agentApi/groups/session.httpApi.ts";
import {SettingsHttpApiGroup} from "@/views/agentApi/groups/settings.httpApi.ts";
import {SkillHttpApiGroup} from "@/views/agentApi/groups/skill.httpApi.ts";
import {AGENT_API_ERRORS, AGENT_API_STATUSES} from "@pkg/constants/src/agentApi.constant.ts";

const InvalidArgumentsResponseSchema = Schema.Struct({
  error: Schema.Literal(AGENT_API_ERRORS.INVALID_ARGUMENTS),
  message: Schema.String
}).pipe(HttpApiSchema.status(AGENT_API_STATUSES.BAD_REQUEST));

export class InvalidArgumentsMiddleware extends HttpApiMiddleware.Service<InvalidArgumentsMiddleware>()(
  "aggregor-app/presentation/views/agentApi/agentApi.httpApi/InvalidArgumentsMiddleware",
  {error: InvalidArgumentsResponseSchema}
) {}

export const AgentHttpApi = HttpApi.make("agentApi")
  .add(
    AgentHttpApiGroup,
    CommandHttpApiGroup,
    ProjectHttpApiGroup,
    ReviewCommentHttpApiGroup,
    SessionHttpApiGroup,
    SettingsHttpApiGroup,
    SkillHttpApiGroup
  )
  .middleware(InvalidArgumentsMiddleware)
  .annotate(OpenApi.Title, "Aggregor agent API");
