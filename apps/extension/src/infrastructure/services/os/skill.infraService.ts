import {homedir} from "node:os";

import {NodeServices} from "@effect/platform-node";
import {Array, Context, Effect, Layer, Record, Result, Schema, String} from "effect";
import {FileSystem} from "effect/FileSystem";
import {Path} from "effect/Path";

import {ISkillInfraService, ISkillInfraServiceErrors} from "@/interfaces/skill.infraService.interface.ts";
import {SKILL_FILE} from "@pkg/constants/src/skill.constant.ts";
import {VsCodeApi} from "@pkg/vscode/src/vscode.api.ts";

import type {AgentEntity} from "@/entities/agent/agent.entity.ts";
import type {SkillFolder} from "@/interfaces/skill.infraService.interface.ts";
import type {ProjectPathValueObject} from "@/valueObjects/projectPath.valueObject.ts";

interface AgentSkillsFolderPath {
  readonly agentId: string;
  readonly skillsFolderPath: string;
}

const SkillLockJsonSchema = Schema.fromJsonString(
  Schema.Struct({
    skills: Schema.Record(Schema.String, Schema.Struct({updatedAt: Schema.optional(Schema.String)}))
  })
);

export class SkillInfraService extends Context.Service<SkillInfraService>()(
  "aggregor-app/infrastructure/services/os/skill.infraService/SkillInfraService",
  {
    make: Effect.fn("SkillInfraService.make")(function* () {
      const fileSystem = yield* FileSystem;
      const path = yield* Path;
      const vsCodeApi = yield* VsCodeApi;
      const homeFolderPath = homedir();

      const hasSkillFile = Effect.fn("SkillInfraService.hasSkillFile")(
        function* (skillFolderPath: string) {
          return yield* fileSystem.exists(path.join(skillFolderPath, SKILL_FILE.FILE_NAME));
        },
        Effect.orElseSucceed(() => false)
      );

      const readEntryType = Effect.fn("SkillInfraService.readEntryType")(
        function* (entryPath: string) {
          const entryInfo = yield* fileSystem.stat(entryPath);

          return entryInfo.type;
        },
        Effect.orElseSucceed(() => SKILL_FILE.UNREADABLE_ENTRY_TYPE)
      );

      const listTypedEntryPaths = Effect.fn("SkillInfraService.listTypedEntryPaths")(function* (
        skillFolderPath: string,
        relativeFolderPath: string
      ) {
        const entryNames = yield* Effect.orElseSucceed(
          fileSystem.readDirectory(path.join(skillFolderPath, relativeFolderPath)),
          () => []
        );
        const relativeEntryPaths = Array.map(entryNames, (entryName) => path.join(relativeFolderPath, entryName));
        const entryTypes = yield* Effect.forEach(
          relativeEntryPaths,
          (relativeEntryPath) => readEntryType(path.join(skillFolderPath, relativeEntryPath)),
          {concurrency: "unbounded"}
        );

        return Array.zip(relativeEntryPaths, entryTypes);
      });

      // A file that can't be read is left out, and so is a folder of installed packages or git's own.
      const listFolderFiles = Effect.fn("SkillInfraService.listFolderFiles")(function* (
        skillFolderPath: string,
        relativeFolderPath: string
      ): Effect.fn.Return<readonly string[]> {
        const typedEntryPaths = yield* listTypedEntryPaths(skillFolderPath, relativeFolderPath);
        const relativeFilePaths = Array.map(
          Array.filter(typedEntryPaths, (typedEntryPath) => typedEntryPath[1] === SKILL_FILE.FILE_ENTRY_TYPE),
          (typedEntryPath) => typedEntryPath[0]
        );
        const relativeSubfolderPaths = Array.map(
          Array.filter(
            typedEntryPaths,
            (typedEntryPath) =>
              typedEntryPath[1] === SKILL_FILE.FOLDER_ENTRY_TYPE &&
              !Array.contains(SKILL_FILE.SKIPPED_FOLDER_NAMES, path.basename(typedEntryPath[0]))
          ),
          (typedEntryPath) => typedEntryPath[0]
        );
        const subfolderFilePaths = yield* Effect.forEach(
          relativeSubfolderPaths,
          (relativeSubfolderPath) => listFolderFiles(skillFolderPath, relativeSubfolderPath),
          {concurrency: "unbounded"}
        );

        return [...relativeFilePaths, ...Array.flatten(subfolderFilePaths)];
      });

      const readSkillFileVersion = Effect.fn("SkillInfraService.readSkillFileVersion")(function* (
        skillFilePath: string
      ) {
        yield* Effect.annotateCurrentSpan({skillFilePath});
        const skillText = yield* Effect.orElseSucceed(fileSystem.readFileString(skillFilePath), () => "");
        const frontmatterText = Array.headNonEmpty(String.split(SKILL_FILE.FRONTMATTER_END)(skillText));

        return String.match(SKILL_FILE.VERSION_LINE)(frontmatterText).pipe(
          Result.fromOption(() => undefined),
          Result.flatMap((versionMatch) => Result.fromNullishOr(versionMatch.groups, () => undefined)),
          Result.flatMap((versionGroups) => Result.fromNullishOr(versionGroups.version, () => undefined)),
          Result.getOrElse(() => "")
        );
      });

      const readSkillFolder = Effect.fn("SkillInfraService.readSkillFolder")(
        function* (skillFolderPath: string, agentIds: readonly string[]) {
          yield* Effect.annotateCurrentSpan({skillFolderPath});
          const realFolderPath = yield* fileSystem.realPath(skillFolderPath);
          const skillFilePath = path.join(realFolderPath, SKILL_FILE.FILE_NAME);
          const skillFolder: SkillFolder = {
            agentIds,
            name: path.basename(skillFolderPath),
            realFolderPath,
            relativeFilePaths: yield* listFolderFiles(realFolderPath, ""),
            skillFilePath,
            version: yield* readSkillFileVersion(skillFilePath)
          };

          return [skillFolder];
        },
        Effect.catch((readError) => Effect.as(Effect.logDebug("Could not read a skill", readError), []))
      );

      const listSkillsInFolder = Effect.fn("SkillInfraService.listSkillsInFolder")(function* (
        skillsFolderPath: string,
        agentIds: readonly string[]
      ) {
        yield* Effect.annotateCurrentSpan({skillsFolderPath});
        const entryNames = yield* Effect.orElseSucceed(fileSystem.readDirectory(skillsFolderPath), () => []);
        const skillFolderPaths = Array.map(entryNames, (entryName) => path.join(skillsFolderPath, entryName));
        const skillFolderPathsWithFile = yield* Effect.filter(skillFolderPaths, (skillFolderPath) =>
          hasSkillFile(skillFolderPath)
        );
        const skillFolders = yield* Effect.forEach(
          skillFolderPathsWithFile,
          (skillFolderPath) => readSkillFolder(skillFolderPath, agentIds),
          {concurrency: "unbounded"}
        );

        return Array.flatten(skillFolders);
      });

      // A folder several agents read is read once, for all of them.
      const listSkillsInFolders = Effect.fn("SkillInfraService.listSkillsInFolders")(function* (
        agentSkillsFolderPaths: readonly AgentSkillsFolderPath[]
      ) {
        const folderPathsBySkillsFolder = Array.groupBy(
          agentSkillsFolderPaths,
          (agentSkillsFolderPath) => agentSkillsFolderPath.skillsFolderPath
        );
        const skillFolders = yield* Effect.forEach(
          Record.toEntries(folderPathsBySkillsFolder),
          (folderEntry) =>
            listSkillsInFolder(
              folderEntry[0],
              Array.map(folderEntry[1], (agentSkillsFolderPath) => agentSkillsFolderPath.agentId)
            ),
          {concurrency: "unbounded"}
        );

        return Array.flatten(skillFolders);
      });

      const resolveGlobalSkillsFolderPath = Effect.fn("SkillInfraService.resolveGlobalSkillsFolderPath")(function* (
        globalSkillsFolder: string
      ) {
        return String.startsWith(SKILL_FILE.HOME_FOLDER_PREFIX)(globalSkillsFolder)
          ? path.join(homeFolderPath, String.slice(SKILL_FILE.HOME_FOLDER_PREFIX.length)(globalSkillsFolder))
          : path.resolve(homeFolderPath, globalSkillsFolder);
      });

      const listGlobalSkillsFolderPaths = Effect.fn("SkillInfraService.listGlobalSkillsFolderPaths")(function* (
        agents: readonly AgentEntity[]
      ) {
        const agentFolderPaths = yield* Effect.forEach(
          agents,
          (agent) =>
            Effect.forEach(
              agent.globalSkillFolders,
              (globalSkillsFolder) =>
                Effect.map(resolveGlobalSkillsFolderPath(globalSkillsFolder), (skillsFolderPath) => ({
                  agentId: agent.id,
                  skillsFolderPath
                })),
              {concurrency: "unbounded"}
            ),
          {concurrency: "unbounded"}
        );

        return Array.flatten(agentFolderPaths);
      });

      const listGlobalSkillFolders = Effect.fn("SkillInfraService.listGlobalSkillFolders")(function* (
        agents: readonly AgentEntity[]
      ) {
        const agentFolderPaths = yield* listGlobalSkillsFolderPaths(agents);

        return yield* listSkillsInFolders(agentFolderPaths);
      });

      const listProjectSkillFolders = Effect.fn("SkillInfraService.listProjectSkillFolders")(function* (
        projectPath: ProjectPathValueObject,
        agents: readonly AgentEntity[]
      ) {
        yield* Effect.annotateCurrentSpan({projectPath});
        const agentFolderPaths = Array.flatMap(agents, (agent) =>
          Array.map(agent.projectSkillFolders, (projectSkillsFolder) => ({
            agentId: agent.id,
            skillsFolderPath: path.join(projectPath, projectSkillsFolder)
          }))
        );

        return yield* listSkillsInFolders(agentFolderPaths);
      });

      const openSkillFile = Effect.fn("SkillInfraService.openSkillFile")(function* (skillFilePath: string) {
        yield* Effect.annotateCurrentSpan({skillFilePath});
        yield* Effect.tryPromise({
          catch: (cause) => ISkillInfraServiceErrors.SkillFileNotOpenedError.make({cause, skillFilePath}),
          try: () =>
            vsCodeApi.workspace
              .openTextDocument(vsCodeApi.Uri.file(skillFilePath))
              .then((skillDocument) => vsCodeApi.window.showTextDocument(skillDocument))
        });
      });

      // The first agent folder holding the skill, as every copy the skills CLI makes is the same.
      const readInstalledSkillVersion = Effect.fn("SkillInfraService.readInstalledSkillVersion")(function* (
        skillName: string,
        agents: readonly AgentEntity[]
      ) {
        const agentFolderPaths = yield* listGlobalSkillsFolderPaths(agents);
        const skillFolderPaths = Array.dedupe(
          Array.map(agentFolderPaths, (agentFolderPath) => path.join(agentFolderPath.skillsFolderPath, skillName))
        );
        const installedFolderPaths = yield* Effect.filter(skillFolderPaths, (skillFolderPath) =>
          hasSkillFile(skillFolderPath)
        );
        const installedFolderPath = yield* Array.head(installedFolderPaths).pipe(
          Result.fromOption(() => ISkillInfraServiceErrors.SkillNotInstalledError.make({skillName})),
          Effect.fromResult
        );

        return yield* readSkillFileVersion(path.join(installedFolderPath, SKILL_FILE.FILE_NAME));
      });

      const readGlobalSkillUpdateDates = Effect.fn("SkillInfraService.readGlobalSkillUpdateDates")(
        function* () {
          const skillLockText = yield* fileSystem.readFileString(path.join(homeFolderPath, SKILL_FILE.LOCK_FILE_PATH));
          const skillLock = yield* Schema.decodeEffect(SkillLockJsonSchema)(skillLockText);

          return Record.filterMap(skillLock.skills, (lockedSkill) =>
            lockedSkill.updatedAt === undefined ? Result.failVoid : Result.succeed(lockedSkill.updatedAt)
          );
        },
        Effect.catch((readError) => Effect.as(Effect.logDebug("Could not read the skills CLI's lock", readError), {}))
      );

      return {
        listGlobalSkillFolders,
        listProjectSkillFolders,
        openSkillFile,
        readGlobalSkillUpdateDates: readGlobalSkillUpdateDates(),
        readInstalledSkillVersion
      };
    })
  }
) {
  public static readonly layer = Layer.effect(ISkillInfraService, this.make()).pipe(Layer.provide(NodeServices.layer));
}
