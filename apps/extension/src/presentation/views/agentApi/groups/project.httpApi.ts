import {Schema} from "effect";
import {HttpApiEndpoint, HttpApiGroup} from "effect/http-api";

import {ProjectListItemDtoSchema} from "@/dtos/project.dto.ts";
import {ProjectSessionsDtoSchema} from "@/dtos/session.dto.ts";
import {ImportableSessionsDtoSchema} from "@/dtos/sessionImport.dto.ts";
import {ProjectBranchesDtoSchema, ProjectLeftoversDtoSchema} from "@/dtos/worktree.dto.ts";
import {ReadEndpointOptions} from "@/views/agentApi/groups/readEndpoint.httpApi.ts";
import {AGENT_API_ROUTES} from "@pkg/constants/src/agentApi.constant.ts";

export const ProjectHttpApiGroup = HttpApiGroup.make("projects").add(
  HttpApiEndpoint.get("listProjects", AGENT_API_ROUTES.PROJECTS, {
    ...ReadEndpointOptions,
    success: Schema.Array(ProjectListItemDtoSchema)
  }),
  HttpApiEndpoint.get("listProjectSessions", AGENT_API_ROUTES.PROJECT_SESSIONS, {
    ...ReadEndpointOptions,
    query: {projectPath: Schema.String, shownPageCount: Schema.FiniteFromString},
    success: ProjectSessionsDtoSchema
  }),
  HttpApiEndpoint.get("listImportableSessions", AGENT_API_ROUTES.PROJECT_IMPORTABLE_SESSIONS, {
    ...ReadEndpointOptions,
    query: {projectPath: Schema.String},
    success: ImportableSessionsDtoSchema
  }),
  HttpApiEndpoint.get("listProjectBranches", AGENT_API_ROUTES.PROJECT_BRANCHES, {
    ...ReadEndpointOptions,
    query: {projectPath: Schema.String},
    success: ProjectBranchesDtoSchema
  }),
  HttpApiEndpoint.get("listProjectLeftovers", AGENT_API_ROUTES.PROJECT_LEFTOVERS, {
    ...ReadEndpointOptions,
    query: {projectPath: Schema.String},
    success: ProjectLeftoversDtoSchema
  })
);
