import {homedir} from "node:os";

import {NodeServices} from "@effect/platform-node";
import {Array, Cache, Context, DateTime, Duration, Effect, Exit, Layer, Result, Schema, Stream, String} from "effect";
import {FileSystem} from "effect/FileSystem";
import {sumAll} from "effect/Number";
import {Path} from "effect/Path";
import {ChildProcess} from "effect/process";
import {ChildProcessSpawner} from "effect/process/ChildProcessSpawner";

import {AggregorFolderUtils} from "@/infraUtils/aggregorFolder.utils.ts";
import {IWorktreeInfraService, IWorktreeInfraServiceErrors} from "@/interfaces/worktree.infraService.interface.ts";
import {ProjectPathValueObjectSchema} from "@/valueObjects/projectPath.valueObject.ts";
import {GIT_COMMAND, WORKTREES} from "@pkg/constants/src/git.constant.ts";
import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";

import type {
  BranchMergeCheck,
  CopyIncludedFilesRequest,
  CreateWorktreeRequest,
  GitWorktree,
  ListIncludedFilesRequest,
  ProjectBranchNames,
  WorktreeBranch,
  WorktreeDiffStats
} from "@/interfaces/worktree.infraService.interface.ts";
import type {ProjectPathValueObject} from "@/valueObjects/projectPath.valueObject.ts";

interface BranchCheckout {
  readonly branchName: string;
  readonly checkoutPath: ProjectPathValueObject;
}

interface CommitDiffReading {
  readonly baseCommitId: string;
  readonly branchCommitId: string;
  readonly checkoutPath: ProjectPathValueObject;
}

interface MergeBaseReading {
  readonly baseCommitIds: Array.NonEmptyReadonlyArray<string>;
  readonly branchCommitId: string;
  readonly checkoutPath: ProjectPathValueObject;
}

class WorktreeInfraServiceErrors extends TaggedErrors({
  GitCommandFailedError: {gitError: Schema.String}
}) {}

export class WorktreeInfraService extends Context.Service<WorktreeInfraService>()(
  "aggregor-app/infrastructure/services/git/worktree.infraService/WorktreeInfraService",
  {
    make: Effect.fn("WorktreeInfraService.make")(function* () {
      const aggregorFolderUtils = yield* AggregorFolderUtils;
      const childProcessSpawner = yield* ChildProcessSpawner;
      const fileSystem = yield* FileSystem;
      const path = yield* Path;
      const aggregorFolderPath = yield* aggregorFolderUtils.getAggregorFolderPath;

      const runGitCommand = Effect.fn("WorktreeInfraService.runGitCommand")(
        function* (repositoryPath: string, gitArguments: readonly string[]) {
          const gitProcess = yield* childProcessSpawner.spawn(
            ChildProcess.make(GIT_COMMAND.COMMAND, ["-C", repositoryPath, ...gitArguments], {
              env: GIT_COMMAND.ENVIRONMENT,
              extendEnv: true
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
          if (Number(exitCode) !== 0)
            return yield* WorktreeInfraServiceErrors.GitCommandFailedError.make({gitError: String.trim(errorOutput)});

          return standardOutput;
        },
        Effect.scoped,
        Effect.catchTag("PlatformError", (platformError) =>
          Effect.fail(WorktreeInfraServiceErrors.GitCommandFailedError.make({gitError: platformError.message}))
        )
      );

      const findLineValue = Effect.fn("WorktreeInfraService.findLineValue")(function* (
        blockLines: readonly string[],
        linePrefix: string
      ) {
        return Array.findFirst(blockLines, String.startsWith(linePrefix)).pipe(
          Result.fromOption(() => undefined),
          Result.map((blockLine) => String.slice(linePrefix.length)(blockLine))
        );
      });

      // `git worktree list --porcelain` gives a block per worktree, apart by a blank line; a detached one has no branch.
      const readWorktreeBlock = Effect.fn("WorktreeInfraService.readWorktreeBlock")(function* (porcelainBlock: string) {
        const blockLines = String.split("\n")(porcelainBlock);
        const worktreeLine = yield* findLineValue(blockLines, GIT_COMMAND.PORCELAIN_WORKTREE_PREFIX);
        const branchLine = yield* findLineValue(blockLines, GIT_COMMAND.PORCELAIN_BRANCH_PREFIX);
        const worktreePath = yield* Effect.fromResult(worktreeLine);
        const worktree: GitWorktree = {
          branchName: Result.getOrElse(branchLine, () => ""),
          worktreePath: ProjectPathValueObjectSchema.make(worktreePath)
        };

        return worktree;
      });

      const listWorktrees = Effect.fn("WorktreeInfraService.listWorktrees")(
        function* (projectPath: ProjectPathValueObject) {
          const porcelainOutput = yield* runGitCommand(projectPath, ["worktree", "list", "--porcelain"]);
          const porcelainBlocks = Array.filter(String.split("\n\n")(String.trim(porcelainOutput)), String.isNonEmpty);
          const worktrees = yield* Effect.forEach(
            porcelainBlocks,
            (porcelainBlock) => readWorktreeBlock(porcelainBlock),
            {concurrency: "unbounded"}
          );

          return Array.drop(worktrees, 1);
        },
        Effect.mapError(() => IWorktreeInfraServiceErrors.NotGitRepositoryError.make())
      );

      const expandHomeFolder = Effect.fn("WorktreeInfraService.expandHomeFolder")(function* (folderPath: string) {
        if (folderPath === "~" || String.startsWith("~/")(folderPath))
          return path.join(homedir(), String.slice(1)(folderPath));

        return folderPath;
      });

      const findWorktreesFolderPath = Effect.fn("WorktreeInfraService.findWorktreesFolderPath")(function* (
        createWorktreeRequest: CreateWorktreeRequest
      ) {
        if (createWorktreeRequest.worktreesFolderPath !== "")
          return yield* expandHomeFolder(createWorktreeRequest.worktreesFolderPath);

        return path.join(aggregorFolderPath, WORKTREES.FOLDER_NAME, createWorktreeRequest.worktreesFolderName);
      });

      const findWorktreesRootPath = Effect.fn("WorktreeInfraService.findWorktreesRootPath")(function* (
        worktreesFolderPath: string
      ) {
        if (worktreesFolderPath !== "") return yield* expandHomeFolder(worktreesFolderPath);

        return path.join(aggregorFolderPath, WORKTREES.FOLDER_NAME);
      });

      const isBranchTaken = Effect.fn("WorktreeInfraService.isBranchTaken")(function* (
        repositoryPath: string,
        branchName: string
      ) {
        const branchCheck = yield* Effect.result(
          runGitCommand(repositoryPath, [
            "rev-parse",
            "--verify",
            "--quiet",
            `${GIT_COMMAND.BRANCH_REF_PREFIX}${branchName}`
          ])
        );

        return Result.isSuccess(branchCheck);
      });

      const isNameTaken = Effect.fn("WorktreeInfraService.isNameTaken")(function* (
        projectPath: ProjectPathValueObject,
        worktree: GitWorktree
      ) {
        const isFolderTaken = yield* Effect.orElseSucceed(fileSystem.exists(worktree.worktreePath), () => true);
        const isTakenAsBranch = yield* isBranchTaken(projectPath, worktree.branchName);

        return isFolderTaken || isTakenAsBranch;
      });

      const findFreeBranchName = Effect.fn("WorktreeInfraService.findFreeBranchName")(function* (
        worktreePath: ProjectPathValueObject,
        branchName: string
      ) {
        const candidates = Array.map(Array.range(1, WORKTREES.MAX_NAME_SUFFIX), (suffix) =>
          suffix === 1 ? branchName : `${branchName}-${suffix}`
        );
        const freeBranchName = yield* Effect.findFirst(candidates, (candidate) =>
          Effect.map(isBranchTaken(worktreePath, candidate), (isTaken) => !isTaken)
        );

        return yield* freeBranchName.pipe(
          Result.fromOption(() =>
            IWorktreeInfraServiceErrors.BranchRenameFailedError.make({
              gitError: `${branchName} and its numbered names are taken`
            })
          ),
          Effect.fromResult
        );
      });

      const hasUpstream = Effect.fn("WorktreeInfraService.hasUpstream")(function* (
        worktreePath: ProjectPathValueObject
      ) {
        const upstreamCheck = yield* Effect.result(
          runGitCommand(worktreePath, ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}"])
        );

        return Result.isSuccess(upstreamCheck);
      });

      // Two small reads and no git process, since a session's row reads its branch on every redraw.
      const findGitDirectoryPath = Effect.fn("WorktreeInfraService.findGitDirectoryPath")(function* (
        checkoutPath: ProjectPathValueObject
      ) {
        const gitPath = path.join(checkoutPath, GIT_COMMAND.GIT_PATH_NAME);
        const gitPathInfo = yield* fileSystem.stat(gitPath);
        if (gitPathInfo.type === "Directory") return gitPath;
        const gitFile = yield* fileSystem.readFileString(gitPath);

        return path.resolve(
          checkoutPath,
          String.trim(String.replace(GIT_COMMAND.GITDIR_PREFIX, "")(String.trim(gitFile)))
        );
      });

      const readBranchName = Effect.fn("WorktreeInfraService.readBranchName")(
        function* (worktreePath: ProjectPathValueObject) {
          const gitDirectoryPath = yield* findGitDirectoryPath(worktreePath);
          const headFile = yield* fileSystem.readFileString(path.join(gitDirectoryPath, GIT_COMMAND.HEAD_FILE_NAME));
          const head = String.trim(headFile);

          return String.startsWith(GIT_COMMAND.HEAD_REF_PREFIX)(head)
            ? String.slice(GIT_COMMAND.HEAD_REF_PREFIX.length)(head)
            : String.slice(0, GIT_COMMAND.SHORT_HASH_LENGTH)(head);
        },
        Effect.mapError(() => IWorktreeInfraServiceErrors.NotGitRepositoryError.make())
      );

      const readFileStringOrEmpty = Effect.fn("WorktreeInfraService.readFileStringOrEmpty")(function* (
        filePath: string
      ) {
        return yield* Effect.orElseSucceed(fileSystem.readFileString(filePath), () => "");
      });

      const findCommonDirectoryPath = Effect.fn("WorktreeInfraService.findCommonDirectoryPath")(function* (
        gitDirectoryPath: string
      ) {
        const commonDirectoryFile = yield* readFileStringOrEmpty(
          path.join(gitDirectoryPath, GIT_COMMAND.COMMON_DIRECTORY_FILE_NAME)
        );
        const commonDirectoryRelativePath = String.trim(commonDirectoryFile);

        return commonDirectoryRelativePath === ""
          ? gitDirectoryPath
          : path.resolve(gitDirectoryPath, commonDirectoryRelativePath);
      });

      // A line is `<old> <new> <name> <email> <epoch seconds> <timezone>\t<message>`, and the name can hold spaces.
      const listHeadLogBranchNames = Effect.fn("WorktreeInfraService.listHeadLogBranchNames")(function* (
        headLog: string,
        visitedSinceSeconds: number
      ) {
        const loggedBranchNames = Array.flatMap(String.split(headLog, "\n"), (headLogLine) => {
          const [logHeader, logMessage = ""] = String.split(headLogLine, "\t");
          const epochSeconds = Number(String.split(logHeader, " ").at(-2));
          if (!Number.isFinite(epochSeconds) || epochSeconds < visitedSinceSeconds) return [];

          return Array.flatMap([GIT_COMMAND.LOG_CHECKOUT_PREFIX, GIT_COMMAND.LOG_RENAME_PREFIX], (branchMovePrefix) =>
            String.startsWith(branchMovePrefix)(logMessage)
              ? String.split(String.slice(branchMovePrefix.length)(logMessage), GIT_COMMAND.LOG_BRANCH_SEPARATOR)
              : []
          );
        });

        return Array.dedupe(
          Array.map(loggedBranchNames, (loggedBranchName) =>
            String.startsWith(GIT_COMMAND.BRANCH_REF_PREFIX)(loggedBranchName)
              ? String.slice(GIT_COMMAND.BRANCH_REF_PREFIX.length)(loggedBranchName)
              : loggedBranchName
          )
        );
      });

      // A loose ref must be a file, since refs/heads/stack is a folder while stack/x exists.
      const keepExistingBranchNames = Effect.fn("WorktreeInfraService.keepExistingBranchNames")(function* (
        commonDirectoryPath: string,
        branchNames: readonly string[]
      ) {
        const packedReferences = yield* readFileStringOrEmpty(
          path.join(commonDirectoryPath, GIT_COMMAND.PACKED_REFERENCES_FILE_NAME)
        );
        const packedReferenceNames = new Set(
          Array.map(String.split(packedReferences, "\n"), (packedReferenceLine) =>
            String.split(packedReferenceLine, " ").at(-1)
          )
        );

        return yield* Effect.filter(branchNames, (branchName) => {
          const branchReferenceName = `${GIT_COMMAND.BRANCH_REF_PREFIX}${branchName}`;

          return packedReferenceNames.has(branchReferenceName)
            ? Effect.succeed(true)
            : fileSystem.stat(path.join(commonDirectoryPath, branchReferenceName)).pipe(
                Effect.map((referenceInfo) => referenceInfo.type === "File"),
                Effect.orElseSucceed(() => false)
              );
        });
      });

      // No git process, since a session's row reads its branches on every redraw.
      const listVisitedBranchNames = Effect.fn("WorktreeInfraService.listVisitedBranchNames")(
        function* (checkoutPath: ProjectPathValueObject, visitedSince: DateTime.Utc) {
          const gitDirectoryPath = yield* findGitDirectoryPath(checkoutPath);
          const commonDirectoryPath = yield* findCommonDirectoryPath(gitDirectoryPath);
          const headLog = yield* readFileStringOrEmpty(path.join(gitDirectoryPath, GIT_COMMAND.HEAD_LOG_PATH));
          const visitedBranchNames = yield* listHeadLogBranchNames(headLog, DateTime.toEpochSeconds(visitedSince));

          return yield* keepExistingBranchNames(commonDirectoryPath, visitedBranchNames);
        },
        Effect.mapError(() => IWorktreeInfraServiceErrors.NotGitRepositoryError.make())
      );

      const renameBranch = Effect.fn("WorktreeInfraService.renameBranch")(
        function* (worktreePath: ProjectPathValueObject, branchName: string) {
          yield* runGitCommand(worktreePath, ["branch", "-m", branchName]);
        },
        Effect.catchTag("GitCommandFailedError", (gitCommandFailed) =>
          Effect.fail(IWorktreeInfraServiceErrors.BranchRenameFailedError.make({gitError: gitCommandFailed.gitError}))
        )
      );

      const findFreeWorktree = Effect.fn("WorktreeInfraService.findFreeWorktree")(function* (
        createWorktreeRequest: CreateWorktreeRequest,
        worktreesFolderPath: string
      ) {
        const suffixes = Array.range(1, WORKTREES.MAX_NAME_SUFFIX);
        const candidates = Array.map(suffixes, (suffix): GitWorktree => {
          const nameSuffix = suffix === 1 ? "" : `-${suffix}`;

          return {
            branchName: `${createWorktreeRequest.branchName}${nameSuffix}`,
            worktreePath: ProjectPathValueObjectSchema.make(
              path.join(worktreesFolderPath, `${createWorktreeRequest.worktreeName}${nameSuffix}`)
            )
          };
        });

        const freeCandidate = yield* Effect.findFirst(candidates, (candidate) =>
          Effect.map(isNameTaken(createWorktreeRequest.projectPath, candidate), (isTaken) => !isTaken)
        );

        return yield* freeCandidate.pipe(
          Result.fromOption(() =>
            WorktreeInfraServiceErrors.GitCommandFailedError.make({
              gitError: `${createWorktreeRequest.branchName} and its numbered names are taken`
            })
          ),
          Effect.fromResult
        );
      });

      const createWorktree = Effect.fn("WorktreeInfraService.createWorktree")(
        function* (createWorktreeRequest: CreateWorktreeRequest) {
          const worktreesFolderPath = yield* findWorktreesFolderPath(createWorktreeRequest);
          const freeWorktree = yield* findFreeWorktree(createWorktreeRequest, worktreesFolderPath);
          yield* runGitCommand(createWorktreeRequest.projectPath, [
            "worktree",
            "add",
            // Else a start point on origin becomes the new branch's upstream, and a pull or push there reaches it.
            "--no-track",
            "-b",
            freeWorktree.branchName,
            freeWorktree.worktreePath,
            createWorktreeRequest.startPoint
          ]);

          return freeWorktree;
        },
        Effect.catchTag("GitCommandFailedError", (gitCommandFailed) =>
          Effect.fail(IWorktreeInfraServiceErrors.WorktreeCreateFailedError.make({gitError: gitCommandFailed.gitError}))
        )
      );

      const copyIncludedFile = Effect.fn("WorktreeInfraService.copyIncludedFile")(function* (
        copyIncludedFilesRequest: CopyIncludedFilesRequest,
        relativeFilePath: string
      ) {
        const copiedFilePath = path.join(copyIncludedFilesRequest.worktreePath, relativeFilePath);
        yield* fileSystem.makeDirectory(path.dirname(copiedFilePath), {
          recursive: true
        });
        yield* fileSystem.copyFile(path.join(copyIncludedFilesRequest.projectPath, relativeFilePath), copiedFilePath);
      });

      // git matches the patterns as .gitignore does, so `.env*` finds every .env file in the project, at any depth.
      const listIncludedFiles = Effect.fn("WorktreeInfraService.listIncludedFiles")(
        function* (listIncludedFilesRequest: ListIncludedFilesRequest) {
          const includeFilePath = path.join(listIncludedFilesRequest.projectPath, WORKTREES.INCLUDE_FILE);
          const hasIncludeFile = yield* fileSystem.exists(includeFilePath);
          const excludeArguments = hasIncludeFile
            ? [`--exclude-from=${includeFilePath}`]
            : Array.map(listIncludedFilesRequest.filePatterns, (filePattern) => `--exclude=${filePattern}`);
          if (excludeArguments.length === 0) return [];
          const includedFilesOutput = yield* runGitCommand(listIncludedFilesRequest.projectPath, [
            "ls-files",
            "--others",
            "--ignored",
            ...excludeArguments
          ]);

          return Array.filter(String.split("\n")(includedFilesOutput), String.isNonEmpty);
        },
        Effect.mapError((cause) => IWorktreeInfraServiceErrors.IncludedFilesListFailedError.make({cause}))
      );

      const copyIncludedFiles = Effect.fn("WorktreeInfraService.copyIncludedFiles")(
        function* (copyIncludedFilesRequest: CopyIncludedFilesRequest) {
          yield* Effect.forEach(
            copyIncludedFilesRequest.includedFilePaths,
            (includedFilePath) => copyIncludedFile(copyIncludedFilesRequest, includedFilePath),
            {concurrency: "unbounded"}
          );
        },
        Effect.catch((copyError) => Effect.logWarning("Could not copy the included files into the worktree", copyError))
      );

      const isMadeByAggregor = Effect.fn("WorktreeInfraService.isMadeByAggregor")(function* (
        worktreePath: ProjectPathValueObject,
        worktreesFolderPath: string
      ) {
        const settingsFolderPath = worktreesFolderPath === "" ? "" : yield* expandHomeFolder(worktreesFolderPath);
        const madeFolderPaths = [
          path.join(aggregorFolderPath, WORKTREES.FOLDER_NAME),
          ...(settingsFolderPath === "" ? [] : [settingsFolderPath])
        ];

        return Array.some(madeFolderPaths, (madeFolderPath) => {
          const relativePath = path.relative(madeFolderPath, worktreePath);

          return relativePath !== "" && !String.startsWith("..")(relativePath) && !path.isAbsolute(relativePath);
        });
      });

      const hasChanges = Effect.fn("WorktreeInfraService.hasChanges")(function* (worktreePath: ProjectPathValueObject) {
        const statusResult = yield* Effect.result(runGitCommand(worktreePath, ["status", "--porcelain"]));

        return Result.match(statusResult, {
          onFailure: () => true,
          onSuccess: (statusOutput) => String.trim(statusOutput) !== ""
        });
      });

      // shortcut: reads, then removes, so a worktree added in between goes too; use rmdir once Effect's FileSystem has one.
      const removeEmptyProjectFolder = Effect.fn("WorktreeInfraService.removeEmptyProjectFolder")(
        function* (worktreePath: ProjectPathValueObject) {
          const projectFolderPath = path.dirname(worktreePath);
          const worktreesRootPath = path.join(aggregorFolderPath, WORKTREES.FOLDER_NAME);
          // A project's own worktree folder setting names the user's folder, which stays.
          if (path.dirname(projectFolderPath) !== worktreesRootPath) return;
          const remainingNames = yield* fileSystem.readDirectory(projectFolderPath);
          if (remainingNames.length > 0) return;

          yield* fileSystem.remove(projectFolderPath, {recursive: true});
        },
        Effect.ignore({log: "Debug", message: "Could not remove the project's empty worktrees folder"})
      );

      const removeWorktree = Effect.fn("WorktreeInfraService.removeWorktree")(
        function* (projectPath: ProjectPathValueObject, worktreePath: ProjectPathValueObject) {
          const isFolderThere = yield* Effect.orElseSucceed(fileSystem.exists(worktreePath), () => true);
          if (isFolderThere && (yield* hasChanges(worktreePath)))
            return yield* IWorktreeInfraServiceErrors.WorktreeHasChangesError.make({worktreePath});
          yield* runGitCommand(
            projectPath,
            isFolderThere ? ["worktree", "remove", worktreePath] : ["worktree", "prune"]
          );

          return yield* removeEmptyProjectFolder(worktreePath);
        },
        Effect.catchTag("GitCommandFailedError", (gitCommandFailed) =>
          Effect.fail(IWorktreeInfraServiceErrors.WorktreeRemoveFailedError.make({gitError: gitCommandFailed.gitError}))
        )
      );

      const parseWorktreeBranch = Effect.fn("WorktreeInfraService.parseWorktreeBranch")(function* (
        referenceLine: string
      ) {
        const [branchName, upstreamTrack = "", worktreePath = ""] = String.split("\t")(referenceLine);
        const worktreeBranch: WorktreeBranch = {
          branchName,
          isUpstreamGone: String.includes("gone")(upstreamTrack),
          worktreePath
        };

        return worktreeBranch;
      });

      const listLocalBranches = Effect.fn("WorktreeInfraService.listLocalBranches")(
        function* (projectPath: ProjectPathValueObject) {
          const referenceOutput = yield* runGitCommand(projectPath, [
            "for-each-ref",
            "--format=%(refname:short)%09%(upstream:track)%09%(worktreepath)",
            GIT_COMMAND.BRANCH_REF_PREFIX
          ]);
          const referenceLines = Array.filter(String.split("\n")(referenceOutput), String.isNonEmpty);

          return yield* Effect.forEach(referenceLines, (referenceLine) => parseWorktreeBranch(referenceLine), {
            concurrency: "unbounded"
          });
        },
        Effect.mapError(() => IWorktreeInfraServiceErrors.NotGitRepositoryError.make())
      );

      // origin/HEAD is a symbolic ref to origin's default branch, which is listed on its own.
      const listReferenceNames = Effect.fn("WorktreeInfraService.listReferenceNames")(function* (
        projectPath: ProjectPathValueObject,
        referencePrefix: string
      ) {
        const referenceOutput = yield* runGitCommand(projectPath, [
          "for-each-ref",
          "--format=%(refname:short)%09%(symref)",
          referencePrefix
        ]);
        const referenceLines = Array.filter(String.split("\n")(referenceOutput), String.isNonEmpty);
        const branchReferenceLines = Array.filter(referenceLines, (referenceLine) =>
          String.endsWith("\t")(referenceLine)
        );

        return Array.map(branchReferenceLines, (branchReferenceLine) => String.trim(branchReferenceLine));
      });

      const listBranchNames = Effect.fn("WorktreeInfraService.listBranchNames")(
        function* (projectPath: ProjectPathValueObject) {
          const projectBranchNames: ProjectBranchNames = {
            localBranchNames: yield* listReferenceNames(projectPath, GIT_COMMAND.BRANCH_REF_PREFIX),
            remoteBranchNames: yield* listReferenceNames(projectPath, GIT_COMMAND.REMOTE_BRANCH_REF_PREFIX)
          };

          return projectBranchNames;
        },
        Effect.mapError(() => IWorktreeInfraServiceErrors.NotGitRepositoryError.make())
      );

      // A rename keeps the branch's log, whose first rename line names the branch it was created as.
      const findCreatedBranchName = Effect.fn("WorktreeInfraService.findCreatedBranchName")(function* (
        branchLog: string,
        branchName: string
      ) {
        const [, renamedBranch = ""] = String.split(
          branchLog,
          `\t${GIT_COMMAND.LOG_RENAME_PREFIX}${GIT_COMMAND.BRANCH_REF_PREFIX}`
        );
        if (renamedBranch === "") return branchName;

        return String.split(renamedBranch, GIT_COMMAND.LOG_BRANCH_SEPARATOR)[0];
      });

      // Creating a branch and moving onto it is one git process, so both logs carry the same time.
      const findCheckoutParentName = Effect.fn("WorktreeInfraService.findCheckoutParentName")(function* (
        headLog: string,
        creationTime: string,
        createdBranchName: string
      ) {
        const checkoutStart = `${creationTime}\t${GIT_COMMAND.LOG_CHECKOUT_PREFIX}`;
        const checkoutEnd = `${GIT_COMMAND.LOG_BRANCH_SEPARATOR}${createdBranchName}`;
        const checkoutLine = yield* Array.findFirst(
          String.split(headLog, "\n"),
          (headLogLine) => String.includes(checkoutStart)(headLogLine) && String.endsWith(checkoutEnd)(headLogLine)
        ).pipe(
          Result.fromOption(() => IWorktreeInfraServiceErrors.ParentBranchNotFoundError.make()),
          Effect.fromResult
        );
        const [, checkoutMove = ""] = String.split(checkoutLine, checkoutStart);

        return String.slice(0, -checkoutEnd.length)(checkoutMove);
      });

      const readRecordedParentName = Effect.fn("WorktreeInfraService.readRecordedParentName")(function* (
        branchCheckout: BranchCheckout
      ) {
        const gitDirectoryPath = yield* findGitDirectoryPath(branchCheckout.checkoutPath);
        const commonDirectoryPath = yield* findCommonDirectoryPath(gitDirectoryPath);
        const branchLog = yield* fileSystem.readFileString(
          path.join(commonDirectoryPath, GIT_COMMAND.BRANCH_LOGS_PATH, branchCheckout.branchName)
        );
        const [creationHeader, creationMessage = ""] = String.split(String.split(branchLog, "\n")[0], "\t");
        if (!String.startsWith(GIT_COMMAND.BRANCH_LOG_CREATED_PREFIX)(creationMessage))
          return yield* IWorktreeInfraServiceErrors.ParentBranchNotFoundError.make();
        const startPoint = String.slice(GIT_COMMAND.BRANCH_LOG_CREATED_PREFIX.length)(creationMessage);
        const createdBranchName = yield* findCreatedBranchName(branchLog, branchCheckout.branchName);
        if (startPoint !== GIT_COMMAND.HEAD_START_POINT)
          return {createdBranchName, parentName: String.replace(GIT_COMMAND.REMOTE_REF_PREFIX, "")(startPoint)};
        const headLog = yield* fileSystem.readFileString(path.join(gitDirectoryPath, GIT_COMMAND.HEAD_LOG_PATH));
        const creationTime = Array.lastNonEmpty(String.split(creationHeader, "> "));

        return {
          createdBranchName,
          parentName: yield* findCheckoutParentName(headLog, creationTime, createdBranchName)
        };
      });

      // A start point such as HEAD~2 or FETCH_HEAD means another commit by now, so only a branch counts as a parent.
      const readParentBranchName = Effect.fn("WorktreeInfraService.readParentBranchName")(
        function* (branchCheckout: BranchCheckout) {
          const recordedParent = yield* readRecordedParentName(branchCheckout);
          const projectBranchNames = yield* listBranchNames(branchCheckout.checkoutPath);
          const isBranch = Array.contains(
            [...projectBranchNames.localBranchNames, ...projectBranchNames.remoteBranchNames],
            recordedParent.parentName
          );
          const isOwnRemoteCopy =
            recordedParent.parentName === `${GIT_COMMAND.ORIGIN_BRANCH_PREFIX}${recordedParent.createdBranchName}`;
          if (!isBranch || isOwnRemoteCopy) return yield* IWorktreeInfraServiceErrors.ParentBranchNotFoundError.make();

          return recordedParent.parentName;
        },
        Effect.mapError(() => IWorktreeInfraServiceErrors.ParentBranchNotFoundError.make())
      );

      // Where a branch was cut never changes, so each branch's logs are read once per window.
      const parentBranchNames = yield* Cache.make({
        capacity: GIT_COMMAND.PARENT_BRANCH_CACHE_CAPACITY,
        lookup: readParentBranchName
      });

      const findParentBranchName = Effect.fn("WorktreeInfraService.findParentBranchName")(function* (
        checkoutPath: ProjectPathValueObject,
        branchName: string
      ) {
        return yield* Cache.get(parentBranchNames, {branchName, checkoutPath});
      });

      // A branch's name listed in refs/heads wins over refs/remotes, as in git, so the local ones are set last.
      const readBranchCommitIds = Effect.fn("WorktreeInfraService.readBranchCommitIds")(function* (
        checkoutPath: ProjectPathValueObject
      ) {
        const referenceOutput = yield* runGitCommand(checkoutPath, [
          "for-each-ref",
          "--sort=-refname",
          "--format=%(refname:lstrip=2)%09%(objectname)",
          GIT_COMMAND.BRANCH_REF_PREFIX,
          GIT_COMMAND.REMOTE_REF_PREFIX
        ]);
        const referenceLines = Array.filter(String.split("\n")(referenceOutput), String.isNonEmpty);

        return new Map(
          Array.map(referenceLines, (referenceLine) => {
            const [branchName, commitId = ""] = String.split(referenceLine, "\t");

            return [branchName, commitId] as const;
          })
        );
      });

      // Kept for no time at all: the branches a row reads at once share one listing, and the next draw lists again.
      const branchCommitIds = yield* Cache.make({
        capacity: GIT_COMMAND.COMMIT_READING_CACHE_CAPACITY,
        lookup: readBranchCommitIds,
        timeToLive: 0
      });

      // A tag, HEAD or a short hash can name another commit later, so git turns it into the commit it names now.
      const findCommitId = Effect.fn("WorktreeInfraService.findCommitId")(function* (
        checkoutPath: ProjectPathValueObject,
        commitName: string
      ) {
        if (GIT_COMMAND.COMMIT_ID_PATTERN.test(commitName)) return commitName;
        const commitIds = yield* Cache.get(branchCommitIds, checkoutPath);
        const branchCommitId = commitIds.get(commitName);
        if (branchCommitId !== undefined) return branchCommitId;
        const commitId = yield* runGitCommand(checkoutPath, ["rev-parse", "--verify", `${commitName}^{commit}`]);

        return String.trim(commitId);
      });

      const readMergeBase = Effect.fn("WorktreeInfraService.readMergeBase")(function* (
        mergeBaseReading: MergeBaseReading
      ) {
        const mergeBase = yield* runGitCommand(mergeBaseReading.checkoutPath, [
          "merge-base",
          mergeBaseReading.branchCommitId,
          ...mergeBaseReading.baseCommitIds
        ]);

        return String.trim(mergeBase);
      });

      // Commits never change, so what git says of two of them holds until the window closes; a failed read runs again.
      const mergeBases = yield* Cache.makeWith(readMergeBase, {
        capacity: GIT_COMMAND.COMMIT_READING_CACHE_CAPACITY,
        timeToLive: (mergeBaseExit) => (Exit.isSuccess(mergeBaseExit) ? Duration.infinity : Duration.zero)
      });

      // Given several bases, git picks the commit nearest the branch, so a parent already in the other base adds nothing.
      const findNearestMergeBase = Effect.fn("WorktreeInfraService.findNearestMergeBase")(
        function* (
          checkoutPath: ProjectPathValueObject,
          branchName: string,
          baseBranchNames: Array.NonEmptyReadonlyArray<string>
        ) {
          const branchCommitId = yield* findCommitId(checkoutPath, branchName);
          const baseCommitIds = yield* Effect.forEach(
            baseBranchNames,
            (baseBranchName) => findCommitId(checkoutPath, baseBranchName),
            {concurrency: "unbounded"}
          );

          return yield* Cache.get(mergeBases, {baseCommitIds, branchCommitId, checkoutPath});
        },
        Effect.mapError(() => IWorktreeInfraServiceErrors.NotGitRepositoryError.make())
      );

      const isBranchMergedIntoReference = Effect.fn("WorktreeInfraService.isBranchMergedIntoReference")(function* (
        projectPath: ProjectPathValueObject,
        branchName: string,
        baseReferenceName: string
      ) {
        const ancestorCheck = yield* Effect.result(
          runGitCommand(projectPath, ["merge-base", "--is-ancestor", branchName, baseReferenceName])
        );

        return Result.isSuccess(ancestorCheck);
      });

      const isBranchMerged = Effect.fn("WorktreeInfraService.isBranchMerged")(function* (
        branchMergeCheck: BranchMergeCheck
      ) {
        const isInOriginBase = yield* isBranchMergedIntoReference(
          branchMergeCheck.projectPath,
          branchMergeCheck.branchName,
          `${GIT_COMMAND.ORIGIN_BRANCH_PREFIX}${branchMergeCheck.baseBranchName}`
        );
        if (isInOriginBase) return true;

        return yield* isBranchMergedIntoReference(
          branchMergeCheck.projectPath,
          branchMergeCheck.branchName,
          branchMergeCheck.baseBranchName
        );
      });

      const pruneRemote = Effect.fn("WorktreeInfraService.pruneRemote")(
        function* (projectPath: ProjectPathValueObject) {
          yield* runGitCommand(projectPath, ["remote", "prune", "origin"]);
        },
        Effect.timeout(GIT_COMMAND.PRUNE_TIMEOUT),
        Effect.ignore({log: "Debug", message: "Could not prune origin's branches"})
      );

      const hasRemoteBranch = Effect.fn("WorktreeInfraService.hasRemoteBranch")(function* (
        projectPath: ProjectPathValueObject,
        branchName: string
      ) {
        const referenceCheck = yield* Effect.result(
          runGitCommand(projectPath, [
            "rev-parse",
            "--verify",
            "--quiet",
            `${GIT_COMMAND.REMOTE_BRANCH_REF_PREFIX}${branchName}`
          ])
        );

        return Result.isSuccess(referenceCheck);
      });

      const fetchBranch = Effect.fn("WorktreeInfraService.fetchBranch")(
        function* (projectPath: ProjectPathValueObject, branchName: string) {
          yield* runGitCommand(projectPath, ["fetch", "origin", branchName]);
        },
        Effect.timeout(GIT_COMMAND.FETCH_BRANCH_TIMEOUT),
        Effect.mapError((fetchError) => IWorktreeInfraServiceErrors.BranchFetchFailedError.make({cause: fetchError}))
      );

      const fetchRemote = Effect.fn("WorktreeInfraService.fetchRemote")(
        function* (projectPath: ProjectPathValueObject) {
          yield* runGitCommand(projectPath, ["fetch", "--prune", "origin"]);
        },
        Effect.timeout(GIT_COMMAND.FETCH_TIMEOUT),
        Effect.ignore({log: "Debug", message: "Could not fetch origin's branches"})
      );

      // -D, since a squash-merged branch never looks merged to git; the user picked it.
      const deleteBranch = Effect.fn("WorktreeInfraService.deleteBranch")(
        function* (projectPath: ProjectPathValueObject, branchName: string) {
          yield* runGitCommand(projectPath, ["branch", "-D", branchName]);
        },
        Effect.catchTag("GitCommandFailedError", (gitCommandFailed) =>
          Effect.fail(IWorktreeInfraServiceErrors.BranchDeleteFailedError.make({gitError: gitCommandFailed.gitError}))
        )
      );

      const sumNumstatLines = Effect.fn("WorktreeInfraService.sumNumstatLines")(function* (numstatOutput: string) {
        const numstatLines = Array.filter(String.split(numstatOutput, "\n"), (numstatLine) => numstatLine !== "");
        const lineCounts = Array.map(numstatLines, (numstatLine) => String.split(numstatLine, "\t"));

        return {
          changedFileCount: numstatLines.length,
          deletionCount: sumAll(Array.map(lineCounts, (lineCount) => Number(lineCount[1]) || 0)),
          insertionCount: sumAll(Array.map(lineCounts, (lineCount) => Number(lineCount[0]) || 0))
        };
      });

      const readTrackedDiffStats = Effect.fn("WorktreeInfraService.readTrackedDiffStats")(function* (
        checkoutPath: ProjectPathValueObject,
        baseBranchName: string
      ) {
        const mergeBase = yield* runGitCommand(checkoutPath, ["merge-base", "HEAD", baseBranchName]);
        const numstatOutput = yield* runGitCommand(checkoutPath, ["diff", "--numstat", String.trim(mergeBase)]);

        return yield* sumNumstatLines(numstatOutput);
      });

      // Counted as git counts an added file: one line per newline, plus a last line without one.
      const countNewFileLines = Effect.fn("WorktreeInfraService.countNewFileLines")(
        function* (newFilePath: string) {
          const newFileInfo = yield* fileSystem.stat(newFilePath);
          if (Number(newFileInfo.size) > GIT_COMMAND.MAX_COUNTED_FILE_BYTES) return 0;
          const newFileBytes = yield* fileSystem.readFile(newFilePath);
          if (newFileBytes.includes(0)) return 0;
          const newlineCount = newFileBytes.reduce((total, fileByte) => (fileByte === 10 ? total + 1 : total), 0);

          return newFileBytes.length > 0 && newFileBytes.at(-1) !== 10 ? newlineCount + 1 : newlineCount;
        },
        Effect.orElseSucceed(() => 0)
      );

      const readNewFileDiffStats = Effect.fn("WorktreeInfraService.readNewFileDiffStats")(function* (
        checkoutPath: ProjectPathValueObject
      ) {
        const newFilesOutput = yield* runGitCommand(checkoutPath, ["ls-files", "--others", "--exclude-standard", "-z"]);
        const newFilePaths = Array.filter(String.split(newFilesOutput, "\0"), (newFilePath) => newFilePath !== "");
        const newFileLineCounts = yield* Effect.forEach(
          newFilePaths,
          (newFilePath) => countNewFileLines(path.join(checkoutPath, newFilePath)),
          {concurrency: GIT_COMMAND.NEW_FILE_READ_CONCURRENCY}
        );

        return {
          changedFileCount: newFilePaths.length,
          insertionCount: sumAll(newFileLineCounts)
        };
      });

      const readDiffStats = Effect.fn("WorktreeInfraService.readDiffStats")(
        function* (checkoutPath: ProjectPathValueObject, baseBranchName: string) {
          const [trackedDiffStats, newFileDiffStats] = yield* Effect.all(
            [readTrackedDiffStats(checkoutPath, baseBranchName), readNewFileDiffStats(checkoutPath)],
            {concurrency: "unbounded"}
          );

          const worktreeDiffStats: WorktreeDiffStats = {
            changedFileCount: trackedDiffStats.changedFileCount + newFileDiffStats.changedFileCount,
            deletionCount: trackedDiffStats.deletionCount,
            insertionCount: trackedDiffStats.insertionCount + newFileDiffStats.insertionCount
          };

          return worktreeDiffStats;
        },
        Effect.mapError(() => IWorktreeInfraServiceErrors.NotGitRepositoryError.make())
      );

      const readCommitDiffStats = Effect.fn("WorktreeInfraService.readCommitDiffStats")(function* (
        commitDiffReading: CommitDiffReading
      ) {
        const numstatOutput = yield* runGitCommand(commitDiffReading.checkoutPath, [
          "diff",
          "--numstat",
          `${commitDiffReading.baseCommitId}...${commitDiffReading.branchCommitId}`,
          "--"
        ]);
        const commitDiffStats: WorktreeDiffStats = yield* sumNumstatLines(numstatOutput);

        return commitDiffStats;
      });

      const commitDiffStats = yield* Cache.makeWith(readCommitDiffStats, {
        capacity: GIT_COMMAND.COMMIT_READING_CACHE_CAPACITY,
        timeToLive: (diffStatsExit) => (Exit.isSuccess(diffStatsExit) ? Duration.infinity : Duration.zero)
      });

      const readBranchDiffStats = Effect.fn("WorktreeInfraService.readBranchDiffStats")(
        function* (checkoutPath: ProjectPathValueObject, branchName: string, baseBranchName: string) {
          const [branchCommitId, baseCommitId] = yield* Effect.all(
            [findCommitId(checkoutPath, branchName), findCommitId(checkoutPath, baseBranchName)],
            {concurrency: "unbounded"}
          );

          return yield* Cache.get(commitDiffStats, {baseCommitId, branchCommitId, checkoutPath});
        },
        Effect.mapError(() => IWorktreeInfraServiceErrors.NotGitRepositoryError.make())
      );

      return IWorktreeInfraService.of({
        copyIncludedFiles,
        createWorktree,
        deleteBranch,
        fetchBranch,
        fetchRemote,
        findFreeBranchName,
        findNearestMergeBase,
        findParentBranchName,
        findWorktreesRootPath,
        hasChanges,
        hasRemoteBranch,
        hasUpstream,
        isBranchMerged,
        isBranchMergedIntoReference,
        isMadeByAggregor,
        listBranchNames,
        listIncludedFiles,
        listLocalBranches,
        listVisitedBranchNames,
        listWorktrees,
        pruneRemote,
        readBranchDiffStats,
        readBranchName,
        readDiffStats,
        removeWorktree,
        renameBranch
      });
    })
  }
) {
  public static readonly layer = Layer.effect(IWorktreeInfraService, this.make()).pipe(
    Layer.provide([AggregorFolderUtils.layer, NodeServices.layer])
  );
}
