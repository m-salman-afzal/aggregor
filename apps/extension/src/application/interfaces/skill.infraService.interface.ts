import {Context, Schema} from "effect";

import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";

import type {Effect} from "effect";

import type {AgentEntity} from "@/entities/agent/agent.entity.ts";
import type {ProjectPathValueObject} from "@/valueObjects/projectPath.valueObject.ts";

export interface SkillFolder {
  readonly agentIds: readonly string[];
  readonly name: string;
  readonly realFolderPath: string;
  readonly relativeFilePaths: readonly string[];
  readonly skillFilePath: string;
  readonly version: string;
}

export class ISkillInfraServiceErrors extends TaggedErrors({
  SkillFileNotOpenedError: {cause: Schema.Unknown, skillFilePath: Schema.String},
  SkillNotInstalledError: {skillName: Schema.String}
}) {}

export class ISkillInfraService extends Context.Service<
  ISkillInfraService,
  {
    // A missing folder holds no skills, and a skill that can't be read is left out.
    readonly listGlobalSkillFolders: (agents: readonly AgentEntity[]) => Effect.Effect<readonly SkillFolder[]>;
    readonly listProjectSkillFolders: (
      projectPath: ProjectPathValueObject,
      agents: readonly AgentEntity[]
    ) => Effect.Effect<readonly SkillFolder[]>;
    readonly openSkillFile: (
      skillFilePath: string
    ) => Effect.Effect<void, ISkillInfraServiceErrors["SkillFileNotOpenedError"]>;
    // When the skills CLI last installed or updated each global skill, by name; none when its lock can't be read.
    readonly readGlobalSkillUpdateDates: Effect.Effect<Readonly<Record<string, string>>>;
    // The version in the skill's frontmatter, or "" when it has none.
    readonly readInstalledSkillVersion: (
      skillName: string,
      agents: readonly AgentEntity[]
    ) => Effect.Effect<string, ISkillInfraServiceErrors["SkillNotInstalledError"]>;
  }
>()("aggregor-app/application/interfaces/skill.infraService.interface/ISkillInfraService") {}
