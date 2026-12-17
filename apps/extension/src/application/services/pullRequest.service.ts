import {Array, Context, DateTime, Effect, Layer, Match, Ref, Result, Stream} from "effect";

import {ListedPullRequestDtoSchema, SessionPullRequestsDtoSchema} from "@/dtos/pullRequest.dto.ts";
import {ISessionRepository} from "@/entities/session/session.repository.interface.ts";
import {IGitHubInfraService} from "@/interfaces/gitHub.infraService.interface.ts";
import {ISettingsConfig} from "@/interfaces/settings.config.interface.ts";
import {BaseService} from "@/services/base.service.ts";
import {SessionService} from "@/services/session.service.ts";
import {AGENT_STATUSES} from "@/valueObjects/agentStatus.valueObject.ts";
import {ENTITY_CHANGE_KINDS} from "@/valueObjects/entityChangeKind.valueObject.ts";
import {PULL_REQUEST_LIST_PROBLEMS, PULL_REQUEST_REFERENCE_TAGS} from "@pkg/constants/src/gitHub.constant.ts";
import {StreamListenerUtils} from "@pkg/streams/src/streamListener.utils.ts";

import type {
  LinkSessionPullRequestRequestDto,
  ListSessionPullRequestsRequestDto,
  OpenSessionPullRequestRequestDto,
  UnlinkSessionPullRequestRequestDto
} from "@/dtos/pullRequest.dto.ts";
import type {SessionEntity} from "@/entities/session/session.entity.ts";
import type {PullRequestLookup} from "@/interfaces/gitHub.infraService.interface.ts";
import type {EntityIdValueObject} from "@/valueObjects/entityId.valueObject.ts";

export class PullRequestService extends Context.Service<PullRequestService>()(
  "aggregor-app/application/services/pullRequest.service/PullRequestService",
  {
    make: Effect.fn("PullRequestService.make")(function* () {
      const streamListenerUtils = yield* StreamListenerUtils;
      const sessionRepository = yield* ISessionRepository;
      const gitHubInfraService = yield* IGitHubInfraService;
      const settingsConfig = yield* ISettingsConfig;
      const sessionService = yield* SessionService;
      const baseService = yield* BaseService;
      const sessionBaseService = yield* baseService.makeForRepository(sessionRepository);

      const openSessionPullRequest = Effect.fn("PullRequestService.openSessionPullRequest")(function* (
        request: OpenSessionPullRequestRequestDto
      ) {
        const session = yield* sessionService.findSession(request.sessionId);
        const pullRequestLookup: PullRequestLookup =
          request.branchName === undefined
            ? yield* sessionService.findSessionPullRequestLookup(session)
            : {
                folderPath: session.workingFolderPath,
                pullRequestReference: {_tag: PULL_REQUEST_REFERENCE_TAGS.BRANCH_NAME, branchName: request.branchName}
              };
        const pullRequest = yield* gitHubInfraService.findPullRequest(pullRequestLookup);
        const pullRequestSettings = yield* settingsConfig.readPullRequestSettings;

        yield* gitHubInfraService.openPullRequest(pullRequest, pullRequestSettings.openPullRequestIn);
      });

      const linkSessionPullRequest = Effect.fn("PullRequestService.linkSessionPullRequest")(
        function* (request: LinkSessionPullRequestRequestDto) {
          yield* sessionBaseService.updateEntity(request.sessionId, {pullRequestNumber: request.pullRequestNumber});
        },
        Effect.catchTag("EntityNotFoundError", () => Effect.void)
      );

      const unlinkSessionPullRequest = Effect.fn("PullRequestService.unlinkSessionPullRequest")(
        function* (request: UnlinkSessionPullRequestRequestDto) {
          yield* sessionBaseService.updateEntity(request.sessionId, {pullRequestNumber: undefined});
        },
        Effect.catchTag("EntityNotFoundError", () => Effect.void)
      );

      const listSessionPullRequests = Effect.fn("PullRequestService.listSessionPullRequests")(function* (
        request: ListSessionPullRequestsRequestDto
      ) {
        const session = yield* sessionService.findSession(request.sessionId);
        const listedPullRequestsResult = yield* Effect.result(
          gitHubInfraService.listPullRequests(session.workingFolderPath)
        );

        return Result.match(listedPullRequestsResult, {
          onFailure: (listError) =>
            SessionPullRequestsDtoSchema.make({
              listProblem: Match.valueTags(listError, {
                GitHubSignedOutError: () => PULL_REQUEST_LIST_PROBLEMS.SIGNED_OUT,
                PullRequestListFailedError: () => PULL_REQUEST_LIST_PROBLEMS.FAILED
              }),
              pullRequests: [],
              sessionId: session.id
            }),
          onSuccess: (listedPullRequests) =>
            SessionPullRequestsDtoSchema.make({
              pullRequests: Array.map(listedPullRequests, (listedPullRequest) =>
                ListedPullRequestDtoSchema.make({...listedPullRequest})
              ),
              sessionId: session.id
            })
        });
      });

      const signInToGitHub = Effect.fn("PullRequestService.signInToGitHub")(function* () {
        yield* gitHubInfraService.signInToGitHub;
      });

      const watchGitHubSignedOut = Effect.fn("PullRequestService.watchGitHubSignedOut")(function* () {
        return Stream.as(gitHubInfraService.gitHubSignedOutProblems, undefined);
      });

      const refreshSessionPullRequest = Effect.fn("PullRequestService.refreshSessionPullRequest")(function* (
        session: SessionEntity
      ) {
        const pullRequestLookups = yield* sessionService.findSessionPullRequestLookups(session);

        yield* Effect.forEach(
          pullRequestLookups,
          (pullRequestLookup) => gitHubInfraService.refreshPullRequest(pullRequestLookup),
          {concurrency: "unbounded"}
        );
      });

      // A row is written for many reasons, so a turn's end is a new status change to finished or idle.
      const isNewTurnEnd = Effect.fn("PullRequestService.isNewTurnEnd")(function* (
        lastStatusChangeTimes: ReadonlyMap<EntityIdValueObject, number>,
        updatedSession: SessionEntity
      ) {
        const statusChangedAt =
          updatedSession.statusChangedAt === undefined ? 0 : DateTime.toEpochMillis(updatedSession.statusChangedAt);

        return (
          lastStatusChangeTimes.get(updatedSession.id) !== statusChangedAt &&
          (updatedSession.status === AGENT_STATUSES.DONE || updatedSession.status === AGENT_STATUSES.IDLE)
        );
      });

      const refreshAfterTurnEnd = Effect.fn("PullRequestService.refreshAfterTurnEnd")(function* (
        lastStatusChangeTimes: Ref.Ref<ReadonlyMap<EntityIdValueObject, number>>,
        updatedSession: SessionEntity
      ) {
        const statusChangeTimes = yield* Ref.get(lastStatusChangeTimes);
        const isTurnEnd = yield* isNewTurnEnd(statusChangeTimes, updatedSession);
        const statusChangedAt =
          updatedSession.statusChangedAt === undefined ? 0 : DateTime.toEpochMillis(updatedSession.statusChangedAt);
        yield* Ref.set(lastStatusChangeTimes, new Map(statusChangeTimes).set(updatedSession.id, statusChangedAt));
        if (isTurnEnd) yield* Effect.withTracerEnabled(refreshSessionPullRequest(updatedSession), true);
      });

      const startPullRequestRefreshOnTurnEnd = Effect.fn("PullRequestService.startPullRequestRefreshOnTurnEnd")(
        function* () {
          const lastStatusChangeTimes = yield* Ref.make<ReadonlyMap<EntityIdValueObject, number>>(new Map());
          const updatedSessions = Stream.filterMap(sessionRepository.entityChanges, (sessionChange) =>
            sessionChange.kind === ENTITY_CHANGE_KINDS.UPDATED ? Result.succeed(sessionChange.entity) : Result.failVoid
          );

          yield* streamListenerUtils.startStreamListener(updatedSessions, (updatedSession) =>
            Effect.withTracerEnabled(refreshAfterTurnEnd(lastStatusChangeTimes, updatedSession), false)
          );
        }
      );

      return {
        linkSessionPullRequest,
        listSessionPullRequests,
        openSessionPullRequest,
        signInToGitHub: signInToGitHub(),
        startPullRequestRefreshOnTurnEnd: startPullRequestRefreshOnTurnEnd(),
        unlinkSessionPullRequest,
        watchGitHubSignedOut: watchGitHubSignedOut()
      };
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(
    Layer.provide([BaseService.layer, SessionService.layer])
  );
}
