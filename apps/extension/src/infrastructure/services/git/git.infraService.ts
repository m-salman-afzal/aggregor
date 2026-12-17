import {NodeServices} from "@effect/platform-node";
import {Array, Context, Effect, Layer, Result, Schema, Stream, String} from "effect";
import {ChildProcess} from "effect/process";
import {ChildProcessSpawner} from "effect/process/ChildProcessSpawner";

import {IGitInfraService, IGitInfraServiceErrors} from "@/interfaces/git.infraService.interface.ts";
import {GIT_COMMAND} from "@pkg/constants/src/git.constant.ts";
import {EXIT_CODES} from "@pkg/constants/src/process.constant.ts";
import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";

import type {ProjectPathValueObject} from "@/valueObjects/projectPath.valueObject.ts";

class GitInfraServiceErrors extends TaggedErrors({
  GitCommandFailedError: {gitError: Schema.String}
}) {}

export class GitInfraService extends Context.Service<GitInfraService>()(
  "aggregor-app/infrastructure/services/git/git.infraService/GitInfraService",
  {
    make: Effect.fn("GitInfraService.make")(function* () {
      const childProcessSpawner = yield* ChildProcessSpawner;

      const runGitCommand = Effect.fn("GitInfraService.runGitCommand")(
        function* (projectPath: ProjectPathValueObject, gitArguments: readonly string[], standardInput: string) {
          const gitProcess = yield* childProcessSpawner.spawn(
            ChildProcess.make(GIT_COMMAND.COMMAND, ["-C", projectPath, ...gitArguments], {
              env: GIT_COMMAND.ENVIRONMENT,
              extendEnv: true,
              stdin: Stream.make(standardInput).pipe(Stream.encodeText)
            })
          );
          const [standardOutput, errorOutput, exitCode] = yield* Effect.all(
            [
              gitProcess.stdout.pipe(Stream.decodeText(), Stream.mkString),
              gitProcess.stderr.pipe(Stream.decodeText(), Stream.mkString),
              gitProcess.exitCode
            ],
            {concurrency: "unbounded"}
          );
          const gitError = String.trim(errorOutput);
          yield* Effect.annotateCurrentSpan({exitCode, gitError});
          if (exitCode !== EXIT_CODES.SUCCESSFUL)
            return yield* GitInfraServiceErrors.GitCommandFailedError.make({gitError});

          return standardOutput;
        },
        Effect.scoped,
        Effect.catchTag("PlatformError", (platformError) =>
          Effect.fail(GitInfraServiceErrors.GitCommandFailedError.make({gitError: platformError.message}))
        )
      );

      const getStagedDiff = Effect.fn("GitInfraService.getStagedDiff")(
        function* (projectPath: ProjectPathValueObject) {
          const stagedDiff = yield* runGitCommand(projectPath, ["diff", "--cached"], "");
          if (String.isEmpty(stagedDiff)) return yield* IGitInfraServiceErrors.NothingStagedError.make();

          return stagedDiff;
        },
        Effect.catchTag("GitCommandFailedError", (gitCommandError) =>
          Effect.fail(IGitInfraServiceErrors.GitDiffError.make({gitError: gitCommandError.gitError}))
        )
      );

      const commit = Effect.fn("GitInfraService.commit")(
        function* (projectPath: ProjectPathValueObject, commitMessage: string) {
          yield* runGitCommand(projectPath, ["commit", "--file", "-"], commitMessage);
        },
        Effect.catchTag("GitCommandFailedError", (gitCommandError) =>
          Effect.fail(IGitInfraServiceErrors.CommitFailedError.make({gitError: gitCommandError.gitError}))
        )
      );

      const hasUpstream = Effect.fn("GitInfraService.hasUpstream")(function* (projectPath: ProjectPathValueObject) {
        const upstreamCheck = yield* Effect.result(
          runGitCommand(projectPath, ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}"], "")
        );

        return Result.isSuccess(upstreamCheck);
      });

      const listRemoteNames = Effect.fn("GitInfraService.listRemoteNames")(function* (
        projectPath: ProjectPathValueObject
      ) {
        const remoteOutput = yield* runGitCommand(projectPath, ["remote"], "");

        return Array.filter(String.split("\n")(String.trim(remoteOutput)), String.isNonEmpty);
      });

      const readBranchName = Effect.fn("GitInfraService.readBranchName")(
        function* (projectPath: ProjectPathValueObject) {
          const branchName = yield* runGitCommand(
            projectPath,
            ["symbolic-ref", "--short", "--quiet", GIT_COMMAND.HEAD_START_POINT],
            ""
          );

          return String.trim(branchName);
        },
        Effect.catchTag("GitCommandFailedError", () => Effect.fail(IGitInfraServiceErrors.DetachedHeadPushError.make()))
      );

      const findPublishRemoteName = Effect.fn("GitInfraService.findPublishRemoteName")(function* (
        remoteNames: readonly string[]
      ) {
        if (remoteNames.includes(GIT_COMMAND.PUBLISH_REMOTE_NAME)) return GIT_COMMAND.PUBLISH_REMOTE_NAME;
        const pushRemoteAmbiguousError = IGitInfraServiceErrors.PushRemoteAmbiguousError.make({remoteNames});

        return yield* Array.head(remoteNames).pipe(
          Result.fromOption(() => pushRemoteAmbiguousError),
          Result.filterOrFail(
            () => remoteNames.length === 1,
            () => pushRemoteAmbiguousError
          ),
          Effect.fromResult
        );
      });

      const publishBranch = Effect.fn("GitInfraService.publishBranch")(function* (
        projectPath: ProjectPathValueObject,
        remoteNames: readonly string[]
      ) {
        const branchName = yield* readBranchName(projectPath);
        const remoteName = yield* findPublishRemoteName(remoteNames);

        yield* runGitCommand(projectPath, ["push", "--set-upstream", remoteName, branchName], "");
      });

      const push = Effect.fn("GitInfraService.push")(
        function* (projectPath: ProjectPathValueObject) {
          const isBranchTracked = yield* hasUpstream(projectPath);
          yield* Effect.annotateCurrentSpan({hasUpstream: isBranchTracked});
          if (isBranchTracked) {
            yield* runGitCommand(projectPath, ["push"], "");

            return;
          }
          const remoteNames = yield* listRemoteNames(projectPath);
          yield* Effect.annotateCurrentSpan({remoteCount: remoteNames.length});
          if (remoteNames.length === 0) return;

          yield* publishBranch(projectPath, remoteNames);
        },
        Effect.catchTag("GitCommandFailedError", (gitCommandError) =>
          Effect.fail(IGitInfraServiceErrors.PushFailedError.make({gitError: gitCommandError.gitError}))
        )
      );

      return {commit, getStagedDiff, push};
    })
  }
) {
  public static readonly layer = Layer.effect(IGitInfraService, this.make()).pipe(Layer.provide(NodeServices.layer));
}
