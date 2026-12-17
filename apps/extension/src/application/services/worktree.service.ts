import {Array, Context, Effect, Layer, PubSub, Result, Schema, Stream, String} from "effect";
import {Path} from "effect/Path";

import {WorktreeDomainService} from "@/domainServices/worktree.domainService.ts";
import {ProjectBranchesDtoSchema, ProjectLeftoversDtoSchema} from "@/dtos/worktree.dto.ts";
import {IProjectRepository} from "@/entities/project/project.repository.interface.ts";
import {ISessionRepository} from "@/entities/session/session.repository.interface.ts";
import {ITmuxInfraService} from "@/interfaces/tmux.infraService.interface.ts";
import {IWorkspaceInfraService} from "@/interfaces/workspace.infraService.interface.ts";
import {IWorktreeInfraService} from "@/interfaces/worktree.infraService.interface.ts";
import {BaseService} from "@/services/base.service.ts";
import {ProjectService} from "@/services/project.service.ts";
import {SESSION_LIFECYCLES} from "@/valueObjects/sessionLifecycle.valueObject.ts";
import {GIT_COMMAND} from "@pkg/constants/src/git.constant.ts";
import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";

import type {ProjectListItemDto} from "@/dtos/project.dto.ts";
import type {
  CleanUpProjectLeftoversRequestDto,
  ListProjectBranchesRequestDto,
  ListProjectLeftoversRequestDto
} from "@/dtos/worktree.dto.ts";
import type {SessionEntity} from "@/entities/session/session.entity.ts";
import type {GitWorktree, WorktreeBranch} from "@/interfaces/worktree.infraService.interface.ts";
import type {EntityIdValueObject} from "@/valueObjects/entityId.valueObject.ts";
import type {ProjectPathValueObject} from "@/valueObjects/projectPath.valueObject.ts";

interface ProjectLeftovers {
  readonly leftoverBranches: readonly WorktreeBranch[];
  readonly leftoverWorktrees: readonly GitWorktree[];
}

export class WorktreeServiceErrors extends TaggedErrors({
  LeftoversKeptError: {keptNames: Schema.Array(Schema.String)},
  SessionWithoutWorktreeError: {}
}) {}

export class WorktreeService extends Context.Service<WorktreeService>()(
  "aggregor-app/application/services/worktree.service/WorktreeService",
  {
    make: Effect.fn("WorktreeService.make")(function* () {
      const projectRepository = yield* IProjectRepository;
      const sessionRepository = yield* ISessionRepository;
      const tmuxInfraService = yield* ITmuxInfraService;
      const workspaceInfraService = yield* IWorkspaceInfraService;
      const worktreeInfraService = yield* IWorktreeInfraService;
      const path = yield* Path;
      const projectService = yield* ProjectService;
      const worktreeDomainService = yield* WorktreeDomainService;
      const baseService = yield* BaseService;
      const projectBaseService = yield* baseService.makeForRepository(projectRepository);
      const sessionBaseService = yield* baseService.makeForRepository(sessionRepository);
      const unfetchedBaseBranchNames = yield* PubSub.unbounded<string>();

      const findUsedWorktreePaths = Effect.fn("WorktreeService.findUsedWorktreePaths")(function* (
        runningSessionIds: ReadonlySet<EntityIdValueObject>
      ) {
        const storedSessions = yield* sessionBaseService.findEntities({});
        const usingSessions = Array.filter(
          storedSessions,
          (storedSession) =>
            storedSession.lifecycle === SESSION_LIFECYCLES.ONGOING || runningSessionIds.has(storedSession.id)
        );

        return new Set<string | undefined>(Array.map(usingSessions, (usingSession) => usingSession.worktreePath));
      });

      const findLeftoverWorktrees = Effect.fn("WorktreeService.findLeftoverWorktrees")(function* (
        projectListItem: ProjectListItemDto,
        runningSessionIds: ReadonlySet<EntityIdValueObject>,
        projectWorktrees: readonly GitWorktree[]
      ) {
        const usedWorktreePaths = yield* findUsedWorktreePaths(runningSessionIds);
        const unusedWorktrees = Array.filter(
          projectWorktrees,
          (projectWorktree) => !usedWorktreePaths.has(projectWorktree.worktreePath)
        );

        return yield* Effect.filter(unusedWorktrees, (unusedWorktree) =>
          worktreeInfraService.isMadeByAggregor(unusedWorktree.worktreePath, projectListItem.settings.worktreeFolder)
        );
      });

      const isLeftoverBranch = Effect.fn("WorktreeService.isLeftoverBranch")(function* (
        localBranch: WorktreeBranch,
        leftoverWorktreePaths: ReadonlySet<string>,
        cleanUpBaseBranch: string
      ) {
        if (localBranch.branchName === cleanUpBaseBranch) return false;
        if (yield* worktreeDomainService.isWorktreeBranchName(localBranch.branchName))
          return localBranch.worktreePath === "" || leftoverWorktreePaths.has(localBranch.worktreePath);

        return localBranch.isUpstreamGone && localBranch.worktreePath === "";
      });

      const findProjectLeftovers = Effect.fn("WorktreeService.findProjectLeftovers")(function* (
        projectListItem: ProjectListItemDto,
        runningSessionIds: ReadonlySet<EntityIdValueObject>,
        projectWorktrees: readonly GitWorktree[]
      ) {
        const leftoverWorktrees = yield* findLeftoverWorktrees(projectListItem, runningSessionIds, projectWorktrees);
        const leftoverWorktreePaths = new Set<string>(
          Array.map(leftoverWorktrees, (leftoverWorktree) => leftoverWorktree.worktreePath)
        );
        const localBranches = yield* worktreeInfraService.listLocalBranches(projectListItem.path);
        const projectLeftovers: ProjectLeftovers = {
          leftoverBranches: yield* Effect.filter(localBranches, (localBranch) =>
            isLeftoverBranch(localBranch, leftoverWorktreePaths, projectListItem.settings.cleanUpBaseBranch)
          ),
          leftoverWorktrees
        };

        return projectLeftovers;
      });

      const makeLeftoverWorktree = Effect.fn("WorktreeService.makeLeftoverWorktree")(function* (
        leftoverWorktree: GitWorktree
      ) {
        return {
          branchName: leftoverWorktree.branchName,
          hasChanges: yield* worktreeInfraService.hasChanges(leftoverWorktree.worktreePath),
          worktreeName: path.basename(leftoverWorktree.worktreePath),
          worktreePath: leftoverWorktree.worktreePath
        };
      });

      const makeLeftoverBranch = Effect.fn("WorktreeService.makeLeftoverBranch")(function* (
        projectPath: ProjectPathValueObject,
        leftoverBranch: WorktreeBranch,
        baseBranchName: string
      ) {
        const isInBaseBranch = yield* worktreeInfraService.isBranchMerged({
          baseBranchName,
          branchName: leftoverBranch.branchName,
          projectPath
        });

        return {branchName: leftoverBranch.branchName, isMerged: leftoverBranch.isUpstreamGone || isInBaseBranch};
      });

      const readProjectLeftovers = Effect.fn("WorktreeService.readProjectLeftovers")(function* (
        projectListItem: ProjectListItemDto,
        isPruningRemote: boolean
      ) {
        const runningSessionIds = yield* tmuxInfraService.refreshRunningSessionIds;
        const projectWorktrees = yield* worktreeInfraService.listWorktrees(projectListItem.path);
        const projectLeftovers = yield* findProjectLeftovers(projectListItem, runningSessionIds, projectWorktrees);
        const baseBranchName = projectListItem.settings.cleanUpBaseBranch;

        return ProjectLeftoversDtoSchema.make({
          baseBranchName,
          branches: yield* Effect.forEach(
            projectLeftovers.leftoverBranches,
            (leftoverBranch) => makeLeftoverBranch(projectListItem.path, leftoverBranch, baseBranchName),
            {concurrency: "unbounded"}
          ),
          isPruningRemote,
          projectPath: projectListItem.path,
          worktrees: yield* Effect.forEach(
            projectLeftovers.leftoverWorktrees,
            (leftoverWorktree) => makeLeftoverWorktree(leftoverWorktree),
            {concurrency: "unbounded"}
          )
        });
      });

      // Pruning marks the branches whose pull request merged and whose remote branch was deleted.
      const pruneAndReadProjectLeftovers = Effect.fn("WorktreeService.pruneAndReadProjectLeftovers")(function* (
        projectListItem: ProjectListItemDto
      ) {
        yield* worktreeInfraService.pruneRemote(projectListItem.path);

        return yield* readProjectLeftovers(projectListItem, false);
      });

      // The local refs show at once, then again once origin is pruned, so the dialog never waits on the network.
      const listProjectLeftovers = Effect.fn("WorktreeService.listProjectLeftovers")(function* (
        request: ListProjectLeftoversRequestDto
      ) {
        const projectListItem = yield* projectService.findProjectListItem(request.projectPath);

        return readProjectLeftovers(projectListItem, true).pipe(
          Stream.fromEffect,
          Stream.concat(Stream.fromEffect(pruneAndReadProjectLeftovers(projectListItem)))
        );
      });

      // A deleted worktree still shown would be listed as a project of its own, and saved as one on the next switch.
      const showProjectInPlaceOfWorktree = Effect.fn("WorktreeService.showProjectInPlaceOfWorktree")(function* (
        projectPath: ProjectPathValueObject,
        worktreePath: ProjectPathValueObject
      ) {
        const workspaceFolderProjects = yield* workspaceInfraService.listWorkspaceFolderProjects;
        const isWorktreeShown = Array.some(
          workspaceFolderProjects,
          (workspaceFolderProject) => workspaceFolderProject.path === worktreePath
        );
        yield* Effect.annotateCurrentSpan({isWorktreeShown});
        if (isWorktreeShown) yield* workspaceInfraService.showOnlyProjectFolder(projectPath, undefined);
      });

      const forgetRemovedWorktree = Effect.fn("WorktreeService.forgetRemovedWorktree")(function* (
        projectPath: ProjectPathValueObject,
        removedWorktree: GitWorktree
      ) {
        yield* tmuxInfraService.endFolderShell(removedWorktree.worktreePath);
        yield* showProjectInPlaceOfWorktree(projectPath, removedWorktree.worktreePath);
        const worktreeSessions = yield* sessionBaseService.findEntities({worktreePath: removedWorktree.worktreePath});
        yield* Effect.forEach(
          worktreeSessions,
          (worktreeSession) => sessionBaseService.removeEntity(worktreeSession.id),
          {concurrency: "unbounded"}
        );
      });

      // Git removes the worktrees side by side; the window's folder switch then runs one at a time.
      const removeLeftoverWorktrees = Effect.fn("WorktreeService.removeLeftoverWorktrees")(function* (
        projectPath: ProjectPathValueObject,
        chosenWorktrees: readonly GitWorktree[]
      ) {
        const removeResults = yield* Effect.forEach(
          chosenWorktrees,
          (chosenWorktree) =>
            Effect.result(worktreeInfraService.removeWorktree(projectPath, chosenWorktree.worktreePath)),
          {concurrency: "unbounded"}
        );
        const worktreeRemovals = Array.zip(chosenWorktrees, removeResults);
        yield* Effect.forEach(
          Array.filter(worktreeRemovals, ([, removeResult]) => Result.isSuccess(removeResult)),
          ([removedWorktree]) => forgetRemovedWorktree(projectPath, removedWorktree),
          {concurrency: "unbounded"}
        );

        return Array.map(
          Array.filter(worktreeRemovals, ([, removeResult]) => Result.isFailure(removeResult)),
          ([keptWorktree]) => path.basename(keptWorktree.worktreePath)
        );
      });

      const deleteLeftoverBranch = Effect.fn("WorktreeService.deleteLeftoverBranch")(
        function* (projectPath: ProjectPathValueObject, leftoverBranch: WorktreeBranch) {
          yield* worktreeInfraService.deleteBranch(projectPath, leftoverBranch.branchName);
          const keptNames: readonly string[] = [];

          return keptNames;
        },
        (effect, _projectPath, leftoverBranch) =>
          Effect.catchTag(effect, "BranchDeleteFailedError", () => Effect.succeed([leftoverBranch.branchName]))
      );

      // Git changes reach no change feed, so touching the project redraws its row and its worktrees.
      const redrawProject = Effect.fn("WorktreeService.redrawProject")(
        function* (projectPath: ProjectPathValueObject) {
          const storedProjects = yield* projectBaseService.findEntities({path: projectPath});
          yield* Effect.forEach(
            storedProjects,
            (storedProject) => projectBaseService.updateEntity(storedProject.id, {}),
            {concurrency: "unbounded"}
          );
        },
        Effect.catchTag("EntityNotFoundError", () => Effect.void)
      );

      // Worktrees go first, freeing their branches.
      const cleanUpProjectLeftovers = Effect.fn("WorktreeService.cleanUpProjectLeftovers")(
        function* (request: CleanUpProjectLeftoversRequestDto) {
          const projectListItem = yield* projectService.findProjectListItem(request.projectPath);
          const runningSessionIds = yield* tmuxInfraService.refreshRunningSessionIds;
          const projectWorktrees = yield* worktreeInfraService.listWorktrees(projectListItem.path);
          const projectLeftovers = yield* findProjectLeftovers(projectListItem, runningSessionIds, projectWorktrees);
          const chosenWorktrees = Array.filter(projectLeftovers.leftoverWorktrees, (leftoverWorktree) =>
            request.worktreePaths.includes(leftoverWorktree.worktreePath)
          );
          const chosenBranches = Array.filter(projectLeftovers.leftoverBranches, (leftoverBranch) =>
            request.branchNames.includes(leftoverBranch.branchName)
          );
          const keptWorktreeNames = yield* removeLeftoverWorktrees(projectListItem.path, chosenWorktrees);
          const keptBranchNames = yield* Effect.forEach(
            chosenBranches,
            (chosenBranch) => deleteLeftoverBranch(projectListItem.path, chosenBranch),
            {concurrency: "unbounded"}
          );
          yield* redrawProject(projectListItem.path);
          const keptNames = [...keptWorktreeNames, ...Array.flatten(keptBranchNames)];

          return yield* keptNames.length > 0
            ? Effect.fail(WorktreeServiceErrors.LeftoversKeptError.make({keptNames}))
            : Effect.void;
        },
        Effect.catchTag("ProjectNotListedError", () => Effect.void)
      );

      const removeSessionWorktree = Effect.fn("WorktreeService.removeSessionWorktree")(
        function* (session: SessionEntity) {
          const worktreePath = yield* Result.fromNullishOr(session.worktreePath, () =>
            WorktreeServiceErrors.SessionWithoutWorktreeError.make()
          ).pipe(Effect.fromResult);
          const worktreeSessions = yield* sessionBaseService.findEntities({worktreePath});
          if (Array.some(worktreeSessions, (worktreeSession) => worktreeSession.id !== session.id)) return;
          const sessionProject = yield* projectBaseService.findEntityById(session.projectId);
          if (!(yield* worktreeInfraService.isMadeByAggregor(worktreePath, sessionProject.settings.worktreeFolder)))
            return;

          yield* worktreeInfraService.removeWorktree(sessionProject.path, worktreePath);
          yield* tmuxInfraService.endFolderShell(worktreePath);
          yield* showProjectInPlaceOfWorktree(sessionProject.path, worktreePath);
        },
        Effect.catchTags({EntityNotFoundError: () => Effect.void, SessionWithoutWorktreeError: () => Effect.void})
      );

      const readProjectBranches = Effect.fn("WorktreeService.readProjectBranches")(function* (
        projectPath: ProjectPathValueObject,
        isFetchingRemote: boolean
      ) {
        const currentBranchNameResult = yield* Effect.result(worktreeInfraService.readBranchName(projectPath));
        const projectBranchNames = yield* worktreeInfraService.listBranchNames(projectPath);

        return ProjectBranchesDtoSchema.make({
          currentBranchName: Result.getOrUndefined(currentBranchNameResult),
          isFetchingRemote,
          localBranchNames: projectBranchNames.localBranchNames,
          projectPath,
          remoteBranchNames: projectBranchNames.remoteBranchNames
        });
      });

      const fetchProjectBranches = Effect.fn("WorktreeService.fetchProjectBranches")(function* (
        projectPath: ProjectPathValueObject
      ) {
        yield* worktreeInfraService.fetchRemote(projectPath);

        return yield* readProjectBranches(projectPath, false);
      });

      const listProjectBranches = Effect.fn("WorktreeService.listProjectBranches")(function* (
        request: ListProjectBranchesRequestDto
      ) {
        const projectListItem = yield* projectService.findProjectListItem(request.projectPath);

        return readProjectBranches(projectListItem.path, true).pipe(
          Stream.fromEffect,
          Stream.concat(Stream.fromEffect(fetchProjectBranches(projectListItem.path)))
        );
      });

      const fetchBaseBranch = Effect.fn("WorktreeService.fetchBaseBranch")(
        function* (projectPath: ProjectPathValueObject, branchName: string) {
          yield* worktreeInfraService.fetchBranch(projectPath, branchName);
        },
        (effect, _projectPath, branchName) =>
          Effect.catchTag(effect, "BranchFetchFailedError", () =>
            unfetchedBaseBranchNames.pipe(PubSub.publish(branchName), Effect.asVoid)
          )
      );

      // Origin's copy after fetching it, unless the local branch has commits origin lacks; one origin lacks stays local.
      const findLatestStartPoint = Effect.fn("WorktreeService.findLatestStartPoint")(function* (
        projectPath: ProjectPathValueObject,
        chosenBaseBranchName: string
      ) {
        const isRemoteChoice = String.startsWith(GIT_COMMAND.ORIGIN_BRANCH_PREFIX)(chosenBaseBranchName);
        const branchName = isRemoteChoice
          ? String.slice(GIT_COMMAND.ORIGIN_BRANCH_PREFIX.length)(chosenBaseBranchName)
          : chosenBaseBranchName;
        const remoteBranchName = `${GIT_COMMAND.ORIGIN_BRANCH_PREFIX}${branchName}`;
        if (!isRemoteChoice && !(yield* worktreeInfraService.hasRemoteBranch(projectPath, branchName)))
          return chosenBaseBranchName;
        yield* fetchBaseBranch(projectPath, branchName);
        if (isRemoteChoice) return remoteBranchName;
        const isLocalBranchBehind = yield* worktreeInfraService.isBranchMergedIntoReference(
          projectPath,
          branchName,
          remoteBranchName
        );
        yield* Effect.annotateCurrentSpan({isLocalBranchBehind});

        return isLocalBranchBehind ? remoteBranchName : branchName;
      });

      return {
        cleanUpProjectLeftovers,
        findLatestStartPoint,
        listProjectBranches,
        listProjectLeftovers,
        removeSessionWorktree,
        unfetchedBaseBranchNames: Stream.fromPubSub(unfetchedBaseBranchNames)
      };
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(
    Layer.provide([BaseService.layer, ProjectService.layer])
  );
}
