import {Context, Effect, Layer, Result, Schema} from "effect";

import {
  ISourceControlInfraService,
  ISourceControlInfraServiceErrors
} from "@/interfaces/sourceControl.infraService.interface.ts";
import {GIT_EXTENSION} from "@pkg/constants/src/git.constant.ts";
import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";
import {VsCodeApi} from "@pkg/vscode/src/vscode.api.ts";

import type {ProjectPathValueObject} from "@/valueObjects/projectPath.valueObject.ts";
import type {API, GitExtension} from "@pkg/typings/src/git.js";

class SourceControlInfraServiceErrors extends TaggedErrors({
  GitRepositoryOpenFailedError: {cause: Schema.Unknown}
}) {}

export class SourceControlInfraService extends Context.Service<SourceControlInfraService>()(
  "aggregor-app/infrastructure/services/vscode/sourceControl.infraService/SourceControlInfraService",
  {
    make: Effect.fn("SourceControlInfraService.make")(function* () {
      const vsCodeApi = yield* VsCodeApi;

      const getGitApi = Effect.fn("SourceControlInfraService.getGitApi")(function* () {
        const gitExtension = yield* Effect.fromResult(
          Result.fromNullishOr(vsCodeApi.extensions.getExtension<GitExtension>(GIT_EXTENSION.ID), () =>
            ISourceControlInfraServiceErrors.GitExtensionUnavailableError.make()
          )
        );
        // An open Sessions view can activate us before git, which has no exports until it is active; activate() returns them.
        const gitExports = yield* Effect.tryPromise({
          catch: () => ISourceControlInfraServiceErrors.GitExtensionUnavailableError.make(),
          try: () => gitExtension.activate()
        });

        // getAPI throws when git is turned off in the settings.
        return yield* Effect.try({
          catch: () => ISourceControlInfraServiceErrors.GitExtensionDisabledError.make(),
          try: () => gitExports.getAPI(GIT_EXTENSION.API_VERSION)
        });
      });

      const getGitRepository = Effect.fn("SourceControlInfraService.getGitRepository")(function* (
        projectPath: ProjectPathValueObject
      ) {
        const gitApi = yield* getGitApi();

        return yield* Effect.fromResult(
          Result.fromNullishOr(gitApi.getRepository(vsCodeApi.Uri.file(projectPath)), () =>
            ISourceControlInfraServiceErrors.GitRepositoryUnavailableError.make()
          )
        );
      });

      const setCommitMessageInput = Effect.fn("SourceControlInfraService.setCommitMessageInput")(function* (
        projectPath: ProjectPathValueObject,
        commitMessage: string
      ) {
        const repository = yield* getGitRepository(projectPath);

        yield* Effect.sync(() => {
          repository.inputBox.value = commitMessage;
        });
      });

      const openAndLoadRepository = Effect.fn("SourceControlInfraService.openAndLoadRepository")(
        function* (gitApi: API, projectPath: ProjectPathValueObject) {
          const openedRepository = yield* Effect.tryPromise({
            catch: (cause) => SourceControlInfraServiceErrors.GitRepositoryOpenFailedError.make({cause}),
            try: () => gitApi.openRepository(vsCodeApi.Uri.file(projectPath))
          });
          const repository = yield* Result.fromNullishOr(openedRepository, () =>
            ISourceControlInfraServiceErrors.GitRepositoryUnavailableError.make()
          ).pipe(Effect.fromResult);

          yield* Effect.tryPromise({
            catch: (cause) => SourceControlInfraServiceErrors.GitRepositoryOpenFailedError.make({cause}),
            try: () => repository.status()
          });
        },
        Effect.catchTag("GitRepositoryUnavailableError", () => Effect.void)
      );

      // Waits for the repository's first status, so Source Control can show its changes at once.
      const openInSourceControl = Effect.fn("SourceControlInfraService.openInSourceControl")(
        function* (projectPath: ProjectPathValueObject) {
          const gitApi = yield* getGitApi();
          if (gitApi.getRepository(vsCodeApi.Uri.file(projectPath)) !== null) return;

          yield* openAndLoadRepository(gitApi, projectPath);
        },
        Effect.ignore({log: "Warn", message: "Could not open the project in Source Control"})
      );

      return {openInSourceControl, setCommitMessageInput};
    })
  }
) {
  public static readonly layer = Layer.effect(ISourceControlInfraService, this.make());
}
