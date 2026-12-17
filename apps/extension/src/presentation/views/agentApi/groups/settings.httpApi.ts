import {HttpApiEndpoint, HttpApiGroup} from "effect/http-api";

import {AggregorSettingsDtoSchema} from "@/dtos/settings.dto.ts";
import {ReadEndpointOptions} from "@/views/agentApi/groups/readEndpoint.httpApi.ts";
import {AGENT_API_ROUTES} from "@pkg/constants/src/agentApi.constant.ts";

export const SettingsHttpApiGroup = HttpApiGroup.make("settings").add(
  HttpApiEndpoint.get("listSettings", AGENT_API_ROUTES.SETTINGS, {
    ...ReadEndpointOptions,
    success: AggregorSettingsDtoSchema
  })
);
