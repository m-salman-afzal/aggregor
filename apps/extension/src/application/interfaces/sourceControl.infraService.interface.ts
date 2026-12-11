import {Context} from "effect";

import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";

import type {Effect} from "effect";

import type {ProjectPathValueObject} from "@/valueObjects/projectPath.valueObject.ts";

export class ISourceControlInfraServiceErrors extends TaggedErrors({
  GitExtensionDisabledError: {},
  GitExtensionUnavailableError: {},
  GitRepositoryUnavailableError: {}
}) {}

export class ISourceControlInfraService extends Context.Service<
  ISourceControlInfraService,
  {
    // Best effort: a folder that is no git repository is skipped, and git being off only logs a warning.
    readonly openInSourceControl: (projectPath: ProjectPathValueObject) => Effect.Effect<void>;
    readonly setCommitMessageInput: (
      projectPath: ProjectPathValueObject,
      commitMessage: string
    ) => Effect.Effect<
      void,
      ISourceControlInfraServiceErrors[
        | "GitExtensionDisabledError"
        | "GitExtensionUnavailableError"
        | "GitRepositoryUnavailableError"]
    >;
  }
>()("aggregor-app/application/interfaces/sourceControl.infraService.interface/ISourceControlInfraService") {}
