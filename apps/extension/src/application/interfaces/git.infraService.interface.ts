import {Context, Schema} from "effect";

import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";

import type {Effect} from "effect";

import type {ProjectPathValueObject} from "@/valueObjects/projectPath.valueObject.ts";

export class IGitInfraServiceErrors extends TaggedErrors({
  CommitFailedError: {gitError: Schema.String},
  DetachedHeadPushError: {},
  GitDiffError: {gitError: Schema.String},
  NothingStagedError: {},
  PushFailedError: {gitError: Schema.String},
  PushRemoteAmbiguousError: {remoteNames: Schema.Array(Schema.String)}
}) {}

export class IGitInfraService extends Context.Service<
  IGitInfraService,
  {
    readonly commit: (
      projectPath: ProjectPathValueObject,
      commitMessage: string
    ) => Effect.Effect<void, IGitInfraServiceErrors["CommitFailedError"]>;
    readonly getStagedDiff: (
      projectPath: ProjectPathValueObject
    ) => Effect.Effect<string, IGitInfraServiceErrors["GitDiffError" | "NothingStagedError"]>;
    readonly push: (
      projectPath: ProjectPathValueObject
    ) => Effect.Effect<
      void,
      IGitInfraServiceErrors["DetachedHeadPushError" | "PushFailedError" | "PushRemoteAmbiguousError"]
    >;
  }
>()("aggregor-app/application/interfaces/git.infraService.interface/IGitInfraService") {}
