import {Schema} from "effect";
import {HttpApiEndpoint, HttpApiGroup, HttpApiSchema} from "effect/http-api";

import {AGENT_API_ERRORS, AGENT_API_ROUTES, AGENT_API_STATUSES} from "@pkg/constants/src/agentApi.constant.ts";

const CommandNotFoundResponseSchema = Schema.Struct({
  error: Schema.Literal(AGENT_API_ERRORS.COMMAND_NOT_FOUND),
  message: Schema.String
}).pipe(HttpApiSchema.status(AGENT_API_STATUSES.NOT_FOUND));

const CommandFailedResponseSchema = Schema.Struct({
  error: Schema.Literal(AGENT_API_ERRORS.COMMAND_FAILED),
  message: Schema.String
}).pipe(HttpApiSchema.status(AGENT_API_STATUSES.UNPROCESSABLE_CONTENT));

const RegisteredCommandSchema = Schema.Struct({
  commandId: Schema.String,
  requestJsonSchema: Schema.optional(Schema.Unknown)
});

// HttpApi's JSON codecs would reject an undefined inside a command's result.
export const CommandHttpApiGroup = HttpApiGroup.make("commands").add(
  HttpApiEndpoint.get("listCommands", AGENT_API_ROUTES.COMMANDS, {
    disableCodecs: true,
    success: Schema.Array(RegisteredCommandSchema)
  }),
  HttpApiEndpoint.post("runCommand", AGENT_API_ROUTES.COMMAND, {
    disableCodecs: true,
    error: [CommandNotFoundResponseSchema, CommandFailedResponseSchema],
    params: {commandId: Schema.String},
    payload: Schema.Unknown,
    success: Schema.Struct({result: Schema.Unknown})
  })
);
