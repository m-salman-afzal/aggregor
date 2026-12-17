import {HttpApiEndpoint, HttpApiGroup} from "effect/http-api";

import {SkillListDtoSchema} from "@/dtos/skill.dto.ts";
import {ReadEndpointOptions} from "@/views/agentApi/groups/readEndpoint.httpApi.ts";
import {AGENT_API_ROUTES} from "@pkg/constants/src/agentApi.constant.ts";

export const SkillHttpApiGroup = HttpApiGroup.make("skills").add(
  HttpApiEndpoint.get("listSkills", AGENT_API_ROUTES.SKILLS, {
    ...ReadEndpointOptions,
    success: SkillListDtoSchema
  })
);
