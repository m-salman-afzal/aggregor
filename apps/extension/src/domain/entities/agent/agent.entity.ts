import {Schema} from "effect";

import {AgentIconValueObjectSchema} from "@/valueObjects/agentIcon.valueObject.ts";
import {AgentIdValueObjectSchema} from "@/valueObjects/agentId.valueObject.ts";
import {EnvironmentVariablesValueObjectSchema} from "@/valueObjects/environmentVariables.valueObject.ts";

export class AgentEntity extends Schema.Class<AgentEntity, {readonly brand: unique symbol}>("Agent")({
  args: Schema.Array(Schema.String),
  command: Schema.NonEmptyString,
  environmentVariables: EnvironmentVariablesValueObjectSchema,
  globalSkillFolders: Schema.Array(Schema.String),
  icon: AgentIconValueObjectSchema,
  id: AgentIdValueObjectSchema,
  name: Schema.NonEmptyString,
  projectSkillFolders: Schema.Array(Schema.String),
  resumeArgs: Schema.Array(Schema.String)
}) {}
