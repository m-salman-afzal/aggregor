import {Schema} from "effect";

import {ProjectPathValueObjectSchema} from "@/valueObjects/projectPath.valueObject.ts";

export const SkillListItemDtoSchema = Schema.Struct({
  agentIds: Schema.Array(Schema.String),
  name: Schema.String,
  relativeFilePaths: Schema.Array(Schema.String),
  skillFilePath: Schema.String,
  skillFolderPath: Schema.String,
  // The skills CLI's last install or update of a global skill, or "" when it has none.
  updatedAt: Schema.String,
  // From the skill's frontmatter, or "" when it names none.
  version: Schema.String
});

export type SkillListItemDto = typeof SkillListItemDtoSchema.Type;

export const SkillGroupDtoSchema = Schema.Struct({
  projectName: Schema.String,
  projectPath: ProjectPathValueObjectSchema,
  skills: Schema.Array(SkillListItemDtoSchema)
});

export type SkillGroupDto = typeof SkillGroupDtoSchema.Type;

export const SkillListDtoSchema = Schema.Struct({
  globalSkills: Schema.Array(SkillListItemDtoSchema),
  projectGroups: Schema.Array(SkillGroupDtoSchema)
});

export type SkillListDto = typeof SkillListDtoSchema.Type;

export const OpenSkillRequestDtoSchema = Schema.Struct({skillFilePath: Schema.NonEmptyString});

export type OpenSkillRequestDto = typeof OpenSkillRequestDtoSchema.Type;

export const AgentSkillVersionDtoSchema = Schema.Struct({appVersion: Schema.String, isOutdated: Schema.Boolean});

export type AgentSkillVersionDto = typeof AgentSkillVersionDtoSchema.Type;
