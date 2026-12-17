import {
  Array,
  Context,
  DateTime,
  Effect,
  Layer,
  Match,
  Predicate,
  Result,
  Stream,
  String,
  Struct,
  SubscriptionRef
} from "effect";
import {Path} from "effect/Path";

import {AgentTaskDomainService} from "@/domainServices/agentTask.domainService.ts";
import {EntityIdDomainService} from "@/domainServices/entityId.domainService.ts";
import {ReviewCommentDomainService} from "@/domainServices/reviewComment.domainService.ts";
import {SessionDomainService} from "@/domainServices/session.domainService.ts";
import {SortOrderDomainService} from "@/domainServices/sortOrder.domainService.ts";
import {WorktreeDomainService} from "@/domainServices/worktree.domainService.ts";
import {
  ProjectSessionsDtoSchema,
  SessionBranchDtoSchema,
  SessionListChangeDtoSchema,
  SessionListItemDtoSchema,
  SessionPageDtoSchema,
  SessionPullRequestDtoSchema,
  SessionPullRequestStackDtoSchema,
  SessionReviewCommentDtoSchema,
  SessionTaskDtoSchema,
  SessionWaitingOnUserDtoSchema,
  WorkingTreeChoiceDtoSchema,
  WorktreeListItemDtoSchema
} from "@/dtos/session.dto.ts";
import {IAgentRepository} from "@/entities/agent/agent.repository.interface.ts";
import {IProjectRepository} from "@/entities/project/project.repository.interface.ts";
import {IReviewCommentRepository} from "@/entities/reviewComment/reviewComment.repository.interface.ts";
import {ISessionRepository} from "@/entities/session/session.repository.interface.ts";
import {IGitHubInfraService} from "@/interfaces/gitHub.infraService.interface.ts";
import {IProgressInfraService} from "@/interfaces/progress.infraService.interface.ts";
import {ISettingsConfig} from "@/interfaces/settings.config.interface.ts";
import {ITerminalInfraService} from "@/interfaces/terminal.infraService.interface.ts";
import {ITmuxInfraService} from "@/interfaces/tmux.infraService.interface.ts";
import {IWorkspaceInfraService} from "@/interfaces/workspace.infraService.interface.ts";
import {IWorktreeInfraService} from "@/interfaces/worktree.infraService.interface.ts";
import {AgentService} from "@/services/agent.service.ts";
import {BaseService} from "@/services/base.service.ts";
import {ProjectService} from "@/services/project.service.ts";
import {WorktreeService} from "@/services/worktree.service.ts";
import {ENTITY_CHANGE_KINDS} from "@/valueObjects/entityChangeKind.valueObject.ts";
import {EntityIdValueObjectSchema} from "@/valueObjects/entityId.valueObject.ts";
import {SESSION_LIFECYCLES} from "@/valueObjects/sessionLifecycle.valueObject.ts";
import {SESSION_RUN_STATES} from "@/valueObjects/sessionRunState.valueObject.ts";
import {SESSION_STATUSES} from "@/valueObjects/sessionStatus.valueObject.ts";
import {GIT_COMMAND} from "@pkg/constants/src/git.constant.ts";
import {PULL_REQUEST_REFERENCE_TAGS} from "@pkg/constants/src/gitHub.constant.ts";
import {SESSION_REVIEW_COMMENT_PREVIEW} from "@pkg/constants/src/reviewComment.constant.ts";
import {SESSION_PAGES, SESSION_RUN_STATE, WORKING_TREE_CHOICE_TAGS} from "@pkg/constants/src/session.constant.ts";
import {SESSION_OPEN_PLACES} from "@pkg/constants/src/terminal.constant.ts";
import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";
import {StreamListenerUtils} from "@pkg/streams/src/streamListener.utils.ts";

import type {ProjectListItemDto} from "@/dtos/project.dto.ts";
import type {
  ArchiveProjectSessionsRequestDto,
  ArchiveSessionRequestDto,
  ChangeSessionWorkingTreeRequestDto,
  GetProjectSessionsRequestDto,
  GetSessionListItemRequestDto,
  ListProjectSessionsRequestDto,
  MoveSessionDownRequestDto,
  MoveSessionUpRequestDto,
  NewSessionRequestDto,
  OpenSessionRequestDto,
  RemoveSessionRequestDto,
  RenameSessionBranchRequestDto,
  RenameSessionRequestDto,
  SessionListChangeDto,
  SessionPullRequestDto,
  StopArchivedProjectSessionAgentsRequestDto,
  StopProjectSessionAgentsRequestDto,
  StopSessionAgentRequestDto,
  UnarchiveSessionRequestDto,
  UnlinkSessionWorktreeRequestDto,
  WorkingTreeChoiceDto
} from "@/dtos/session.dto.ts";
import type {AgentEntity} from "@/entities/agent/agent.entity.ts";
import type {EntityPage} from "@/entities/base/base.repository.interface.ts";
import type {ProjectEntity} from "@/entities/project/project.entity.ts";
import type {ReviewCommentEntity} from "@/entities/reviewComment/reviewComment.entity.ts";
import type {SessionEntity} from "@/entities/session/session.entity.ts";
import type {PullRequestLookup} from "@/interfaces/gitHub.infraService.interface.ts";
import type {SessionTabRequest} from "@/interfaces/terminal.infraService.interface.ts";
import type {
  GitWorktree,
  IWorktreeInfraServiceErrors,
  WorktreeDiffStats
} from "@/interfaces/worktree.infraService.interface.ts";
import type {AgentTaskValueObject} from "@/valueObjects/agentTask.valueObject.ts";
import type {EntityIdValueObject} from "@/valueObjects/entityId.valueObject.ts";
import type {ProjectPathValueObject} from "@/valueObjects/projectPath.valueObject.ts";
import type {SessionLifecycleValueObject} from "@/valueObjects/sessionLifecycle.valueObject.ts";

interface SessionWorktreeDraft {
  readonly project: ProjectEntity;
  readonly projectName: string;
  readonly sessionName: string;
}

interface NewSessionDraft extends SessionWorktreeDraft {
  readonly sessionAgent: AgentEntity;
}

interface SessionWorkingTree {
  readonly baseBranchName: string | undefined;
  readonly setupScript: string | undefined;
  readonly worktreePath: ProjectPathValueObject | undefined;
}

interface SessionMoves {
  readonly canMoveDown: boolean;
  readonly canMoveUp: boolean;
}

interface SessionBranchNames {
  readonly branchNames: readonly string[];
  readonly checkedOutBranchName: string;
}

interface CheckedOutBranchFields {
  readonly diffStats?: WorktreeDiffStats;
  readonly pullRequest?: SessionPullRequestDto;
  readonly pullRequestLookupProblem?: string;
}

interface SessionListFilter {
  readonly lifecycle: SessionLifecycleValueObject;
  readonly projectId: EntityIdValueObject;
}

export class SessionServiceErrors extends TaggedErrors({
  ProjectNotStoredError: {},
  ProjectWorktreesNotListedError: {},
  SessionDiffNotCountedError: {},
  SessionNotFoundError: {sessionId: EntityIdValueObjectSchema},
  SessionNotInWorktreeError: {},
  WorktreeNotFoundError: {}
}) {}

export class SessionService extends Context.Service<SessionService>()(
  "aggregor-app/application/services/session.service/SessionService",
  {
    make: Effect.fn("SessionService.make")(function* () {
      const streamListenerUtils = yield* StreamListenerUtils;
      const agentRepository = yield* IAgentRepository;
      const projectRepository = yield* IProjectRepository;
      const reviewCommentRepository = yield* IReviewCommentRepository;
      const sessionRepository = yield* ISessionRepository;
      const gitHubInfraService = yield* IGitHubInfraService;
      const progressInfraService = yield* IProgressInfraService;
      const settingsConfig = yield* ISettingsConfig;
      const terminalInfraService = yield* ITerminalInfraService;
      const tmuxInfraService = yield* ITmuxInfraService;
      const workspaceInfraService = yield* IWorkspaceInfraService;
      const worktreeInfraService = yield* IWorktreeInfraService;
      const path = yield* Path;
      const baseService = yield* BaseService;
      const projectBaseService = yield* baseService.makeForRepository(projectRepository);
      const reviewCommentBaseService = yield* baseService.makeForRepository(reviewCommentRepository);
      const sessionBaseService = yield* baseService.makeForRepository(sessionRepository);
      const agentService = yield* AgentService;
      const projectService = yield* ProjectService;
      const worktreeService = yield* WorktreeService;
      const agentTaskDomainService = yield* AgentTaskDomainService;
      const entityIdDomainService = yield* EntityIdDomainService;
      const reviewCommentDomainService = yield* ReviewCommentDomainService;
      const sessionDomainService = yield* SessionDomainService;
      const sortOrderDomainService = yield* SortOrderDomainService;
      const worktreeDomainService = yield* WorktreeDomainService;

      const findSession = Effect.fn("SessionService.findSession")(
        function* (sessionId: EntityIdValueObject) {
          return yield* sessionBaseService.findEntityById(sessionId);
        },
        (effect, sessionId) =>
          Effect.catchTag(effect, "EntityNotFoundError", () =>
            Effect.fail(SessionServiceErrors.SessionNotFoundError.make({sessionId}))
          )
      );

      const addSession = Effect.fn("SessionService.addSession")(function* (
        newSessionDraft: NewSessionDraft,
        sessionWorkingTree: SessionWorkingTree
      ) {
        return yield* sessionBaseService.addEntity({
          agentId: newSessionDraft.sessionAgent.id,
          baseBranchName: sessionWorkingTree.baseBranchName,
          lifecycle: SESSION_LIFECYCLES.ONGOING,
          name: newSessionDraft.sessionName,
          projectId: newSessionDraft.project.id,
          worktreePath: sessionWorkingTree.worktreePath
        });
      });

      const findStartPoint = Effect.fn("SessionService.findStartPoint")(function* (
        projectPath: ProjectPathValueObject,
        chosenBaseBranchName: string | undefined
      ) {
        return chosenBaseBranchName === undefined
          ? GIT_COMMAND.HEAD_START_POINT
          : yield* worktreeService.findLatestStartPoint(projectPath, chosenBaseBranchName);
      });

      // The diff stats count from the start point, so a session started from origin's copy counts from origin's copy.
      const findBaseBranchName = Effect.fn("SessionService.findBaseBranchName")(function* (
        projectPath: ProjectPathValueObject,
        startPoint: string
      ) {
        return startPoint === GIT_COMMAND.HEAD_START_POINT
          ? yield* Effect.result(worktreeInfraService.readBranchName(projectPath))
          : Result.succeed(startPoint);
      });

      const createProjectWorktree = Effect.fn("SessionService.createProjectWorktree")(function* (
        worktreeDraft: SessionWorktreeDraft,
        startPoint: string
      ) {
        const worktreeName = yield* worktreeDomainService.getWorktreeName(worktreeDraft.sessionName);

        return yield* worktreeInfraService.createWorktree({
          branchName: yield* worktreeDomainService.getWorktreeBranchName(worktreeName),
          projectPath: worktreeDraft.project.path,
          startPoint,
          worktreeName,
          worktreesFolderName: yield* worktreeDomainService.getWorktreesFolderName(
            worktreeDraft.projectName,
            worktreeDraft.project.id
          ),
          worktreesFolderPath: worktreeDraft.project.settings.worktreeFolder
        });
      });

      // A session starts without its files to copy when they can't be listed.
      const copyListedFiles = Effect.fn("SessionService.copyListedFiles")(function* (
        project: ProjectEntity,
        sessionWorktree: GitWorktree,
        includedFilePathsResult: Result.Result<
          readonly string[],
          IWorktreeInfraServiceErrors["IncludedFilesListFailedError"]
        >
      ) {
        yield* Result.match(includedFilePathsResult, {
          onFailure: (includedFilesListFailed) =>
            Effect.logWarning("Could not list the files to copy into the worktree", includedFilesListFailed),
          onSuccess: (includedFilePaths) =>
            worktreeInfraService.copyIncludedFiles({
              includedFilePaths,
              projectPath: project.path,
              worktreePath: sessionWorktree.worktreePath
            })
        });
      });

      const createWorktreeFromStartPoint = Effect.fn("SessionService.createWorktreeFromStartPoint")(function* (
        worktreeDraft: SessionWorktreeDraft,
        chosenBaseBranchName: string | undefined
      ) {
        const startPoint = yield* findStartPoint(worktreeDraft.project.path, chosenBaseBranchName);
        yield* Effect.annotateCurrentSpan({startPoint});

        return {
          baseBranchNameResult: yield* findBaseBranchName(worktreeDraft.project.path, startPoint),
          sessionWorktree: yield* createProjectWorktree(worktreeDraft, startPoint)
        };
      });

      // The files are listed while git fetches and makes the worktree; as a Result, so a failed listing can't end git midway.
      const createSessionWorktree = Effect.fn("SessionService.createSessionWorktree")(function* (
        worktreeDraft: SessionWorktreeDraft,
        chosenBaseBranchName: string | undefined
      ) {
        const [createdWorktree, includedFilePathsResult] = yield* Effect.all(
          [
            createWorktreeFromStartPoint(worktreeDraft, chosenBaseBranchName),
            Effect.result(
              worktreeInfraService.listIncludedFiles({
                filePatterns: worktreeDraft.project.settings.filesToCopy,
                projectPath: worktreeDraft.project.path
              })
            )
          ],
          {concurrency: "unbounded"}
        );
        yield* copyListedFiles(worktreeDraft.project, createdWorktree.sessionWorktree, includedFilePathsResult);

        const sessionWorkingTree: SessionWorkingTree = {
          baseBranchName: Result.getOrUndefined(createdWorktree.baseBranchNameResult),
          setupScript: worktreeDraft.project.settings.setupScript,
          worktreePath: createdWorktree.sessionWorktree.worktreePath
        };

        return sessionWorkingTree;
      });

      const findExistingWorktree = Effect.fn("SessionService.findExistingWorktree")(
        function* (projectPath: ProjectPathValueObject, worktreePath: ProjectPathValueObject) {
          const projectWorktrees = yield* worktreeInfraService.listWorktrees(projectPath);
          if (!Array.some(projectWorktrees, (projectWorktree) => projectWorktree.worktreePath === worktreePath))
            return yield* SessionServiceErrors.WorktreeNotFoundError.make();

          return worktreePath;
        },
        Effect.catchTag("NotGitRepositoryError", () => Effect.fail(SessionServiceErrors.WorktreeNotFoundError.make()))
      );

      const prepareSessionWorkingTree = Effect.fn("SessionService.prepareSessionWorkingTree")(function* (
        worktreeDraft: SessionWorktreeDraft,
        workingTreeChoice: WorkingTreeChoiceDto
      ) {
        return yield* Match.valueTags(workingTreeChoice, {
          [WORKING_TREE_CHOICE_TAGS.EXISTING_WORKTREE]: (existingWorktree) =>
            Effect.map(
              findExistingWorktree(worktreeDraft.project.path, existingWorktree.worktreePath),
              (worktreePath) => ({
                baseBranchName: undefined,
                setupScript: undefined,
                worktreePath
              })
            ),
          [WORKING_TREE_CHOICE_TAGS.NEW_WORKTREE]: (newWorktree) =>
            createSessionWorktree(worktreeDraft, newWorktree.baseBranchName),
          [WORKING_TREE_CHOICE_TAGS.PROJECT_ROOT]: () =>
            Effect.succeed({baseBranchName: undefined, setupScript: undefined, worktreePath: undefined})
        });
      });

      const findSessionAgent = Effect.fn("SessionService.findSessionAgent")(function* (session: SessionEntity) {
        return yield* agentRepository.findById(session.agentId);
      });

      // Closing a tab only detaches it from its agent, which keeps running.
      const closeOtherSessionTabs = Effect.fn("SessionService.closeOtherSessionTabs")(function* (
        shownSessionId: EntityIdValueObject
      ) {
        const sessionSettings = yield* settingsConfig.readSessionSettings;
        if (sessionSettings.openSessionIn !== SESSION_OPEN_PLACES.SHARED_TAB) return;

        yield* terminalInfraService.closeOtherSessionTerminals(shownSessionId);
      });

      const openSessionTab = Effect.fn("SessionService.openSessionTab")(function* (
        session: SessionEntity,
        setupScript: string | undefined
      ) {
        const sessionAgent = yield* findSessionAgent(session);
        const launchPlan = yield* sessionDomainService.prepareLaunchPlan(sessionAgent, session);
        const sessionSettings = yield* settingsConfig.readSessionSettings;
        const tabCommand = yield* tmuxInfraService.prepareSessionTabCommand({
          launchPlan,
          sessionId: session.id,
          sessionMemoryLimit: sessionSettings.sessionMemoryLimit,
          setupScript,
          workingFolderPath: session.workingFolderPath
        });
        const sessionTabRequest: SessionTabRequest = {
          icon: sessionAgent.icon,
          isPinned: sessionSettings.pinSessionTabs,
          isShared: sessionSettings.openSessionIn === SESSION_OPEN_PLACES.SHARED_TAB,
          tabCommand,
          tabName: session.displayName
        };

        yield* terminalInfraService.openSessionTerminal(session, sessionTabRequest);
        yield* closeOtherSessionTabs(session.id);
        yield* tmuxInfraService.waitForSessionAgentStart(session.id);
      });

      const launchNewSession = Effect.fn("SessionService.launchNewSession")(
        function* (addedSession: SessionEntity, setupScript: string | undefined) {
          yield* openSessionTab(addedSession, setupScript);
        },
        (effect, addedSession) =>
          Effect.tapError(effect, () =>
            Effect.andThen(
              sessionBaseService.removeEntity(addedSession.id),
              tmuxInfraService.stopSessionAgent(addedSession.id)
            )
          )
      );

      // The extension can restart under open tabs, each showing the session tmux last attached it to.
      const syncSessionTabsWithTmux = Effect.fn("SessionService.syncSessionTabsWithTmux")(function* () {
        const shownSessionIdsByTabProcessId = yield* tmuxInfraService.readShownSessionIdsByTabProcessId;

        yield* terminalInfraService.assignShownSessions(shownSessionIdsByTabProcessId);
      });

      // tmux attaches the open tab to the session, so no tab opens or closes; an agent that has stopped needs a new tab.
      const showSessionInSharedTab = Effect.fn("SessionService.showSessionInSharedTab")(
        function* (session: SessionEntity) {
          const sharedTabProcessId = yield* terminalInfraService.findOpenSessionTerminalProcessId;
          yield* tmuxInfraService.showSessionInTab(sharedTabProcessId, session.id);
          yield* syncSessionTabsWithTmux();
          yield* terminalInfraService.focusSessionTerminal(session.id);
          yield* terminalInfraService.nameActiveSessionTab(session.id, session.displayName);
          yield* terminalInfraService.closeOtherSessionTerminals(session.id);
        },
        (effect, session) =>
          Effect.catchTag(
            effect,
            ["NoSessionTabOpenError", "SessionTabSwitchFailedError", "TerminalNotFoundError"],
            () => openSessionTab(session, undefined)
          )
      );

      const reopenSession = Effect.fn("SessionService.reopenSession")(function* (sessionId: EntityIdValueObject) {
        const session = yield* findSession(sessionId);
        const sessionSettings = yield* settingsConfig.readSessionSettings;

        return yield* sessionSettings.openSessionIn === SESSION_OPEN_PLACES.SHARED_TAB
          ? showSessionInSharedTab(session)
          : openSessionTab(session, undefined);
      });

      const closeSessionTab = Effect.fn("SessionService.closeSessionTab")(
        function* (sessionId: EntityIdValueObject) {
          yield* terminalInfraService.closeSessionTerminal(sessionId);
        },
        Effect.catchTag("TerminalNotFoundError", () => Effect.void)
      );

      const stopAgentAndCloseTab = Effect.fn("SessionService.stopAgentAndCloseTab")(function* (
        sessionId: EntityIdValueObject
      ) {
        yield* tmuxInfraService.stopSessionAgent(sessionId);
        yield* closeSessionTab(sessionId);
      });

      // The worktree goes first and the session is forgotten next, so a refusal or a failed write never kills the agent.
      const removeSessionAndStopAgent = Effect.fn("SessionService.removeSessionAndStopAgent")(function* (
        session: SessionEntity
      ) {
        yield* worktreeService.removeSessionWorktree(session);
        yield* sessionBaseService.removeEntity(session.id);
        yield* stopAgentAndCloseTab(session.id);
      });

      const stopRunningAgents = Effect.fn("SessionService.stopRunningAgents")(function* (
        sessions: readonly SessionEntity[]
      ) {
        const runningSessionIds = yield* tmuxInfraService.refreshRunningSessionIds;
        const runningAgentSessions = Array.filter(sessions, (session) => runningSessionIds.has(session.id));

        yield* Effect.forEach(
          runningAgentSessions,
          (runningAgentSession) => stopAgentAndCloseTab(runningAgentSession.id),
          {concurrency: "unbounded"}
        );
      });

      // Placing them at the end makes the change feed read them as placed, which redraws their projects in both views.
      const moveSessionsToLifecycle = Effect.fn("SessionService.moveSessionsToLifecycle")(function* (
        sessionIds: readonly EntityIdValueObject[],
        lifecycle: SessionLifecycleValueObject
      ) {
        yield* Effect.forEach(sessionIds, (sessionId) => sessionBaseService.updateEntity(sessionId, {lifecycle}), {
          concurrency: "unbounded"
        });
        yield* sessionBaseService.placeEntitiesAtEnd(sessionIds);
      });

      const findSessionStatus = Effect.fn("SessionService.findSessionStatus")(function* (session: SessionEntity) {
        const runningSessionIds = yield* SubscriptionRef.get(tmuxInfraService.runningSessionIds);
        const viewedSessionIdResult = yield* SubscriptionRef.get(terminalInfraService.viewedSessionId);
        const isAgentRunning = runningSessionIds.has(session.id);
        const isInView = Result.getOrUndefined(viewedSessionIdResult) === session.id;

        return {
          isAgentRunning,
          status: yield* sessionDomainService.getSessionStatus(session, {isAgentRunning, isInView})
        };
      });

      const isAgentRunningIdle = Effect.fn("SessionService.isAgentRunningIdle")(function* (session: SessionEntity) {
        const sessionStatus = yield* findSessionStatus(session);

        return (
          sessionStatus.isAgentRunning && !(yield* sessionDomainService.isSessionTurnRunning(sessionStatus.status))
        );
      });

      const archiveSessions = Effect.fn("SessionService.archiveSessions")(function* (
        sessions: readonly SessionEntity[]
      ) {
        const sessionIds = Array.map(sessions, (session) => session.id);
        const idleAgentSessions = yield* Effect.filter(sessions, (session) => isAgentRunningIdle(session));
        yield* moveSessionsToLifecycle(sessionIds, SESSION_LIFECYCLES.ARCHIVED);
        yield* Effect.forEach(idleAgentSessions, (idleAgentSession) => stopAgentAndCloseTab(idleAgentSession.id), {
          concurrency: "unbounded"
        });
        yield* Effect.forEach(sessionIds, (sessionId) => closeSessionTab(sessionId), {concurrency: "unbounded"});
      });

      const createSession = Effect.fn("SessionService.createSession")(
        function* (request: NewSessionRequestDto) {
          const sessionProject = yield* projectService.findProjectListItem(request.projectPath);
          const storedSessions = yield* sessionBaseService.findEntities({});
          const newSessionDraft: NewSessionDraft = {
            project: yield* projectService.findOrAddProject(sessionProject.path),
            projectName: sessionProject.name,
            sessionAgent: yield* agentService.findAgentToStart(request.agentId),
            sessionName: yield* sessionDomainService.getDefaultSessionName(sessionProject.name, storedSessions)
          };
          const sessionWorkingTree = yield* prepareSessionWorkingTree(newSessionDraft, request.workingTree);
          const addedSession = yield* addSession(newSessionDraft, sessionWorkingTree);

          yield* launchNewSession(addedSession, sessionWorkingTree.setupScript);
        },
        Effect.catchTag("ProjectNotListedError", () => Effect.void),
        (effect) => progressInfraService.runWithSessionsViewProgress(effect)
      );

      const openSession = Effect.fn("SessionService.openSession")(
        function* (request: OpenSessionRequestDto) {
          yield* terminalInfraService.focusSessionTerminal(request.sessionId);
          yield* closeOtherSessionTabs(request.sessionId);
        },
        (effect, request) => Effect.catchTag(effect, "TerminalNotFoundError", () => reopenSession(request.sessionId))
      );

      const removeSession = Effect.fn("SessionService.removeSession")(
        function* (request: RemoveSessionRequestDto) {
          const session = yield* findSession(request.sessionId);
          yield* removeSessionAndStopAgent(session);
        },
        Effect.catchTag("SessionNotFoundError", () => Effect.void)
      );

      const archiveSession = Effect.fn("SessionService.archiveSession")(
        function* (request: ArchiveSessionRequestDto) {
          const session = yield* findSession(request.sessionId);
          if (session.lifecycle === SESSION_LIFECYCLES.ARCHIVED) return;

          yield* archiveSessions([session]);
        },
        Effect.catchTags({EntityNotFoundError: () => Effect.void, SessionNotFoundError: () => Effect.void})
      );

      const unarchiveSession = Effect.fn("SessionService.unarchiveSession")(
        function* (request: UnarchiveSessionRequestDto) {
          const session = yield* findSession(request.sessionId);
          if (session.lifecycle === SESSION_LIFECYCLES.ONGOING) return;

          yield* moveSessionsToLifecycle([session.id], SESSION_LIFECYCLES.ONGOING);
        },
        Effect.catchTags({EntityNotFoundError: () => Effect.void, SessionNotFoundError: () => Effect.void})
      );

      const findSessionWorktreePath = Effect.fn("SessionService.findSessionWorktreePath")(function* (
        session: SessionEntity
      ) {
        return yield* Result.fromNullishOr(session.worktreePath, () =>
          SessionServiceErrors.SessionNotInWorktreeError.make()
        ).pipe(Effect.fromResult);
      });

      // The rename writes nothing of the session's, so touching its row is what makes the change feed redraw it.
      const renameSessionBranch = Effect.fn("SessionService.renameSessionBranch")(
        function* (request: RenameSessionBranchRequestDto) {
          const session = yield* findSession(request.sessionId);
          const worktreePath = yield* findSessionWorktreePath(session);
          yield* worktreeInfraService.renameBranch(worktreePath, String.trim(request.branchName));

          return yield* sessionBaseService.updateEntity(session.id, {});
        },
        Effect.catchTags({EntityNotFoundError: () => Effect.void, SessionNotFoundError: () => Effect.void})
      );

      const isCurrentWorkingTree = Effect.fn("SessionService.isCurrentWorkingTree")(function* (
        session: SessionEntity,
        workingTreeChoice: WorkingTreeChoiceDto
      ) {
        return Match.valueTags(workingTreeChoice, {
          [WORKING_TREE_CHOICE_TAGS.EXISTING_WORKTREE]: (existingWorktree) =>
            existingWorktree.worktreePath === session.worktreePath,
          [WORKING_TREE_CHOICE_TAGS.NEW_WORKTREE]: () => false,
          [WORKING_TREE_CHOICE_TAGS.PROJECT_ROOT]: () => session.worktreePath === undefined
        });
      });

      const findSessionWorktreeDraft = Effect.fn("SessionService.findSessionWorktreeDraft")(function* (
        session: SessionEntity
      ) {
        const sessionProject = yield* projectService.findProjectListItem(session.projectPath);
        const worktreeDraft: SessionWorktreeDraft = {
          project: yield* projectBaseService.findEntityById(session.projectId),
          projectName: sessionProject.name,
          sessionName: session.name
        };

        return worktreeDraft;
      });

      const changeSessionWorkingTree = Effect.fn("SessionService.changeSessionWorkingTree")(
        function* (request: ChangeSessionWorkingTreeRequestDto) {
          const session = yield* findSession(request.sessionId);
          if (yield* isCurrentWorkingTree(session, request.workingTree)) return;
          const worktreeDraft = yield* findSessionWorktreeDraft(session);
          const sessionWorkingTree = yield* prepareSessionWorkingTree(worktreeDraft, request.workingTree);
          const runningSessionIds = yield* tmuxInfraService.refreshRunningSessionIds;
          const isAgentRunning = runningSessionIds.has(session.id);
          yield* Effect.annotateCurrentSpan({isAgentRunning, worktreePath: sessionWorkingTree.worktreePath});
          if (isAgentRunning) yield* stopAgentAndCloseTab(session.id);
          yield* sessionBaseService.updateEntity(session.id, {
            baseBranchName: sessionWorkingTree.baseBranchName,
            worktreePath: sessionWorkingTree.worktreePath
          });
          // A worktree made or left behind changes the project's worktrees, which only a project's draw reads.
          yield* projectBaseService.updateEntity(session.projectId, {});
          if (isAgentRunning || sessionWorkingTree.setupScript !== undefined) {
            const movedSession = yield* findSession(session.id);
            yield* openSessionTab(movedSession, sessionWorkingTree.setupScript);
          }
        },
        Effect.catchTags({EntityNotFoundError: () => Effect.void, ProjectNotListedError: () => Effect.void})
      );

      const unlinkSessionWorktree = Effect.fn("SessionService.unlinkSessionWorktree")(function* (
        request: UnlinkSessionWorktreeRequestDto
      ) {
        yield* changeSessionWorkingTree({
          sessionId: request.sessionId,
          workingTree: WorkingTreeChoiceDtoSchema.cases[WORKING_TREE_CHOICE_TAGS.PROJECT_ROOT].make({})
        });
      });

      const renameSession = Effect.fn("SessionService.renameSession")(
        function* (request: RenameSessionRequestDto) {
          const trimmedName = String.trim(request.customName);

          yield* sessionBaseService.updateEntity(request.sessionId, {
            customName: trimmedName === "" ? undefined : trimmedName
          });
        },
        Effect.catchTag("EntityNotFoundError", () => Effect.void)
      );

      const findSessionPlaceInProject = Effect.fn("SessionService.findSessionPlaceInProject")(function* (
        sessionId: EntityIdValueObject
      ) {
        const session = yield* findSession(sessionId);
        const projectSessions = yield* sessionBaseService.findEntities({
          lifecycle: session.lifecycle,
          projectId: session.projectId
        });
        const projectSessionIds = Array.map(projectSessions, (projectSession) => projectSession.id);

        return {projectSessionIds, sessionIndex: projectSessionIds.indexOf(sessionId)};
      });

      // Sessions are listed newest first, the reverse of their sortId order, so moving up places one after the next.
      const moveSessionUp = Effect.fn("SessionService.moveSessionUp")(
        function* (request: MoveSessionUpRequestDto) {
          const sessionPlace = yield* findSessionPlaceInProject(request.sessionId);
          const sessionIdsToPlaceAtEnd = yield* sortOrderDomainService.findEntityIdsToPlaceAtEnd(
            sessionPlace.projectSessionIds,
            sessionPlace.sessionIndex,
            sessionPlace.sessionIndex + 1
          );
          yield* sessionBaseService.placeEntitiesAtEnd(sessionIdsToPlaceAtEnd);
        },
        Effect.catchTag("SessionNotFoundError", () => Effect.void)
      );

      const moveSessionDown = Effect.fn("SessionService.moveSessionDown")(
        function* (request: MoveSessionDownRequestDto) {
          const sessionPlace = yield* findSessionPlaceInProject(request.sessionId);
          const sessionIdsToPlaceAtEnd = yield* sortOrderDomainService.findEntityIdsToPlaceAtEnd(
            sessionPlace.projectSessionIds,
            sessionPlace.sessionIndex,
            sessionPlace.sessionIndex - 1
          );
          yield* sessionBaseService.placeEntitiesAtEnd(sessionIdsToPlaceAtEnd);
        },
        Effect.catchTag("SessionNotFoundError", () => Effect.void)
      );

      const findSessionMoves = Effect.fn("SessionService.findSessionMoves")(function* (
        session: SessionEntity,
        storedSessions: readonly SessionEntity[]
      ) {
        const projectSessions = Array.filter(
          storedSessions,
          (storedSession) =>
            storedSession.projectId === session.projectId && storedSession.lifecycle === session.lifecycle
        );
        const listedSessionIds = Array.reverse(Array.map(projectSessions, (projectSession) => projectSession.id));
        const sessionMoves: SessionMoves = {
          canMoveDown: yield* sortOrderDomainService.canMoveDownInOrder(listedSessionIds, session.id),
          canMoveUp: yield* sortOrderDomainService.canMoveUpInOrder(listedSessionIds, session.id)
        };

        return sessionMoves;
      });

      // An archived root session's folder has moved on to other sessions' work, so its counts would be theirs.
      const findCountedFolderPath = Effect.fn("SessionService.findCountedFolderPath")(function* (
        session: SessionEntity
      ) {
        if (session.worktreePath === undefined && session.lifecycle === SESSION_LIFECYCLES.ARCHIVED)
          return yield* SessionServiceErrors.SessionDiffNotCountedError.make();

        return session.workingFolderPath;
      });

      const findParentMergeBase = Effect.fn("SessionService.findParentMergeBase")(function* (
        projectPath: ProjectPathValueObject,
        branchName: string
      ) {
        const parentBranchName = yield* worktreeInfraService.findParentBranchName(projectPath, branchName);

        return yield* worktreeInfraService.findNearestMergeBase(projectPath, branchName, [parentBranchName]);
      });

      // A branch with no parent, as the default one, counts what origin's copy lacks, or only its edits when never pushed.
      const findRootBranchBase = Effect.fn("SessionService.findRootBranchBase")(function* (
        projectPath: ProjectPathValueObject,
        branchName: string
      ) {
        const parentMergeBaseResult = yield* Effect.result(findParentMergeBase(projectPath, branchName));
        if (Result.isSuccess(parentMergeBaseResult)) return parentMergeBaseResult.success;
        const originMergeBaseResult = yield* Effect.result(
          worktreeInfraService.findNearestMergeBase(projectPath, branchName, [
            `${GIT_COMMAND.ORIGIN_BRANCH_PREFIX}${branchName}`
          ])
        );

        return Result.getOrElse(originMergeBaseResult, () => branchName);
      });

      // A session from before baseBranchName was stored, or in a worktree Aggregor didn't make, counts from the project's branch.
      const findWorktreeBaseBranchName = Effect.fn("SessionService.findWorktreeBaseBranchName")(function* (
        session: SessionEntity
      ) {
        return session.baseBranchName === undefined
          ? yield* worktreeInfraService.readBranchName(session.projectPath)
          : session.baseBranchName;
      });

      const findSessionBase = Effect.fn("SessionService.findSessionBase")(function* (session: SessionEntity) {
        if (session.worktreePath !== undefined) return yield* findWorktreeBaseBranchName(session);
        const checkedOutBranchName = yield* worktreeInfraService.readBranchName(session.projectPath);

        return yield* findRootBranchBase(session.projectPath, checkedOutBranchName);
      });

      const readSessionDiffStats = Effect.fn("SessionService.readSessionDiffStats")(function* (session: SessionEntity) {
        const countedFolderPath = yield* findCountedFolderPath(session);
        const sessionBase = yield* findSessionBase(session);

        return yield* worktreeInfraService.readDiffStats(countedFolderPath, sessionBase);
      });

      const findNearestBase = Effect.fn("SessionService.findNearestBase")(function* (
        worktreePath: ProjectPathValueObject,
        branchName: string,
        worktreeBaseBranchName: string
      ) {
        const parentBranchName = yield* worktreeInfraService.findParentBranchName(worktreePath, branchName);
        if (parentBranchName === worktreeBaseBranchName) return worktreeBaseBranchName;

        return yield* worktreeInfraService.findNearestMergeBase(worktreePath, branchName, [
          parentBranchName,
          worktreeBaseBranchName
        ]);
      });

      // A branch git has no parent for, or whose parent is gone, counts from the worktree's base.
      const findWorktreeBranchBase = Effect.fn("SessionService.findWorktreeBranchBase")(function* (
        worktreePath: ProjectPathValueObject,
        branchName: string,
        worktreeBaseBranchName: string
      ) {
        const nearestBaseResult = yield* Effect.result(
          findNearestBase(worktreePath, branchName, worktreeBaseBranchName)
        );

        return Result.getOrElse(nearestBaseResult, () => worktreeBaseBranchName);
      });

      const findBranchBase = Effect.fn("SessionService.findBranchBase")(function* (
        session: SessionEntity,
        branchName: string
      ) {
        if (session.worktreePath === undefined) return yield* findRootBranchBase(session.projectPath, branchName);
        const worktreeBaseBranchName = yield* findWorktreeBaseBranchName(session);

        return yield* findWorktreeBranchBase(session.worktreePath, branchName, worktreeBaseBranchName);
      });

      const readSessionBranchDiffStats = Effect.fn("SessionService.readSessionBranchDiffStats")(function* (
        session: SessionEntity,
        branchName: string
      ) {
        const countedFolderPath = yield* findCountedFolderPath(session);
        const branchBase = yield* findBranchBase(session, branchName);

        return yield* worktreeInfraService.readBranchDiffStats(countedFolderPath, branchName, branchBase);
      });

      // The row already counts from the worktree's base, and for a root session from the checked-out branch's own.
      const findParentDiffStatsField = Effect.fn("SessionService.findParentDiffStatsField")(function* (
        session: SessionEntity,
        branchName: string
      ) {
        const worktreePath = yield* findSessionWorktreePath(session);
        const worktreeBaseBranchName = yield* findWorktreeBaseBranchName(session);
        const branchBase = yield* findWorktreeBranchBase(worktreePath, branchName, worktreeBaseBranchName);
        if (branchBase === worktreeBaseBranchName) return yield* SessionServiceErrors.SessionDiffNotCountedError.make();

        return {diffStats: yield* worktreeInfraService.readDiffStats(worktreePath, branchBase)};
      });

      const findSessionPullRequestLookup = Effect.fn("SessionService.findSessionPullRequestLookup")(function* (
        session: SessionEntity
      ) {
        if (session.pullRequestNumber !== undefined) {
          const linkedPullRequestLookup: PullRequestLookup = {
            folderPath: session.workingFolderPath,
            pullRequestReference: {
              _tag: PULL_REQUEST_REFERENCE_TAGS.PULL_REQUEST_NUMBER,
              pullRequestNumber: session.pullRequestNumber
            }
          };

          return linkedPullRequestLookup;
        }
        const branchPullRequestLookup: PullRequestLookup = {
          folderPath: session.workingFolderPath,
          pullRequestReference: {
            _tag: PULL_REQUEST_REFERENCE_TAGS.BRANCH_NAME,
            branchName: yield* worktreeInfraService.readBranchName(session.workingFolderPath)
          }
        };

        return branchPullRequestLookup;
      });

      const findPullRequestField = Effect.fn("SessionService.findPullRequestField")(function* (
        pullRequestLookup: PullRequestLookup
      ) {
        const pullRequestResult = yield* Effect.result(gitHubInfraService.findPullRequest(pullRequestLookup));

        return Result.match(pullRequestResult, {
          onFailure: (pullRequestError) =>
            Match.valueTags(pullRequestError, {
              PullRequestLookupFailedError: (lookupFailedError) => ({
                pullRequestLookupProblem: lookupFailedError.reason
              }),
              PullRequestNotFoundError: () => ({})
            }),
          onSuccess: (pullRequest) => ({
            pullRequest: SessionPullRequestDtoSchema.make({
              number: pullRequest.number,
              stack:
                pullRequest.stack === undefined ? undefined : SessionPullRequestStackDtoSchema.make(pullRequest.stack),
              state: pullRequest.state,
              title: pullRequest.title
            })
          })
        });
      });

      const findSessionPullRequestFields = Effect.fn("SessionService.findSessionPullRequestFields")(
        function* (session: SessionEntity) {
          const pullRequestLookup = yield* findSessionPullRequestLookup(session);

          return yield* findPullRequestField(pullRequestLookup);
        },
        Effect.orElseSucceed(() => ({}))
      );

      const findSessionDiffStatsField = Effect.fn("SessionService.findSessionDiffStatsField")(function* (
        session: SessionEntity
      ) {
        const diffStatsResult = yield* Effect.result(readSessionDiffStats(session));

        return Result.match(diffStatsResult, {onFailure: () => ({}), onSuccess: (diffStats) => ({diffStats})});
      });

      const readWorktreeBranchName = Effect.fn("SessionService.readWorktreeBranchName")(function* (
        session: SessionEntity
      ) {
        const worktreePath = yield* findSessionWorktreePath(session);

        return yield* worktreeInfraService.readBranchName(worktreePath);
      });

      const findSessionFolderFields = Effect.fn("SessionService.findSessionFolderFields")(function* (
        session: SessionEntity
      ) {
        const branchNameResult = yield* Effect.result(readWorktreeBranchName(session));

        return {
          ...(yield* findSessionDiffStatsField(session)),
          ...Result.match(branchNameResult, {onFailure: () => ({}), onSuccess: (branchName) => ({branchName})})
        };
      });

      const listSessionBranchNames = Effect.fn("SessionService.listSessionBranchNames")(function* (
        session: SessionEntity
      ) {
        const checkedOutBranchName = yield* worktreeInfraService.readBranchName(session.workingFolderPath);
        const sessionStartedAt = yield* entityIdDomainService.getEntityIdCreatedAt(session.id);
        const visitedBranchNamesResult = yield* Effect.result(
          worktreeInfraService.listVisitedBranchNames(session.workingFolderPath, sessionStartedAt)
        );
        const sessionBranchNames: SessionBranchNames = {
          branchNames: Array.dedupe([...Result.getOrElse(visitedBranchNamesResult, () => []), checkedOutBranchName]),
          checkedOutBranchName
        };

        return sessionBranchNames;
      });

      // As GitHub, from origin's copy of the base, which a push moves; a base never pushed counts from the local one.
      const readPullRequestDiffStats = Effect.fn("SessionService.readPullRequestDiffStats")(function* (
        checkoutPath: ProjectPathValueObject,
        branchName: string,
        pullRequestBaseBranchName: string
      ) {
        const originBaseDiffStatsResult = yield* Effect.result(
          worktreeInfraService.readBranchDiffStats(
            checkoutPath,
            branchName,
            `${GIT_COMMAND.ORIGIN_BRANCH_PREFIX}${pullRequestBaseBranchName}`
          )
        );
        if (Result.isSuccess(originBaseDiffStatsResult)) return originBaseDiffStatsResult.success;

        return yield* worktreeInfraService.readBranchDiffStats(checkoutPath, branchName, pullRequestBaseBranchName);
      });

      // Fails while the branch has no pull request, whose counts then come from its own base.
      const findPullRequestDiffStatsField = Effect.fn("SessionService.findPullRequestDiffStatsField")(function* (
        session: SessionEntity,
        branchName: string,
        pullRequestLookup: PullRequestLookup
      ) {
        const countedFolderPath = yield* findCountedFolderPath(session);
        const pullRequest = yield* gitHubInfraService.findPullRequest(pullRequestLookup);
        const diffStatsResult = yield* Effect.result(
          readPullRequestDiffStats(countedFolderPath, branchName, pullRequest.baseBranchName)
        );

        return Result.match(diffStatsResult, {onFailure: () => ({}), onSuccess: (diffStats) => ({diffStats})});
      });

      const findBranchDiffStatsField = Effect.fn("SessionService.findBranchDiffStatsField")(function* (
        session: SessionEntity,
        branchName: string,
        pullRequestLookup: PullRequestLookup
      ) {
        const pullRequestDiffStatsFieldResult = yield* Effect.result(
          findPullRequestDiffStatsField(session, branchName, pullRequestLookup)
        );
        if (Result.isSuccess(pullRequestDiffStatsFieldResult)) return pullRequestDiffStatsFieldResult.success;
        const diffStatsResult = yield* Effect.result(readSessionBranchDiffStats(session, branchName));

        return Result.match(diffStatsResult, {onFailure: () => ({}), onSuccess: (diffStats) => ({diffStats})});
      });

      const makeOtherSessionBranch = Effect.fn("SessionService.makeOtherSessionBranch")(function* (
        session: SessionEntity,
        branchName: string
      ) {
        const pullRequestLookup: PullRequestLookup = {
          folderPath: session.workingFolderPath,
          pullRequestReference: {_tag: PULL_REQUEST_REFERENCE_TAGS.BRANCH_NAME, branchName}
        };

        return SessionBranchDtoSchema.make({
          ...(yield* findPullRequestField(pullRequestLookup)),
          ...(yield* findBranchDiffStatsField(session, branchName, pullRequestLookup)),
          branchName,
          isCheckedOut: false
        });
      });

      // Until it has a pull request, the checked-out branch counts its uncommitted edits too.
      const makeCheckedOutSessionBranch = Effect.fn("SessionService.makeCheckedOutSessionBranch")(function* (
        session: SessionEntity,
        branchName: string,
        checkedOutBranchFields: CheckedOutBranchFields
      ) {
        const checkedOutBranch = SessionBranchDtoSchema.make({
          ...checkedOutBranchFields,
          branchName,
          isCheckedOut: true
        });
        const pullRequestLookupResult = yield* Effect.result(findSessionPullRequestLookup(session));
        if (Result.isFailure(pullRequestLookupResult)) return checkedOutBranch;
        const pullRequestDiffStatsFieldResult = yield* Effect.result(
          findPullRequestDiffStatsField(session, branchName, pullRequestLookupResult.success)
        );
        if (Result.isSuccess(pullRequestDiffStatsFieldResult))
          return SessionBranchDtoSchema.make({
            ...Struct.omit(checkedOutBranch, ["diffStats"]),
            ...pullRequestDiffStatsFieldResult.success
          });
        const parentDiffStatsFieldResult = yield* Effect.result(findParentDiffStatsField(session, branchName));

        return SessionBranchDtoSchema.make({
          ...checkedOutBranch,
          ...Result.getOrElse(parentDiffStatsFieldResult, () => ({}))
        });
      });

      // The checked-out branch shows the row's pull request, so the linked one when there is one.
      const findSessionBranches = Effect.fn("SessionService.findSessionBranches")(
        function* (session: SessionEntity, checkedOutBranchFields: CheckedOutBranchFields) {
          const sessionBranchNames = yield* listSessionBranchNames(session);

          return yield* Effect.forEach(
            sessionBranchNames.branchNames,
            (branchName) =>
              branchName === sessionBranchNames.checkedOutBranchName
                ? makeCheckedOutSessionBranch(session, branchName, checkedOutBranchFields)
                : makeOtherSessionBranch(session, branchName),
            {concurrency: "unbounded"}
          );
        },
        Effect.orElseSucceed(() => [])
      );

      const findSessionGitFields = Effect.fn("SessionService.findSessionGitFields")(function* (session: SessionEntity) {
        const folderFields = yield* findSessionFolderFields(session);
        const pullRequestFields = yield* findSessionPullRequestFields(session);

        return {
          ...folderFields,
          ...pullRequestFields,
          branches: yield* findSessionBranches(session, {...folderFields, ...pullRequestFields})
        };
      });

      const findSessionPullRequestLookups = Effect.fn("SessionService.findSessionPullRequestLookups")(function* (
        session: SessionEntity
      ) {
        const sessionPullRequestLookupResult = yield* Effect.result(findSessionPullRequestLookup(session));
        const sessionPullRequestLookups: readonly PullRequestLookup[] = Result.match(sessionPullRequestLookupResult, {
          onFailure: () => [],
          onSuccess: (sessionPullRequestLookup) => [sessionPullRequestLookup]
        });
        const sessionBranchNamesResult = yield* Effect.result(listSessionBranchNames(session));
        if (Result.isFailure(sessionBranchNamesResult)) return sessionPullRequestLookups;
        const sessionBranchNames = sessionBranchNamesResult.success;
        const otherBranchNames = Array.filter(
          sessionBranchNames.branchNames,
          (branchName) => branchName !== sessionBranchNames.checkedOutBranchName
        );

        return [
          ...sessionPullRequestLookups,
          ...Array.map(otherBranchNames, (branchName): PullRequestLookup => ({
            folderPath: session.workingFolderPath,
            pullRequestReference: {_tag: PULL_REQUEST_REFERENCE_TAGS.BRANCH_NAME, branchName}
          }))
        ];
      });

      const findAgentConversationIdField = Effect.fn("SessionService.findAgentConversationIdField")(function* (
        sessionAgent: AgentEntity,
        session: SessionEntity
      ) {
        const agentConversationIdResult = yield* Effect.result(
          sessionDomainService.getAgentConversationId(sessionAgent, session)
        );

        return Result.match(agentConversationIdResult, {
          onFailure: () => ({}),
          onSuccess: (agentConversationId) => ({agentConversationId})
        });
      });

      const findSessionAgentFields = Effect.fn("SessionService.findSessionAgentFields")(
        function* (session: SessionEntity) {
          const sessionAgent = yield* findSessionAgent(session);

          return {
            ...(yield* findAgentConversationIdField(sessionAgent, session)),
            agentName: sessionAgent.name,
            icon: sessionAgent.icon
          };
        },
        Effect.orElseSucceed(() => ({}))
      );

      const makeSessionReviewCommentDto = Effect.fn("SessionService.makeSessionReviewCommentDto")(function* (
        reviewComment: ReviewCommentEntity,
        workingFolderPath: ProjectPathValueObject
      ) {
        const [firstBodyLine] = String.split(SESSION_REVIEW_COMMENT_PREVIEW.BODY_LINE_BREAK)(reviewComment.body);

        return SessionReviewCommentDtoSchema.make({
          endLine: reviewComment.endLine,
          relativeFilePath: yield* reviewCommentDomainService.findRelativeFilePath(reviewComment, workingFolderPath),
          reviewCommentId: reviewComment.id,
          startLine: reviewComment.startLine,
          textPreview: firstBodyLine
        });
      });

      const findSessionReviewCommentFields = Effect.fn("SessionService.findSessionReviewCommentFields")(function* (
        session: SessionEntity
      ) {
        if (session.lifecycle === SESSION_LIFECYCLES.ARCHIVED) return {pendingReviewComments: []};
        const pendingReviewComments = yield* reviewCommentBaseService.findEntities({});
        const sessionReviewComments = yield* reviewCommentDomainService.findReviewCommentsInFolder(
          pendingReviewComments,
          session.workingFolderPath
        );

        return {
          pendingReviewComments: yield* Effect.forEach(
            sessionReviewComments,
            (sessionReviewComment) => makeSessionReviewCommentDto(sessionReviewComment, session.workingFolderPath),
            {concurrency: "unbounded"}
          )
        };
      });

      const isStoredSessionWaitingOnUser = Effect.fn("SessionService.isStoredSessionWaitingOnUser")(function* (
        storedSession: SessionEntity
      ) {
        const sessionStatus = yield* findSessionStatus(storedSession);

        return yield* sessionDomainService.isSessionWaitingOnUser(sessionStatus.status);
      });

      const makeSessionTask = Effect.fn("SessionService.makeSessionTask")(function* (agentTask: AgentTaskValueObject) {
        return SessionTaskDtoSchema.make({
          displayName: agentTask.title === undefined ? agentTask.taskId : agentTask.title,
          kind: yield* agentTaskDomainService.getAgentTaskKind(agentTask.taskId),
          state: agentTask.state,
          statusMessage: agentTask.message,
          statusProgress: agentTask.progress,
          taskId: agentTask.taskId
        });
      });

      const makeSessionTasks = Effect.fn("SessionService.makeSessionTasks")(function* (session: SessionEntity) {
        const sessionTasks = yield* sessionDomainService.getSessionTasks(session);

        return yield* Effect.forEach(sessionTasks, makeSessionTask, {concurrency: "unbounded"});
      });

      const makeSessionListItem = Effect.fn("SessionService.makeSessionListItem")(function* (
        session: SessionEntity,
        sessionMoves: SessionMoves
      ) {
        const sessionStatus = yield* findSessionStatus(session);
        const status = sessionStatus.status;
        const isTurnRunning = yield* sessionDomainService.isSessionTurnRunning(status);

        return SessionListItemDtoSchema.make({
          ...sessionMoves,
          ...(yield* findSessionAgentFields(session)),
          ...(yield* findSessionGitFields(session)),
          ...(yield* findSessionReviewCommentFields(session)),
          displayName: session.displayName,
          isAgentRunning: sessionStatus.isAgentRunning,
          isArchived: session.lifecycle === SESSION_LIFECYCLES.ARCHIVED,
          isPullRequestLinked: session.pullRequestNumber !== undefined,
          name: session.name,
          projectName: path.basename(session.projectPath),
          projectPath: session.projectPath,
          sessionId: session.id,
          status,
          statusKind: status === SESSION_STATUSES.BLOCKED ? session.statusKind : undefined,
          statusMessage: sessionStatus.isAgentRunning ? session.statusMessage : undefined,
          statusProgress: isTurnRunning ? session.statusProgress : undefined,
          tasks: sessionStatus.isAgentRunning ? yield* makeSessionTasks(session) : [],
          worktreePath: session.worktreePath
        });
      });

      const getSessionListItem = Effect.fn("SessionService.getSessionListItem")(function* (
        request: GetSessionListItemRequestDto
      ) {
        const session = yield* findSession(request.sessionId);
        const projectSessions = yield* sessionBaseService.findEntities({projectId: session.projectId});

        const sessionMoves = yield* findSessionMoves(session, projectSessions);

        return yield* makeSessionListItem(session, sessionMoves);
      });

      const findSessionListFilter = Effect.fn("SessionService.findSessionListFilter")(function* (
        projectPath: ProjectPathValueObject,
        lifecycle: SessionLifecycleValueObject
      ) {
        const storedProjects = yield* projectBaseService.findEntities({path: projectPath});
        const storedProject = yield* Array.head(storedProjects).pipe(
          Result.fromOption(() => SessionServiceErrors.ProjectNotStoredError.make()),
          Effect.fromResult
        );
        const sessionListFilter: SessionListFilter = {lifecycle, projectId: storedProject.id};

        return sessionListFilter;
      });

      const findProjectSessions = Effect.fn("SessionService.findProjectSessions")(
        function* (projectPath: ProjectPathValueObject, lifecycle: SessionLifecycleValueObject) {
          const sessionListFilter = yield* findSessionListFilter(projectPath, lifecycle);

          return yield* sessionBaseService.findEntities(sessionListFilter);
        },
        Effect.catchTag("ProjectNotStoredError", () => Effect.succeed([]))
      );

      const findListedSessions = Effect.fn("SessionService.findListedSessions")(function* (
        lifecycle: SessionLifecycleValueObject
      ) {
        const projectListItems = yield* projectService.listProjects;
        const listedProjectPaths = new Set(Array.map(projectListItems, (projectListItem) => projectListItem.path));
        const sessions = yield* sessionBaseService.findEntities({lifecycle});

        return Array.filter(sessions, (session) => listedProjectPaths.has(session.projectPath));
      });

      const findProjectWorktrees = Effect.fn("SessionService.findProjectWorktrees")(
        function* (projectListItem: ProjectListItemDto, lifecycle: SessionLifecycleValueObject) {
          if (lifecycle === SESSION_LIFECYCLES.ARCHIVED)
            return yield* SessionServiceErrors.ProjectWorktreesNotListedError.make();
          const projectWorktrees = yield* worktreeInfraService.listWorktrees(projectListItem.path);

          return {
            worktrees: Array.map(projectWorktrees, (projectWorktree) =>
              WorktreeListItemDtoSchema.make({
                branchName: projectWorktree.branchName,
                worktreePath: projectWorktree.worktreePath
              })
            ),
            worktreesRootPath: yield* worktreeInfraService.findWorktreesRootPath(
              projectListItem.settings.worktreeFolder
            )
          };
        },
        Effect.orElseSucceed(() => ({}))
      );

      const loadSessionPages = Effect.fn("SessionService.loadSessionPages")(function* (
        sessionListFilter: SessionListFilter,
        shownPageCount: number
      ) {
        let sessionPage = yield* sessionBaseService.findEntityPage(sessionListFilter, {
          pageSize: SESSION_PAGES.PAGE_SIZE
        });
        for (let pageNumber = 1; pageNumber < shownPageCount; pageNumber += 1) {
          const nextCursor = sessionPage.pagination.nextCursor;
          if (nextCursor === undefined) break;
          const nextPage = yield* sessionBaseService.findEntityPage(sessionListFilter, {
            afterCursor: nextCursor,
            pageSize: SESSION_PAGES.PAGE_SIZE
          });
          sessionPage = {entities: [...sessionPage.entities, ...nextPage.entities], pagination: nextPage.pagination};
        }

        return sessionPage;
      });

      const countHiddenWaitingSessions = Effect.fn("SessionService.countHiddenWaitingSessions")(function* (
        sessionListFilter: SessionListFilter,
        shownSessions: readonly SessionEntity[]
      ) {
        const shownSessionIds = new Set(Array.map(shownSessions, (shownSession) => shownSession.id));
        const listSessions = yield* sessionBaseService.findEntities(sessionListFilter);
        const hiddenSessions = Array.filter(listSessions, (listSession) => !shownSessionIds.has(listSession.id));
        const hiddenWaitingSessions = yield* Effect.filter(hiddenSessions, isStoredSessionWaitingOnUser);

        return hiddenWaitingSessions.length;
      });

      const makePagedSessionListItems = Effect.fn("SessionService.makePagedSessionListItems")(function* (
        sessionPage: EntityPage<SessionEntity>
      ) {
        return yield* Effect.forEach(
          sessionPage.entities,
          (shownSession, shownIndex) =>
            makeSessionListItem(shownSession, {
              canMoveDown: shownIndex < sessionPage.entities.length - 1 || sessionPage.pagination.hasNextPage,
              canMoveUp: shownIndex > 0
            }),
          {concurrency: "unbounded"}
        );
      });

      const findProjectSessionPage = Effect.fn("SessionService.findProjectSessionPage")(
        function* (
          projectPath: ProjectPathValueObject,
          lifecycle: SessionLifecycleValueObject,
          shownPageCount: number
        ) {
          const sessionListFilter = yield* findSessionListFilter(projectPath, lifecycle);
          const sessionPage = yield* loadSessionPages(sessionListFilter, shownPageCount);
          const hiddenWaitingCount = yield* countHiddenWaitingSessions(sessionListFilter, sessionPage.entities);

          return {
            sessionListItems: yield* makePagedSessionListItems(sessionPage),
            sessionPage: SessionPageDtoSchema.make({
              hiddenSessionCount: sessionPage.pagination.remainingCount,
              hiddenWaitingCount,
              totalSessionCount: sessionPage.pagination.totalCount
            })
          };
        },
        Effect.catchTag("ProjectNotStoredError", () =>
          Effect.succeed({
            sessionListItems: [],
            sessionPage: SessionPageDtoSchema.make({hiddenSessionCount: 0, hiddenWaitingCount: 0, totalSessionCount: 0})
          })
        )
      );

      const makeProjectSessions = Effect.fn("SessionService.makeProjectSessions")(function* (
        projectListItem: ProjectListItemDto,
        lifecycle: SessionLifecycleValueObject,
        shownPageCount: number
      ) {
        const projectSessionPage = yield* findProjectSessionPage(projectListItem.path, lifecycle, shownPageCount);

        return ProjectSessionsDtoSchema.make({
          ...(yield* findProjectWorktrees(projectListItem, lifecycle)),
          projectListItem,
          sessionListItems: projectSessionPage.sessionListItems,
          sessionPage: projectSessionPage.sessionPage
        });
      });

      const findShownPageCount = Effect.fn("SessionService.findShownPageCount")(function* (
        request: ListProjectSessionsRequestDto,
        projectPath: ProjectPathValueObject
      ) {
        const shownPageCount = request.shownPageCounts[projectPath];

        return shownPageCount === undefined ? SESSION_PAGES.FIRST_PAGE_COUNT : shownPageCount;
      });

      const getProjectSessions = Effect.fn("SessionService.getProjectSessions")(function* (
        request: GetProjectSessionsRequestDto
      ) {
        const projectListItem = yield* projectService.findProjectListItem(request.projectPath);

        return yield* makeProjectSessions(projectListItem, SESSION_LIFECYCLES.ONGOING, request.shownPageCount);
      });

      const listProjectsWithArchivedSessions = Effect.fn("SessionService.listProjectsWithArchivedSessions")(function* (
        request: ListProjectSessionsRequestDto
      ) {
        const projectListItems = yield* projectService.listProjects;
        const projectsWithArchivedSessions = yield* Effect.forEach(
          projectListItems,
          (projectListItem) =>
            Effect.flatMap(findShownPageCount(request, projectListItem.path), (shownPageCount) =>
              makeProjectSessions(projectListItem, SESSION_LIFECYCLES.ARCHIVED, shownPageCount)
            ),
          {concurrency: SESSION_PAGES.PROJECT_READ_CONCURRENCY}
        );

        return Array.filter(
          projectsWithArchivedSessions,
          (projectWithArchivedSessions) => projectWithArchivedSessions.sessionPage.totalSessionCount > 0
        );
      });

      const archiveProjectSessions = Effect.fn("SessionService.archiveProjectSessions")(
        function* (request: ArchiveProjectSessionsRequestDto) {
          const projectSessions = yield* findProjectSessions(request.projectPath, SESSION_LIFECYCLES.ONGOING);
          yield* archiveSessions(projectSessions);
        },
        Effect.catchTag("EntityNotFoundError", () => Effect.void)
      );

      const archiveOngoingSessions = Effect.fn("SessionService.archiveOngoingSessions")(
        function* () {
          const listedSessions = yield* findListedSessions(SESSION_LIFECYCLES.ONGOING);
          yield* archiveSessions(listedSessions);
        },
        Effect.catchTag("EntityNotFoundError", () => Effect.void)
      );

      const stopSessionAgent = Effect.fn("SessionService.stopSessionAgent")(
        function* (request: StopSessionAgentRequestDto) {
          const session = yield* findSession(request.sessionId);
          yield* stopRunningAgents([session]);
        },
        Effect.catchTag("SessionNotFoundError", () => Effect.void)
      );

      const stopProjectSessionAgents = Effect.fn("SessionService.stopProjectSessionAgents")(function* (
        request: StopProjectSessionAgentsRequestDto
      ) {
        const projectSessions = yield* findProjectSessions(request.projectPath, SESSION_LIFECYCLES.ONGOING);
        yield* stopRunningAgents(projectSessions);
      });

      const stopArchivedProjectSessionAgents = Effect.fn("SessionService.stopArchivedProjectSessionAgents")(function* (
        request: StopArchivedProjectSessionAgentsRequestDto
      ) {
        const projectSessions = yield* findProjectSessions(request.projectPath, SESSION_LIFECYCLES.ARCHIVED);
        yield* stopRunningAgents(projectSessions);
      });

      const stopOngoingSessionAgents = Effect.fn("SessionService.stopOngoingSessionAgents")(function* () {
        const listedSessions = yield* findListedSessions(SESSION_LIFECYCLES.ONGOING);
        yield* stopRunningAgents(listedSessions);
      });

      const stopArchivedSessionAgents = Effect.fn("SessionService.stopArchivedSessionAgents")(function* () {
        const listedSessions = yield* findListedSessions(SESSION_LIFECYCLES.ARCHIVED);
        yield* stopRunningAgents(listedSessions);
      });

      const makeSessionWaitingOnUser = Effect.fn("SessionService.makeSessionWaitingOnUser")(function* (
        waitingSession: SessionEntity
      ) {
        const sessionStatus = yield* findSessionStatus(waitingSession);

        return SessionWaitingOnUserDtoSchema.make({
          displayName: waitingSession.displayName,
          isArchived: waitingSession.lifecycle === SESSION_LIFECYCLES.ARCHIVED,
          status: sessionStatus.status
        });
      });

      const listSessionsWaitingOnUser = Effect.fn("SessionService.listSessionsWaitingOnUser")(function* () {
        const storedSessions = yield* sessionBaseService.findEntities({});
        const waitingSessions = yield* Effect.filter(storedSessions, isStoredSessionWaitingOnUser);

        return yield* Effect.forEach(waitingSessions, makeSessionWaitingOnUser, {concurrency: "unbounded"});
      });

      const makeSessionListChangesForPullRequest = Effect.fn("SessionService.makeSessionListChangesForPullRequest")(
        function* (folderPath: ProjectPathValueObject) {
          const sessions = yield* sessionBaseService.findEntities({});
          const folderSessions = Array.filter(sessions, (session) => session.workingFolderPath === folderPath);

          return Array.map(folderSessions, (folderSession) =>
            SessionListChangeDtoSchema.cases.SessionChanged.make({sessionId: folderSession.id})
          );
        },
        Effect.catch((databaseError) =>
          Effect.as(Effect.logWarning("Could not find the rows to redraw", databaseError), [])
        )
      );

      const makeSessionListChangesForReviewComment = Effect.fn("SessionService.makeSessionListChangesForReviewComment")(
        function* (reviewComment: ReviewCommentEntity) {
          const ongoingSessions = yield* sessionBaseService.findEntities({lifecycle: SESSION_LIFECYCLES.ONGOING});
          const folderSessions = yield* Effect.filter(ongoingSessions, (ongoingSession) =>
            Effect.map(
              reviewCommentDomainService.findReviewCommentsInFolder([reviewComment], ongoingSession.workingFolderPath),
              (folderReviewComments) => folderReviewComments.length > 0
            )
          );

          return Array.map(folderSessions, (folderSession) =>
            SessionListChangeDtoSchema.cases.SessionChanged.make({sessionId: folderSession.id})
          );
        },
        Effect.catch((databaseError) =>
          Effect.as(Effect.logWarning("Could not find the rows to redraw", databaseError), [])
        )
      );

      const readListedProjectsKey = Effect.fn("SessionService.readListedProjectsKey")(function* () {
        const projectListItems = yield* projectService.listProjects;

        return Array.join(
          Array.map(projectListItems, (projectListItem) => `${projectListItem.path}\n${projectListItem.name}`),
          "\n"
        );
      });

      // Showing another session's folder changes the workspace's folders but lists the same projects; a failed read passes.
      const watchProjectListChanges = Effect.fn("SessionService.watchProjectListChanges")(function* () {
        const listedProjectsKeyResults = Stream.concat(
          readListedProjectsKey().pipe(Effect.result, Stream.fromEffect),
          Stream.mapEffect(workspaceInfraService.workspaceFolderChanges, () => Effect.result(readListedProjectsKey()))
        );
        const changedKeyResults = Stream.changesWith(
          listedProjectsKeyResults,
          (previousKeyResult, nextKeyResult) =>
            Result.isSuccess(previousKeyResult) &&
            Result.isSuccess(nextKeyResult) &&
            previousKeyResult.success === nextKeyResult.success
        );

        return projectRepository.entityChanges.pipe(
          Stream.merge(Stream.drop(changedKeyResults, 1)),
          Stream.as(SessionListChangeDtoSchema.cases.ProjectListChanged.make({}))
        );
      });

      const watchSessionListChanges = Effect.fn("SessionService.watchSessionListChanges")(function* () {
        const projectListChanges = yield* watchProjectListChanges();
        const sessionListChangeSources: readonly Stream.Stream<SessionListChangeDto>[] = [
          projectListChanges,
          Stream.map(sessionRepository.entityChanges, (sessionChange) =>
            sessionChange.kind === ENTITY_CHANGE_KINDS.UPDATED
              ? SessionListChangeDtoSchema.cases.SessionChanged.make({sessionId: sessionChange.entity.id})
              : SessionListChangeDtoSchema.cases.ProjectSessionsChanged.make({
                  projectPath: sessionChange.entity.projectPath
                })
          ),
          Stream.map(tmuxInfraService.startedOrStoppedSessionIds, (sessionId) =>
            SessionListChangeDtoSchema.cases.SessionChanged.make({sessionId})
          ),
          Stream.flatMap(gitHubInfraService.pullRequestChangedFolderPaths, (folderPath) =>
            Stream.fromIterableEffect(makeSessionListChangesForPullRequest(folderPath))
          ),
          reviewCommentRepository.entityChanges.pipe(
            Stream.flatMap((reviewCommentChange) =>
              Stream.fromIterableEffect(makeSessionListChangesForReviewComment(reviewCommentChange.entity))
            )
          )
        ];

        return Stream.mergeAll(sessionListChangeSources, {concurrency: "unbounded"});
      });

      const watchViewedSessionIds = Effect.fn("SessionService.watchViewedSessionIds")(function* () {
        return terminalInfraService.viewedSessionId.pipe(
          SubscriptionRef.changes,
          Stream.filterMap((viewedSessionIdResult) => viewedSessionIdResult)
        );
      });

      const findViewedSessionId = Effect.fn("SessionService.findViewedSessionId")(function* () {
        const viewedSessionIdResult = yield* SubscriptionRef.get(terminalInfraService.viewedSessionId);

        return yield* Effect.fromResult(viewedSessionIdResult);
      });

      const findSessionTitleToSave = Effect.fn("SessionService.findSessionTitleToSave")(function* (
        session: SessionEntity
      ) {
        const sessionAgent = yield* agentRepository.findById(session.agentId);

        return yield* sessionDomainService.getSessionTitleToSave(
          session,
          sessionAgent,
          path.basename(session.projectPath)
        );
      });

      const renameBranchAfterTitle = Effect.fn("SessionService.renameBranchAfterTitle")(
        function* (worktreePath: ProjectPathValueObject, sessionTitle: string) {
          const branchName = yield* worktreeInfraService.readBranchName(worktreePath);
          const hasFirstName = yield* worktreeDomainService.hasWorktreeBranchFirstName(
            branchName,
            path.basename(worktreePath)
          );
          if (!hasFirstName || (yield* worktreeInfraService.hasUpstream(worktreePath))) return;
          const titledBranchName = yield* worktreeDomainService.getTitledBranchName(sessionTitle);
          const freeBranchName = yield* worktreeInfraService.findFreeBranchName(worktreePath, titledBranchName);

          yield* worktreeInfraService.renameBranch(worktreePath, freeBranchName);
        },
        Effect.catch((renameError) =>
          Effect.logWarning("Could not name the session's branch after its title", renameError)
        )
      );

      // The branch goes first, so one redraw shows both.
      const saveSessionTitle = Effect.fn("SessionService.saveSessionTitle")(
        function* (session: SessionEntity, sessionTitle: string) {
          if (session.worktreePath !== undefined) yield* renameBranchAfterTitle(session.worktreePath, sessionTitle);
          yield* sessionBaseService.updateEntity(session.id, {name: sessionTitle});
        },
        Effect.catchTag("EntityNotFoundError", () => Effect.void),
        Effect.catch((writeError) => Effect.logWarning("Could not save the session's title", writeError))
      );

      const startSessionTitleSync = Effect.fn("SessionService.startSessionTitleSync")(function* () {
        const writtenSessions = sessionRepository.entityChanges.pipe(
          Stream.filter((sessionChange) => sessionChange.kind !== ENTITY_CHANGE_KINDS.REMOVED),
          Stream.map((sessionChange) => sessionChange.entity)
        );

        yield* streamListenerUtils.startStreamListener(writtenSessions, (writtenSession) =>
          findSessionTitleToSave(writtenSession).pipe(
            Effect.result,
            Effect.withTracerEnabled(false),
            Effect.flatMap((titleResult) =>
              Result.match(titleResult, {
                onFailure: () => Effect.void,
                onSuccess: (sessionTitle) => saveSessionTitle(writtenSession, sessionTitle)
              })
            )
          )
        );
      });

      const nameSessionTab = Effect.fn("SessionService.nameSessionTab")(
        function* (writtenOrActivatedSession: EntityIdValueObject | SessionEntity) {
          const session = Predicate.isString(writtenOrActivatedSession)
            ? yield* findSession(writtenOrActivatedSession)
            : writtenOrActivatedSession;

          yield* terminalInfraService.nameActiveSessionTab(session.id, session.displayName);
        },
        Effect.catchTag("SessionNotFoundError", () => Effect.void),
        Effect.catch((readError) => Effect.logWarning("Could not name the session's tab", readError))
      );

      // VS Code renames only the active terminal, so a tab out of front takes a new name when it next comes to the front.
      const startSessionTabNameSync = Effect.fn("SessionService.startSessionTabNameSync")(function* () {
        const writtenSessions = sessionRepository.entityChanges.pipe(
          Stream.filter((sessionChange) => sessionChange.kind !== ENTITY_CHANGE_KINDS.REMOVED),
          Stream.map((sessionChange) => sessionChange.entity)
        );
        const writtenOrActivatedSessions = Stream.merge(writtenSessions, terminalInfraService.activatedSessionIds);

        yield* streamListenerUtils.startStreamListener(writtenOrActivatedSessions, (writtenOrActivatedSession) =>
          Effect.withTracerEnabled(nameSessionTab(writtenOrActivatedSession), false)
        );
      });

      const recordViewedAt = Effect.fn("SessionService.recordViewedAt")(
        function* (sessionId: EntityIdValueObject) {
          const viewedAt = yield* DateTime.now;
          yield* sessionBaseService.updateEntity(sessionId, {viewedAt});
        },
        Effect.catchTag("EntityNotFoundError", () => Effect.void),
        Effect.catch((writeError) => Effect.logWarning("Could not record when the session was in view", writeError))
      );

      // Both sessions get viewedAt, so a turn that ended before then counts as seen, in every window and after a restart.
      const startViewedAtSync = Effect.fn("SessionService.startViewedAtSync")(function* () {
        const enteringAndLeavingSessionIds = Stream.mapAccum(
          SubscriptionRef.changes(terminalInfraService.viewedSessionId),
          (): EntityIdValueObject | undefined => undefined,
          (leavingSessionId, viewedSessionIdResult) => {
            const enteringSessionId = Result.getOrUndefined(viewedSessionIdResult);

            return [
              enteringSessionId,
              Array.filter([leavingSessionId, enteringSessionId], Predicate.isNotUndefined)
            ] as const;
          }
        );

        yield* streamListenerUtils.startStreamListener(enteringAndLeavingSessionIds, recordViewedAt);
      });

      const markSessionsRunning = Effect.fn("SessionService.markSessionsRunning")(
        function* (runningSessionIds: ReadonlySet<EntityIdValueObject>) {
          const storedSessions = yield* sessionBaseService.findEntities({});
          const newlyRunningSessions = Array.filter(
            storedSessions,
            (storedSession) =>
              runningSessionIds.has(storedSession.id) && storedSession.runState !== SESSION_RUN_STATES.RUNNING
          );

          yield* Effect.forEach(
            newlyRunningSessions,
            (newlyRunningSession) =>
              sessionBaseService.updateEntity(newlyRunningSession.id, {runState: SESSION_RUN_STATES.RUNNING}),
            {concurrency: "unbounded"}
          );
        },
        Effect.catch((databaseError) => Effect.logWarning("Could not mark the running sessions", databaseError))
      );

      const clearStoppedRunStates = Effect.fn("SessionService.clearStoppedRunStates")(
        function* () {
          const runningSessionIds = yield* SubscriptionRef.get(tmuxInfraService.runningSessionIds);
          const sessionsSeenRunning = yield* sessionBaseService.findEntities({runState: SESSION_RUN_STATES.RUNNING});
          const stoppedSessions = Array.filter(
            sessionsSeenRunning,
            (sessionSeenRunning) => !runningSessionIds.has(sessionSeenRunning.id)
          );

          yield* Effect.forEach(
            stoppedSessions,
            (stoppedSession) => sessionBaseService.updateEntity(stoppedSession.id, {runState: undefined}),
            {concurrency: "unbounded"}
          );
        },
        Effect.catch((databaseError) => Effect.logWarning("Could not clear the stopped sessions' marks", databaseError))
      );

      // With no agent running as the window starts, the tmux server went away with them, as when the computer restarts.
      const markInterruptedSessions = Effect.fn("SessionService.markInterruptedSessions")(
        function* (runningSessionIds: ReadonlySet<EntityIdValueObject>) {
          if (runningSessionIds.size > 0) return;
          const sessionsSeenRunning = yield* sessionBaseService.findEntities({runState: SESSION_RUN_STATES.RUNNING});

          yield* Effect.forEach(
            sessionsSeenRunning,
            (sessionSeenRunning) =>
              sessionBaseService.updateEntity(sessionSeenRunning.id, {runState: SESSION_RUN_STATES.INTERRUPTED}),
            {concurrency: "unbounded"}
          );
        },
        Effect.catch((databaseError) => Effect.logWarning("Could not mark the interrupted sessions", databaseError))
      );

      // aggregor-pty writes exited however its agent ends, a shutdown included, so the mark comes from what tmux runs.
      const startRunStateSync = Effect.fn("SessionService.startRunStateSync")(function* () {
        const runningSessionIdChanges = SubscriptionRef.changes(tmuxInfraService.runningSessionIds);
        const startRunningSessionIds = yield* SubscriptionRef.get(tmuxInfraService.runningSessionIds);
        yield* markInterruptedSessions(startRunningSessionIds);

        yield* streamListenerUtils.startStreamListener(runningSessionIdChanges, markSessionsRunning);
        yield* streamListenerUtils.startStreamListener(
          Stream.debounce(runningSessionIdChanges, SESSION_RUN_STATE.STOP_SETTLE_INTERVAL),
          () => clearStoppedRunStates()
        );
      });

      return {
        archiveOngoingSessions: archiveOngoingSessions(),
        archiveProjectSessions,
        archiveSession,
        changeSessionWorkingTree,
        createSession,
        findSession,
        findSessionPullRequestLookup,
        findSessionPullRequestLookups,
        findViewedSessionId: findViewedSessionId(),
        getProjectSessions,
        getSessionListItem,
        listProjectsWithArchivedSessions,
        listSessionsWaitingOnUser: listSessionsWaitingOnUser(),
        moveSessionDown,
        moveSessionUp,
        openSession,
        removeSession,
        renameSession,
        renameSessionBranch,
        startRunStateSync: startRunStateSync(),
        startSessionTabNameSync: startSessionTabNameSync(),
        startSessionTitleSync: startSessionTitleSync(),
        startViewedAtSync: startViewedAtSync(),
        stopArchivedProjectSessionAgents,
        stopArchivedSessionAgents: stopArchivedSessionAgents(),
        stopOngoingSessionAgents: stopOngoingSessionAgents(),
        stopProjectSessionAgents,
        stopSessionAgent,
        syncSessionTabsWithTmux: syncSessionTabsWithTmux(),
        unarchiveSession,
        unlinkSessionWorktree,
        watchSessionListChanges: watchSessionListChanges(),
        watchViewedSessionIds: watchViewedSessionIds()
      };
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(
    Layer.provide([AgentService.layer, BaseService.layer, ProjectService.layer, WorktreeService.layer])
  );
}
