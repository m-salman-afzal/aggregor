import {Schema} from "effect";

import {AgentStatusValueObjectSchema} from "@/valueObjects/agentStatus.valueObject.ts";
import {EntityIdValueObjectSchema} from "@/valueObjects/entityId.valueObject.ts";
import {StatusKindValueObjectSchema} from "@/valueObjects/statusKind.valueObject.ts";

export const SessionAlertDtoSchema = Schema.Struct({
  displayName: Schema.String,
  projectName: Schema.String,
  sessionId: EntityIdValueObjectSchema,
  status: AgentStatusValueObjectSchema,
  statusKind: Schema.optional(StatusKindValueObjectSchema),
  statusMessage: Schema.optional(Schema.String)
});

export type SessionAlertDto = typeof SessionAlertDtoSchema.Type;
