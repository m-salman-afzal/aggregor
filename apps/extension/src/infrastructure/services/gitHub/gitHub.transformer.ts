import {Array, Context, Effect, Layer, Order, Result, Schema, String} from "effect";

import {IGitHubInfraServiceErrors} from "@/interfaces/gitHub.infraService.interface.ts";
import {PULL_REQUEST_STATES} from "@/valueObjects/pullRequestState.valueObject.ts";
import {GITHUB_API, GITHUB_LOOKUP_PROBLEMS} from "@pkg/constants/src/gitHub.constant.ts";

import type {GitHubRemoteRepository, GitHubRepositories} from "@/infraServices/gitHub/gitHub.infraService.type.ts";
import type {BranchPullRequest, ListedPullRequest} from "@/interfaces/gitHub.infraService.interface.ts";

const GitHubPullRequestJson = Schema.Struct({
  base: Schema.Struct({ref: Schema.String}),
  created_at: Schema.String,
  draft: Schema.optional(Schema.Boolean),
  head: Schema.Struct({ref: Schema.String}),
  html_url: Schema.String,
  merged_at: Schema.NullOr(Schema.String),
  number: Schema.Int,
  stack: Schema.Struct({number: Schema.Int, position: Schema.Int, size: Schema.Int}).pipe(
    Schema.NullOr,
    Schema.optional
  ),
  state: Schema.String,
  title: Schema.String
});

type GitHubPullRequest = typeof GitHubPullRequestJson.Type;

const GitHubPullRequestListJson = Schema.Array(GitHubPullRequestJson);

// Octokit's RequestError; one without a response is a network failure, which Octokit gives status 500.
const GitHubRequestFailureJson = Schema.Struct({
  message: Schema.String,
  response: Schema.optional(Schema.Unknown),
  status: Schema.optional(Schema.Finite)
});

export class GitHubTransformer extends Context.Service<GitHubTransformer>()(
  "aggregor-app/infrastructure/services/gitHub/gitHub.transformer/GitHubTransformer",
  {
    make: Effect.fn("GitHubTransformer.make")(function* () {
      const decodePullRequestState = Effect.fn("GitHubTransformer.decodePullRequestState")(function* (
        gitHubPullRequest: GitHubPullRequest
      ) {
        if (gitHubPullRequest.merged_at !== null) return PULL_REQUEST_STATES.MERGED;
        if (gitHubPullRequest.state === GITHUB_API.CLOSED_STATE) return PULL_REQUEST_STATES.CLOSED;

        return gitHubPullRequest.draft === true ? PULL_REQUEST_STATES.DRAFT : PULL_REQUEST_STATES.OPEN;
      });

      const makeBranchPullRequest = Effect.fn("GitHubTransformer.makeBranchPullRequest")(function* (
        gitHubPullRequest: GitHubPullRequest
      ) {
        const gitHubStack = gitHubPullRequest.stack;
        const branchPullRequest: BranchPullRequest = {
          baseBranchName: gitHubPullRequest.base.ref,
          number: gitHubPullRequest.number,
          stack:
            gitHubStack === undefined || gitHubStack === null
              ? undefined
              : {number: gitHubStack.number, position: gitHubStack.position, size: gitHubStack.size},
          state: yield* decodePullRequestState(gitHubPullRequest),
          title: gitHubPullRequest.title,
          url: gitHubPullRequest.html_url
        };

        return branchPullRequest;
      });

      const decodeBranchPullRequest = Effect.fn("GitHubTransformer.decodeBranchPullRequest")(function* (
        gitHubResponseData: unknown
      ) {
        const gitHubPullRequest = yield* Schema.decodeUnknownEffect(GitHubPullRequestJson)(gitHubResponseData);

        return yield* makeBranchPullRequest(gitHubPullRequest);
      });

      // A branch can have had several pull requests: its open one, or else its newest.
      const decodeBranchPullRequestFromList = Effect.fn("GitHubTransformer.decodeBranchPullRequestFromList")(function* (
        gitHubResponseData: unknown
      ) {
        const gitHubPullRequests = yield* Schema.decodeUnknownEffect(GitHubPullRequestListJson)(gitHubResponseData);
        const newestFirstPullRequests = Array.sort(
          gitHubPullRequests,
          Order.flip(
            Order.mapInput(Order.String, (gitHubPullRequest: GitHubPullRequest) => gitHubPullRequest.created_at)
          )
        );
        const chosenPullRequest = yield* Array.findFirst(
          newestFirstPullRequests,
          (gitHubPullRequest) => gitHubPullRequest.state === GITHUB_API.OPEN_STATE
        ).pipe(
          Result.fromOption(() => undefined),
          Result.orElse(() => Result.fromOption(Array.head(newestFirstPullRequests), () => undefined)),
          Result.mapError(() => IGitHubInfraServiceErrors.PullRequestNotFoundError.make()),
          Effect.fromResult
        );

        return yield* makeBranchPullRequest(chosenPullRequest);
      });

      const decodeListedPullRequests = Effect.fn("GitHubTransformer.decodeListedPullRequests")(function* (
        gitHubResponseData: unknown
      ) {
        const gitHubPullRequests = yield* Schema.decodeUnknownEffect(GitHubPullRequestListJson)(gitHubResponseData);

        return yield* Effect.forEach(
          gitHubPullRequests,
          (gitHubPullRequest) =>
            Effect.map(decodePullRequestState(gitHubPullRequest), (state) => {
              const listedPullRequest: ListedPullRequest = {
                branchName: gitHubPullRequest.head.ref,
                number: gitHubPullRequest.number,
                state,
                title: gitHubPullRequest.title
              };

              return listedPullRequest;
            }),
          {concurrency: "unbounded"}
        );
      });

      const decodeRemoteRepository = Effect.fn("GitHubTransformer.decodeRemoteRepository")(function* (
        gitConfigLines: readonly string[],
        remoteName: string
      ) {
        const noGitHubRemoteError = IGitHubInfraServiceErrors.PullRequestLookupFailedError.make({
          reason: GITHUB_LOOKUP_PROBLEMS.NO_GITHUB_REMOTE
        });
        const remoteUrlSettingName = `remote.${remoteName}.url `;
        const remoteUrlLine = yield* Array.findFirst(gitConfigLines, String.startsWith(remoteUrlSettingName)).pipe(
          Result.fromOption(() => noGitHubRemoteError),
          Effect.fromResult
        );
        const remoteRepository: GitHubRemoteRepository = yield* String.match(GITHUB_API.REPOSITORY_REMOTE_URL)(
          String.trim(String.replace(remoteUrlSettingName, "")(remoteUrlLine))
        ).pipe(
          Result.fromOption(() => noGitHubRemoteError),
          Result.flatMap((remoteUrlMatch) => Result.fromNullishOr(remoteUrlMatch.groups, () => noGitHubRemoteError)),
          Result.flatMap((remoteUrlGroups) =>
            Result.all({
              owner: Result.fromNullishOr(remoteUrlGroups.owner, () => noGitHubRemoteError),
              repository: Result.fromNullishOr(remoteUrlGroups.repository, () => noGitHubRemoteError)
            })
          ),
          Effect.fromResult
        );

        return remoteRepository;
      });

      // The repository is upstream's when the project is a fork, whose branches are pushed to origin.
      const decodeGitHubRepositories = Effect.fn("GitHubTransformer.decodeGitHubRepositories")(function* (
        gitConfigOutput: string
      ) {
        const gitConfigLines = [...String.linesIterator(gitConfigOutput)];
        const originRepository = yield* Effect.result(
          decodeRemoteRepository(gitConfigLines, GITHUB_API.ORIGIN_REMOTE_NAME)
        );
        const upstreamRepository = yield* Effect.result(
          decodeRemoteRepository(gitConfigLines, GITHUB_API.UPSTREAM_REMOTE_NAME)
        );
        const repository = yield* upstreamRepository.pipe(
          Result.orElse(() => originRepository),
          Effect.fromResult
        );
        const gitHubRepositories: GitHubRepositories = {
          headOwner: Result.getOrElse(originRepository, () => repository).owner,
          repository
        };

        return gitHubRepositories;
      });

      const decodeRequestFailure = Effect.fn("GitHubTransformer.decodeRequestFailure")(function* (
        requestFailure: unknown
      ) {
        const gitHubFailure = yield* Schema.decodeUnknownEffect(GitHubRequestFailureJson)(requestFailure);
        if (gitHubFailure.status === GITHUB_API.UNAUTHORIZED_STATUS)
          return yield* IGitHubInfraServiceErrors.GitHubSignedOutError.make();
        const noResponseError = IGitHubInfraServiceErrors.PullRequestLookupFailedError.make({
          reason: gitHubFailure.message
        });
        const responseStatus = yield* Result.fromNullishOr(gitHubFailure.status, () => noResponseError).pipe(
          Result.filterOrFail(
            () => gitHubFailure.response !== undefined,
            () => noResponseError
          ),
          Effect.fromResult
        );
        if (responseStatus === GITHUB_API.NOT_FOUND_STATUS)
          return yield* IGitHubInfraServiceErrors.PullRequestNotFoundError.make();

        return yield* IGitHubInfraServiceErrors.PullRequestLookupFailedError.make({
          reason: GITHUB_LOOKUP_PROBLEMS.REQUEST_FAILED(responseStatus, gitHubFailure.message)
        });
      });

      // A network failure carries status 500 too, and either can be gone a moment later; a refusal stays a refusal.
      const isPassingFailure = Effect.fn("GitHubTransformer.isPassingFailure")(
        function* (requestFailure: unknown) {
          const gitHubFailure = yield* Schema.decodeUnknownEffect(GitHubRequestFailureJson)(requestFailure);

          return gitHubFailure.status !== undefined && gitHubFailure.status >= GITHUB_API.SERVER_ERROR_STATUS;
        },
        Effect.orElseSucceed(() => false)
      );

      return {
        decodeBranchPullRequest,
        decodeBranchPullRequestFromList,
        decodeGitHubRepositories,
        decodeListedPullRequests,
        decodeRequestFailure,
        isPassingFailure
      };
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make());
}
