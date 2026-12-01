import {Schema} from "effect";

import {EntityIdValueObjectSchema} from "@/valueObjects/entityId.valueObject.ts";
import {PullRequestStateValueObjectSchema} from "@/valueObjects/pullRequestState.valueObject.ts";
import {PULL_REQUEST_LIST_PROBLEMS} from "@pkg/constants/src/gitHubCli.constant.ts";

export const OpenSessionPullRequestRequestDtoSchema = Schema.Struct({
  branchName: Schema.optional(Schema.NonEmptyString),
  sessionId: EntityIdValueObjectSchema
});

export type OpenSessionPullRequestRequestDto = typeof OpenSessionPullRequestRequestDtoSchema.Type;

export const LinkSessionPullRequestRequestDtoSchema = Schema.Struct({
  pullRequestNumber: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
  sessionId: EntityIdValueObjectSchema
});

export type LinkSessionPullRequestRequestDto = typeof LinkSessionPullRequestRequestDtoSchema.Type;

export const UnlinkSessionPullRequestRequestDtoSchema = Schema.Struct({sessionId: EntityIdValueObjectSchema});

export type UnlinkSessionPullRequestRequestDto = typeof UnlinkSessionPullRequestRequestDtoSchema.Type;

export const ListSessionPullRequestsRequestDtoSchema = Schema.Struct({sessionId: EntityIdValueObjectSchema});

export type ListSessionPullRequestsRequestDto = typeof ListSessionPullRequestsRequestDtoSchema.Type;

export const ListedPullRequestDtoSchema = Schema.Struct({
  branchName: Schema.String,
  number: Schema.Int,
  state: PullRequestStateValueObjectSchema,
  title: Schema.String
});

export type ListedPullRequestDto = typeof ListedPullRequestDtoSchema.Type;

export const SessionPullRequestsDtoSchema = Schema.Struct({
  listProblem: Schema.optional(
    Schema.Literals([PULL_REQUEST_LIST_PROBLEMS.FAILED, PULL_REQUEST_LIST_PROBLEMS.SIGNED_OUT])
  ),
  pullRequests: Schema.Array(ListedPullRequestDtoSchema),
  sessionId: EntityIdValueObjectSchema
});

export type SessionPullRequestsDto = typeof SessionPullRequestsDtoSchema.Type;
