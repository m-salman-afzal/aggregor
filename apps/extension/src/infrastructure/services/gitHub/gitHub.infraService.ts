import {NodeServices} from "@effect/platform-node";
import {Octokit} from "@octokit/core";
import {
  Array,
  Clock,
  Context,
  Effect,
  Layer,
  Match,
  PubSub,
  Queue,
  Ref,
  Result,
  Schedule,
  Schema,
  ScopedCache,
  Stream,
  String
} from "effect";
import {ChildProcess} from "effect/process";
import {ChildProcessSpawner} from "effect/process/ChildProcessSpawner";
import {ProxyAgent, Socks5ProxyAgent, fetch as undiciFetch} from "undici";

import {GitHubTransformer} from "@/infraServices/gitHub/gitHub.transformer.ts";
import {IGitHubInfraService, IGitHubInfraServiceErrors} from "@/interfaces/gitHub.infraService.interface.ts";
import {GIT_COMMAND} from "@pkg/constants/src/git.constant.ts";
import {
  GITHUB_API,
  GITHUB_LOOKUP_PROBLEMS,
  GITHUB_PULL_REQUESTS_EXTENSION,
  PULL_REQUEST_OPEN_PLACES,
  PULL_REQUEST_REFERENCE_TAGS
} from "@pkg/constants/src/gitHub.constant.ts";
import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";
import {StreamListenerUtils} from "@pkg/streams/src/streamListener.utils.ts";
import {VsCodeApi} from "@pkg/vscode/src/vscode.api.ts";
import {VscodeUtils} from "@pkg/vscode/src/vscode.utils.ts";

import type {GitHubRepositories} from "@/infraServices/gitHub/gitHub.infraService.type.ts";
import type {
  BranchPullRequest,
  PullRequestLookup,
  PullRequestOpenPlace,
  PullRequestReference
} from "@/interfaces/gitHub.infraService.interface.ts";
import type {ProjectPathValueObject} from "@/valueObjects/projectPath.valueObject.ts";

interface CachedPullRequest {
  readonly pullRequestLookup: PullRequestLookup;
  readonly pullRequestResult: Result.Result<
    BranchPullRequest,
    IGitHubInfraServiceErrors["PullRequestLookupFailedError" | "PullRequestNotFoundError"]
  >;
}

interface GitHubRequestOptions {
  readonly headers: Readonly<Record<string, string>>;
  readonly request: {readonly signal: AbortSignal};
}

type SendGitHubRequest = (
  gitHubClient: Octokit,
  gitHubRequestOptions: GitHubRequestOptions
) => Promise<{readonly data: unknown}>;

export class GitHubInfraServiceErrors extends TaggedErrors({
  GitHubRequestRejectedError: {requestFailure: Schema.Unknown}
}) {}

export class GitHubInfraService extends Context.Service<GitHubInfraService>()(
  "aggregor-app/infrastructure/services/gitHub/gitHub.infraService/GitHubInfraService",
  {
    make: Effect.fn("GitHubInfraService.make")(function* () {
      const streamListenerUtils = yield* StreamListenerUtils;
      const childProcessSpawner = yield* ChildProcessSpawner;
      const vsCodeApi = yield* VsCodeApi;
      const vscodeUtils = yield* VscodeUtils;
      const gitHubTransformer = yield* GitHubTransformer;
      const cachedPullRequests = yield* Ref.make<ReadonlyMap<string, CachedPullRequest>>(new Map());
      const gitHubSignedOutProblems = yield* PubSub.unbounded<IGitHubInfraServiceErrors["GitHubSignedOutError"]>();
      const isSignedOutReported = yield* Ref.make(false);
      const lastRefreshedAt = yield* Ref.make(0);
      const pendingLookupKeys = yield* Ref.make<ReadonlySet<string>>(new Set());
      const pullRequestChanges = yield* PubSub.unbounded<ProjectPathValueObject>();
      const pullRequestLookups = yield* Queue.unbounded<PullRequestLookup>();

      const describePullRequestReference = Effect.fn("GitHubInfraService.describePullRequestReference")(function* (
        pullRequestReference: PullRequestReference
      ) {
        return Match.valueTags(pullRequestReference, {
          [PULL_REQUEST_REFERENCE_TAGS.BRANCH_NAME]: (branchReference) => branchReference.branchName,
          [PULL_REQUEST_REFERENCE_TAGS.PULL_REQUEST_NUMBER]: (numberReference) =>
            `#${numberReference.pullRequestNumber}`
        });
      });

      const makePullRequestLookupKey = Effect.fn("GitHubInfraService.makePullRequestLookupKey")(function* (
        pullRequestLookup: PullRequestLookup
      ) {
        const pullRequestReferenceText = yield* describePullRequestReference(pullRequestLookup.pullRequestReference);

        return `${pullRequestLookup.folderPath}\n${pullRequestReferenceText}`;
      });

      const runGitCommand = Effect.fn("GitHubInfraService.runGitCommand")(function* (
        folderPath: ProjectPathValueObject,
        gitArguments: readonly string[]
      ) {
        const gitProcess = yield* childProcessSpawner.spawn(
          ChildProcess.make(GIT_COMMAND.COMMAND, ["-C", folderPath, ...gitArguments])
        );

        return yield* gitProcess.stdout.pipe(Stream.decodeText(), Stream.mkString);
      }, Effect.scoped);

      const readGitHubRepositories = Effect.fn("GitHubInfraService.readGitHubRepositories")(
        function* (folderPath: ProjectPathValueObject) {
          const remoteUrlSettings = yield* runGitCommand(folderPath, [
            "config",
            "--get-regexp",
            GITHUB_API.REMOTE_URL_SETTINGS
          ]);

          return yield* gitHubTransformer.decodeGitHubRepositories(remoteUrlSettings);
        },
        Effect.catchTag("PlatformError", (platformError) =>
          Effect.fail(IGitHubInfraServiceErrors.PullRequestLookupFailedError.make({reason: platformError.message}))
        )
      );

      // git's proxy for the repository's URL, as git push would use it; a URL-scoped http.<url>.proxy included.
      const readGitProxyUrl = Effect.fn("GitHubInfraService.readGitProxyUrl")(
        function* (folderPath: ProjectPathValueObject, gitHubRepositories: GitHubRepositories) {
          const gitProxyOutput = yield* runGitCommand(folderPath, [
            "config",
            "--get-urlmatch",
            GITHUB_API.GIT_PROXY_SETTING,
            GITHUB_API.REPOSITORY_URL(gitHubRepositories.repository.owner, gitHubRepositories.repository.repository)
          ]);
          const gitProxyUrl = String.trim(gitProxyOutput);
          yield* Effect.annotateCurrentSpan({hasGitProxy: gitProxyUrl !== ""});

          return gitProxyUrl;
        },
        Effect.catchTag("PlatformError", () => Effect.succeed(""))
      );

      const makeProxyDispatcher = Effect.fn("GitHubInfraService.makeProxyDispatcher")(function* (gitProxyUrl: string) {
        const unsupportedProxyError = IGitHubInfraServiceErrors.PullRequestLookupFailedError.make({
          reason: GITHUB_LOOKUP_PROBLEMS.UNSUPPORTED_PROXY(gitProxyUrl)
        });
        const proxyAddress = yield* Effect.try({
          catch: () => unsupportedProxyError,
          try: () =>
            new URL(
              String.includes("://")(gitProxyUrl) ? gitProxyUrl : `${GITHUB_API.UNNAMED_PROXY_PROTOCOL}${gitProxyUrl}`
            )
        });
        yield* Effect.annotateCurrentSpan({proxyProtocol: proxyAddress.protocol});
        if (Array.contains(GITHUB_API.HTTP_PROXY_PROTOCOLS, proxyAddress.protocol))
          return yield* Effect.try({catch: () => unsupportedProxyError, try: () => new ProxyAgent(proxyAddress.href)});
        if (!Array.contains(GITHUB_API.SOCKS_PROXY_PROTOCOLS, proxyAddress.protocol))
          return yield* unsupportedProxyError;
        // undici takes only socks5: and socks:, and sends the hostname to the proxy, so names still resolve remotely.
        proxyAddress.protocol = GITHUB_API.SOCKS_PROXY_PROTOCOL;

        return yield* Effect.try({catch: () => unsupportedProxyError, try: () => new Socks5ProxyAgent(proxyAddress)});
      });

      // destroy, not close, which would hold the window's closing until each open request ends.
      const proxyDispatchers = yield* ScopedCache.make({
        capacity: GITHUB_API.PROXY_DISPATCHER_CACHE_CAPACITY,
        lookup: (gitProxyUrl: string) =>
          Effect.acquireRelease(makeProxyDispatcher(gitProxyUrl), (proxyDispatcher) =>
            Effect.promise(() => proxyDispatcher.destroy())
          )
      });

      // Without a git proxy, the extension host's fetch, which VS Code's own proxy settings apply to.
      const findFolderFetch = Effect.fn("GitHubInfraService.findFolderFetch")(function* (
        folderPath: ProjectPathValueObject,
        gitHubRepositories: GitHubRepositories
      ) {
        const gitProxyUrl = yield* readGitProxyUrl(folderPath, gitHubRepositories);
        if (gitProxyUrl === "") return globalThis.fetch;
        const proxyDispatcher = yield* ScopedCache.get(proxyDispatchers, gitProxyUrl);

        return (requestUrl: string, requestInit: Parameters<typeof undiciFetch>[1]) =>
          undiciFetch(requestUrl, {...requestInit, dispatcher: proxyDispatcher});
      });

      const readGitHubAccessToken = Effect.fn("GitHubInfraService.readGitHubAccessToken")(function* () {
        const foundGitHubSession = yield* Effect.tryPromise({
          catch: () => IGitHubInfraServiceErrors.GitHubSignedOutError.make(),
          try: () =>
            vsCodeApi.authentication.getSession(
              GITHUB_API.AUTHENTICATION_PROVIDER_ID,
              GITHUB_API.AUTHENTICATION_SCOPES,
              {silent: true}
            )
        });
        yield* Effect.annotateCurrentSpan({isSignedIn: foundGitHubSession !== undefined});
        const gitHubSession = yield* Result.fromNullishOr(foundGitHubSession, () =>
          IGitHubInfraServiceErrors.GitHubSignedOutError.make()
        ).pipe(Effect.fromResult);

        return gitHubSession.accessToken;
      });

      const sendRequest = Effect.fn("GitHubInfraService.sendRequest")(function* (
        gitHubClient: Octokit,
        sendGitHubRequest: SendGitHubRequest
      ) {
        return yield* Effect.tryPromise({
          catch: (requestFailure) => GitHubInfraServiceErrors.GitHubRequestRejectedError.make({requestFailure}),
          try: (abortSignal) =>
            sendGitHubRequest(gitHubClient, {
              headers: {[GITHUB_API.API_VERSION_HEADER]: GITHUB_API.API_VERSION},
              request: {signal: abortSignal}
            })
        });
      });

      const requestGitHubApi = Effect.fn("GitHubInfraService.requestGitHubApi")(
        function* (
          folderPath: ProjectPathValueObject,
          gitHubRepositories: GitHubRepositories,
          sendGitHubRequest: SendGitHubRequest
        ) {
          const accessToken = yield* readGitHubAccessToken();
          const folderFetch = yield* findFolderFetch(folderPath, gitHubRepositories);
          const gitHubClient = new Octokit({
            auth: accessToken,
            baseUrl: GITHUB_API.BASE_URL,
            request: {fetch: folderFetch}
          });
          const gitHubResponse = yield* Effect.retry(sendRequest(gitHubClient, sendGitHubRequest), {
            schedule: Schedule.jittered(Schedule.exponential(GITHUB_API.FIRST_RETRY_DELAY)),
            times: GITHUB_API.RETRY_COUNT,
            while: (requestRejectedError) => gitHubTransformer.isPassingFailure(requestRejectedError.requestFailure)
          });

          return gitHubResponse.data;
        },
        Effect.catchTag("GitHubRequestRejectedError", (requestRejectedError) =>
          gitHubTransformer.decodeRequestFailure(requestRejectedError.requestFailure)
        )
      );

      const reportSignedOut = Effect.fn("GitHubInfraService.reportSignedOut")(function* (
        gitHubSignedOutError: IGitHubInfraServiceErrors["GitHubSignedOutError"]
      ) {
        const wasReported = yield* Ref.getAndSet(isSignedOutReported, true);
        if (wasReported) return;
        yield* PubSub.publish(gitHubSignedOutProblems, gitHubSignedOutError);
      });

      const failSignedOutLookup = Effect.fn("GitHubInfraService.failSignedOutLookup")(function* (
        gitHubSignedOutError: IGitHubInfraServiceErrors["GitHubSignedOutError"]
      ) {
        yield* reportSignedOut(gitHubSignedOutError);

        return yield* IGitHubInfraServiceErrors.PullRequestLookupFailedError.make({
          reason: GITHUB_LOOKUP_PROBLEMS.SIGNED_OUT
        });
      });

      // A 404 here is the repository's, never a pull request's.
      const requestRepositoryPullRequests = Effect.fn("GitHubInfraService.requestRepositoryPullRequests")(
        function* (
          folderPath: ProjectPathValueObject,
          gitHubRepositories: GitHubRepositories,
          headBranchName: string | undefined
        ) {
          return yield* requestGitHubApi(folderPath, gitHubRepositories, (gitHubClient, gitHubRequestOptions) =>
            gitHubClient.request(GITHUB_API.LIST_PULL_REQUESTS_ROUTE, {
              ...gitHubRequestOptions,
              ...(headBranchName === undefined ? {} : {head: `${gitHubRepositories.headOwner}:${headBranchName}`}),
              owner: gitHubRepositories.repository.owner,
              per_page: GITHUB_API.LISTED_PULL_REQUEST_LIMIT,
              repo: gitHubRepositories.repository.repository,
              state: GITHUB_API.ALL_STATES
            })
          );
        },
        Effect.catchTag("PullRequestNotFoundError", () =>
          Effect.fail(
            IGitHubInfraServiceErrors.PullRequestLookupFailedError.make({
              reason: GITHUB_LOOKUP_PROBLEMS.REPOSITORY_NOT_FOUND
            })
          )
        )
      );

      const lookUpBranchPullRequest = Effect.fn("GitHubInfraService.lookUpBranchPullRequest")(function* (
        folderPath: ProjectPathValueObject,
        gitHubRepositories: GitHubRepositories,
        branchName: string
      ) {
        const gitHubResponseData = yield* requestRepositoryPullRequests(folderPath, gitHubRepositories, branchName);

        return yield* gitHubTransformer.decodeBranchPullRequestFromList(gitHubResponseData);
      });

      const lookUpNumberedPullRequest = Effect.fn("GitHubInfraService.lookUpNumberedPullRequest")(function* (
        folderPath: ProjectPathValueObject,
        gitHubRepositories: GitHubRepositories,
        pullRequestNumber: number
      ) {
        const gitHubResponseData = yield* requestGitHubApi(
          folderPath,
          gitHubRepositories,
          (gitHubClient, gitHubRequestOptions) =>
            gitHubClient.request(GITHUB_API.PULL_REQUEST_ROUTE, {
              ...gitHubRequestOptions,
              owner: gitHubRepositories.repository.owner,
              pull_number: pullRequestNumber,
              repo: gitHubRepositories.repository.repository
            })
        );

        return yield* gitHubTransformer.decodeBranchPullRequest(gitHubResponseData);
      });

      const lookUpPullRequest = Effect.fn("GitHubInfraService.lookUpPullRequest")(
        function* (pullRequestLookup: PullRequestLookup) {
          const pullRequestReference = pullRequestLookup.pullRequestReference;
          yield* Effect.annotateCurrentSpan({
            folderPath: pullRequestLookup.folderPath,
            pullRequestReference: yield* describePullRequestReference(pullRequestReference)
          });
          const gitHubRepositories = yield* readGitHubRepositories(pullRequestLookup.folderPath);

          return yield* Match.valueTags(pullRequestReference, {
            [PULL_REQUEST_REFERENCE_TAGS.BRANCH_NAME]: (branchReference) =>
              lookUpBranchPullRequest(pullRequestLookup.folderPath, gitHubRepositories, branchReference.branchName),
            [PULL_REQUEST_REFERENCE_TAGS.PULL_REQUEST_NUMBER]: (numberReference) =>
              lookUpNumberedPullRequest(
                pullRequestLookup.folderPath,
                gitHubRepositories,
                numberReference.pullRequestNumber
              )
          });
        },
        Effect.timeout(GITHUB_API.LOOKUP_TIMEOUT),
        Effect.catchTags({
          GitHubSignedOutError: (gitHubSignedOutError) => failSignedOutLookup(gitHubSignedOutError),
          SchemaError: (schemaError) =>
            Effect.fail(IGitHubInfraServiceErrors.PullRequestLookupFailedError.make({reason: schemaError.message})),
          TimeoutError: (timeoutError) =>
            Effect.fail(IGitHubInfraServiceErrors.PullRequestLookupFailedError.make({reason: timeoutError.message}))
        })
      );

      const listPullRequests = Effect.fn("GitHubInfraService.listPullRequests")(
        function* (folderPath: ProjectPathValueObject) {
          yield* Effect.annotateCurrentSpan({folderPath});
          const gitHubRepositories = yield* readGitHubRepositories(folderPath);
          const gitHubResponseData = yield* requestRepositoryPullRequests(folderPath, gitHubRepositories, undefined);

          return yield* gitHubTransformer.decodeListedPullRequests(gitHubResponseData);
        },
        Effect.timeout(GITHUB_API.LOOKUP_TIMEOUT),
        Effect.catchTags({
          PullRequestLookupFailedError: () => Effect.fail(IGitHubInfraServiceErrors.PullRequestListFailedError.make()),
          SchemaError: () => Effect.fail(IGitHubInfraServiceErrors.PullRequestListFailedError.make()),
          TimeoutError: () => Effect.fail(IGitHubInfraServiceErrors.PullRequestListFailedError.make())
        })
      );

      const makeComparablePullRequestText = Effect.fn("GitHubInfraService.makeComparablePullRequestText")(function* (
        cachedPullRequest: CachedPullRequest
      ) {
        const pullRequestResult = cachedPullRequest.pullRequestResult;
        if (Result.isFailure(pullRequestResult))
          return Match.valueTags(pullRequestResult.failure, {
            PullRequestLookupFailedError: (lookupFailedError) => lookupFailedError.reason,
            PullRequestNotFoundError: () => ""
          });
        const pullRequest = pullRequestResult.success;
        const pullRequestStack = pullRequest.stack;
        const stackText =
          pullRequestStack === undefined
            ? ""
            : `${pullRequestStack.number}/${pullRequestStack.position}/${pullRequestStack.size}`;

        return `${pullRequest.number}\n${pullRequest.state}\n${pullRequest.title}\n${pullRequest.url}\n${pullRequest.baseBranchName}\n${stackText}`;
      });

      const storePullRequest = Effect.fn("GitHubInfraService.storePullRequest")(function* (
        cachedPullRequest: CachedPullRequest
      ) {
        const lookupKey = yield* makePullRequestLookupKey(cachedPullRequest.pullRequestLookup);
        const cachedPullRequestsByLookupKey = yield* Ref.get(cachedPullRequests);
        const previousComparable = yield* Result.fromNullishOr(cachedPullRequestsByLookupKey.get(lookupKey), () =>
          IGitHubInfraServiceErrors.PullRequestNotFoundError.make()
        ).pipe(
          Effect.fromResult,
          Effect.flatMap(makeComparablePullRequestText),
          Effect.orElseSucceed(() => "")
        );
        const nextComparable = yield* makeComparablePullRequestText(cachedPullRequest);
        yield* Ref.set(cachedPullRequests, new Map(cachedPullRequestsByLookupKey).set(lookupKey, cachedPullRequest));
        yield* Ref.update(
          pendingLookupKeys,
          (currentPendingLookupKeys) =>
            new Set(Array.filter([...currentPendingLookupKeys], (pendingLookupKey) => pendingLookupKey !== lookupKey))
        );
        if (previousComparable === nextComparable) return;

        yield* PubSub.publish(pullRequestChanges, cachedPullRequest.pullRequestLookup.folderPath);
      });

      const fetchPullRequest = Effect.fn("GitHubInfraService.fetchPullRequest")(function* (
        pullRequestLookup: PullRequestLookup
      ) {
        const lookupResult = yield* Effect.result(lookUpPullRequest(pullRequestLookup));
        yield* storePullRequest({pullRequestLookup, pullRequestResult: lookupResult});
      });

      const refreshPullRequest = Effect.fn("GitHubInfraService.refreshPullRequest")(function* (
        pullRequestLookup: PullRequestLookup
      ) {
        const lookupKey = yield* makePullRequestLookupKey(pullRequestLookup);
        const isPending = yield* Ref.modify(pendingLookupKeys, (currentPendingLookupKeys) => [
          currentPendingLookupKeys.has(lookupKey),
          new Set([...currentPendingLookupKeys, lookupKey])
        ]);
        if (isPending) return;

        yield* Queue.offer(pullRequestLookups, pullRequestLookup);
      });

      const findPullRequest = Effect.fn("GitHubInfraService.findPullRequest")(function* (
        pullRequestLookup: PullRequestLookup
      ) {
        const cachedPullRequestsByLookupKey = yield* Ref.get(cachedPullRequests);
        const lookupKey = yield* makePullRequestLookupKey(pullRequestLookup);
        const cachedPullRequest = cachedPullRequestsByLookupKey.get(lookupKey);
        if (cachedPullRequest !== undefined) return yield* Effect.fromResult(cachedPullRequest.pullRequestResult);
        yield* refreshPullRequest(pullRequestLookup);

        return yield* IGitHubInfraServiceErrors.PullRequestNotFoundError.make();
      });

      const refreshAllPullRequests = Effect.fn("GitHubInfraService.refreshAllPullRequests")(function* (
        isForced: boolean
      ) {
        const refreshStartedAt = yield* Clock.currentTimeMillis;
        const previousRefreshedAt = yield* Ref.get(lastRefreshedAt);
        if (!isForced && refreshStartedAt - previousRefreshedAt < GITHUB_API.REFRESH_INTERVAL_MS) return;
        yield* Ref.set(lastRefreshedAt, refreshStartedAt);
        if (isForced) yield* Ref.set(isSignedOutReported, false);
        const cachedPullRequestsByLookupKey = yield* Ref.get(cachedPullRequests);

        yield* Effect.forEach(
          cachedPullRequestsByLookupKey.values(),
          (cachedPullRequest) => refreshPullRequest(cachedPullRequest.pullRequestLookup),
          {concurrency: "unbounded"}
        );
      });

      const signInToGitHub = Effect.fn("GitHubInfraService.signInToGitHub")(
        function* () {
          yield* Effect.tryPromise({
            catch: () => IGitHubInfraServiceErrors.GitHubSignedOutError.make(),
            try: () =>
              vsCodeApi.authentication.getSession(
                GITHUB_API.AUTHENTICATION_PROVIDER_ID,
                GITHUB_API.AUTHENTICATION_SCOPES,
                {createIfNone: true}
              )
          });

          yield* refreshAllPullRequests(true);
        },
        Effect.catchTag("GitHubSignedOutError", () => Effect.void)
      );

      const openPullRequestInBrowser = Effect.fn("GitHubInfraService.openPullRequestInBrowser")(function* (
        pullRequest: BranchPullRequest
      ) {
        yield* Effect.promise(() => vsCodeApi.env.openExternal(vsCodeApi.Uri.parse(pullRequest.url)));
      });

      const openPullRequestInVsCode = Effect.fn("GitHubInfraService.openPullRequestInVsCode")(function* (
        pullRequest: BranchPullRequest
      ) {
        const pullRequestsExtension = vsCodeApi.extensions.getExtension(GITHUB_PULL_REQUESTS_EXTENSION.ID);
        yield* Effect.annotateCurrentSpan({hasPullRequestsExtension: pullRequestsExtension !== undefined});
        if (pullRequestsExtension === undefined) return yield* openPullRequestInBrowser(pullRequest);
        const pullRequestLink = vsCodeApi.Uri.from({
          authority: GITHUB_PULL_REQUESTS_EXTENSION.ID,
          path: GITHUB_PULL_REQUESTS_EXTENSION.OPEN_PULL_REQUEST_PATH,
          query: new URLSearchParams({
            [GITHUB_PULL_REQUESTS_EXTENSION.PULL_REQUEST_URL_PARAMETER]: pullRequest.url
          }).toString(),
          scheme: vsCodeApi.env.uriScheme
        });

        return yield* Effect.promise(() => vsCodeApi.env.openExternal(pullRequestLink));
      });

      const openPullRequest = Effect.fn("GitHubInfraService.openPullRequest")(function* (
        pullRequest: BranchPullRequest,
        pullRequestOpenPlace: PullRequestOpenPlace
      ) {
        yield* Effect.annotateCurrentSpan({pullRequestOpenPlace});

        return yield* Match.value(pullRequestOpenPlace).pipe(
          Match.when(PULL_REQUEST_OPEN_PLACES.BROWSER, () => openPullRequestInBrowser(pullRequest)),
          Match.when(PULL_REQUEST_OPEN_PLACES.VS_CODE, () => openPullRequestInVsCode(pullRequest)),
          Match.exhaustive
        );
      });

      const watchRefreshHints = Effect.fn("GitHubInfraService.watchRefreshHints")(function* () {
        const windowStateChanges = yield* vscodeUtils.streamVsCodeEvent(vsCodeApi.window.onDidChangeWindowState);
        const signInChanges = yield* vscodeUtils.streamVsCodeEvent(vsCodeApi.authentication.onDidChangeSessions);
        const refreshHints = windowStateChanges.pipe(
          Stream.filter((windowState) => windowState.focused),
          Stream.as(false),
          Stream.merge(
            signInChanges.pipe(
              Stream.filter((signInChange) => signInChange.provider.id === GITHUB_API.AUTHENTICATION_PROVIDER_ID),
              Stream.as(true)
            )
          )
        );

        yield* streamListenerUtils.startStreamListener(refreshHints, refreshAllPullRequests);
      });

      yield* streamListenerUtils.startStreamListener(Stream.fromQueue(pullRequestLookups), fetchPullRequest, {
        concurrency: GITHUB_API.LOOKUP_CONCURRENCY
      });
      yield* watchRefreshHints();

      return {
        findPullRequest,
        gitHubSignedOutProblems: Stream.fromPubSub(gitHubSignedOutProblems),
        listPullRequests,
        openPullRequest,
        pullRequestChangedFolderPaths: Stream.fromPubSub(pullRequestChanges),
        refreshPullRequest,
        signInToGitHub: signInToGitHub()
      };
    })
  }
) {
  public static readonly layer = Layer.effect(IGitHubInfraService, this.make()).pipe(
    Layer.provide([GitHubTransformer.layer, NodeServices.layer])
  );
}
