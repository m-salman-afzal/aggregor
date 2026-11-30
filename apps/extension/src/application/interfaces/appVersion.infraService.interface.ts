import {Context, Schema} from "effect";

import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";

import type {Effect} from "effect";

export class IAppVersionInfraServiceErrors extends TaggedErrors({
  PublishedVersionsNotReadError: {cause: Schema.Unknown}
}) {}

export class IAppVersionInfraService extends Context.Service<
  IAppVersionInfraService,
  {
    readonly listPublishedVersions: Effect.Effect<
      readonly string[],
      IAppVersionInfraServiceErrors["PublishedVersionsNotReadError"]
    >;
    readonly openAppExtensionPage: Effect.Effect<void>;
    readonly readInstalledVersion: Effect.Effect<string>;
  }
>()("aggregor-app/application/interfaces/appVersion.infraService.interface/IAppVersionInfraService") {}
