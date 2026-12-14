import {Array, Context, Effect, Layer, Order, Record, Result, String} from "effect";

import {AppVersionDomainService} from "@/domainServices/appVersion.domainService.ts";
import {IAgentRepository} from "@/entities/agent/agent.repository.interface.ts";
import {IAppVersionInfraService} from "@/interfaces/appVersion.infraService.interface.ts";
import {IShellCommandInfraService} from "@/interfaces/shellCommand.infraService.interface.ts";
import {ISkillInfraService} from "@/interfaces/skill.infraService.interface.ts";
import {ITerminalInfraService} from "@/interfaces/terminal.infraService.interface.ts";
import {ProjectService} from "@/services/project.service.ts";
import {AGENT_SKILL} from "@pkg/constants/src/skill.constant.ts";
import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";

import type {ProjectListItemDto} from "@/dtos/project.dto.ts";
import type {AgentSkillVersionDto, OpenSkillRequestDto, SkillGroupDto, SkillListItemDto} from "@/dtos/skill.dto.ts";
import type {AgentEntity} from "@/entities/agent/agent.entity.ts";
import type {SkillFolder} from "@/interfaces/skill.infraService.interface.ts";

export class SkillServiceErrors extends TaggedErrors({
  NpxUnavailableError: {}
}) {}

export class SkillService extends Context.Service<SkillService>()(
  "aggregor-app/application/services/skill.service/SkillService",
  {
    make: Effect.fn("SkillService.make")(function* () {
      const skillInfraService = yield* ISkillInfraService;
      const projectService = yield* ProjectService;
      const agentRepository = yield* IAgentRepository;
      const appVersionDomainService = yield* AppVersionDomainService;
      const appVersionInfraService = yield* IAppVersionInfraService;
      const shellCommandInfraService = yield* IShellCommandInfraService;
      const terminalInfraService = yield* ITerminalInfraService;
      const skillNameOrder = Order.mapInput(Order.String, (skillListItem: SkillListItemDto) =>
        String.toLowerCase(skillListItem.name)
      );

      // Folders that resolve to one real folder are one skill, which every agent reading any of them loads.
      const mergeSkillFolders = Effect.fn("SkillService.mergeSkillFolders")(function* (
        skillFolders: readonly SkillFolder[],
        skillUpdateDates: Readonly<Record<string, string>>
      ) {
        const skillFoldersByRealPath = Array.groupBy(skillFolders, (skillFolder) => skillFolder.realFolderPath);
        const skillListItems = Array.map(Record.values(skillFoldersByRealPath), (sameSkillFolders) => {
          const firstSkillFolder = Array.headNonEmpty(sameSkillFolders);
          const skillListItem: SkillListItemDto = {
            agentIds: Array.sort(
              Array.dedupe(Array.flatMap(sameSkillFolders, (skillFolder) => skillFolder.agentIds)),
              Order.String
            ),
            name: firstSkillFolder.name,
            relativeFilePaths: firstSkillFolder.relativeFilePaths,
            skillFilePath: firstSkillFolder.skillFilePath,
            skillFolderPath: firstSkillFolder.realFolderPath,
            updatedAt: Record.get(skillUpdateDates, firstSkillFolder.name).pipe(
              Result.fromOption(() => undefined),
              Result.getOrElse(() => "")
            ),
            version: firstSkillFolder.version
          };

          return skillListItem;
        });

        return Array.sort(skillListItems, skillNameOrder);
      });

      const makeSkillGroup = Effect.fn("SkillService.makeSkillGroup")(function* (
        projectListItem: ProjectListItemDto,
        agents: readonly AgentEntity[]
      ) {
        const projectSkillFolders = yield* skillInfraService.listProjectSkillFolders(projectListItem.path, agents);
        const skillGroup: SkillGroupDto = {
          projectName: projectListItem.name,
          projectPath: projectListItem.path,
          skills: yield* mergeSkillFolders(projectSkillFolders, {})
        };

        return skillGroup;
      });

      const listSkills = Effect.fn("SkillService.listSkills")(function* () {
        const agents = yield* agentRepository.findAll;
        const globalSkillFolders = yield* skillInfraService.listGlobalSkillFolders(agents);
        const skillUpdateDates = yield* skillInfraService.readGlobalSkillUpdateDates;
        const projectListItems = yield* projectService.listProjects;
        const skillGroups = yield* Effect.forEach(
          projectListItems,
          (projectListItem) => makeSkillGroup(projectListItem, agents),
          {concurrency: "unbounded"}
        );

        return {
          globalSkills: yield* mergeSkillFolders(globalSkillFolders, skillUpdateDates),
          projectGroups: Array.filter(skillGroups, (skillGroup) => skillGroup.skills.length > 0)
        };
      });

      const openSkill = Effect.fn("SkillService.openSkill")(function* (request: OpenSkillRequestDto) {
        yield* skillInfraService.openSkillFile(request.skillFilePath);
      });

      const runAgentSkillCommandLine = Effect.fn("SkillService.runAgentSkillCommandLine")(function* (
        commandLine: string
      ) {
        const installedCommands = yield* shellCommandInfraService.listInstalledCommands([AGENT_SKILL.NPX_COMMAND]);
        if (!installedCommands.has(AGENT_SKILL.NPX_COMMAND))
          return yield* SkillServiceErrors.NpxUnavailableError.make();

        return yield* terminalInfraService.openSetupTerminal(commandLine);
      });

      const installAgentSkill = Effect.fn("SkillService.installAgentSkill")(function* () {
        yield* runAgentSkillCommandLine(AGENT_SKILL.INSTALL_COMMAND_LINE);
      });

      const updateAgentSkill = Effect.fn("SkillService.updateAgentSkill")(function* () {
        yield* runAgentSkillCommandLine(AGENT_SKILL.UPDATE_COMMAND_LINE);
      });

      const readAgentSkillVersion = Effect.fn("SkillService.readAgentSkillVersion")(function* () {
        const agents = yield* agentRepository.findAll;

        return yield* Effect.result(skillInfraService.readInstalledSkillVersion(AGENT_SKILL.NAME, agents));
      });

      const isAgentSkillInstalled = Effect.fn("SkillService.isAgentSkillInstalled")(function* () {
        const skillVersion = yield* readAgentSkillVersion();

        return Result.isSuccess(skillVersion);
      });

      // Only an installed skill is compared, since a window never installs it unasked.
      const checkAgentSkillVersion = Effect.fn("SkillService.checkAgentSkillVersion")(function* () {
        const skillVersion = yield* readAgentSkillVersion();
        const appVersion = yield* appVersionInfraService.readInstalledVersion;
        const isOutdated = Result.isSuccess(skillVersion)
          ? yield* appVersionDomainService.isVersionOlder(skillVersion.success, appVersion)
          : false;
        yield* Effect.annotateCurrentSpan({appVersion, isOutdated});
        const agentSkillVersion: AgentSkillVersionDto = {appVersion, isOutdated};

        return agentSkillVersion;
      });

      // The skills CLI runs in a setup terminal, so a closed one may have changed what is installed.
      const watchAgentSkillInstalls = Effect.fn("SkillService.watchAgentSkillInstalls")(function* () {
        return terminalInfraService.closedSetupTerminals;
      });

      return {
        checkAgentSkillVersion: checkAgentSkillVersion(),
        installAgentSkill: installAgentSkill(),
        isAgentSkillInstalled: isAgentSkillInstalled(),
        listSkills: listSkills(),
        openSkill,
        updateAgentSkill: updateAgentSkill(),
        watchAgentSkillInstalls: watchAgentSkillInstalls()
      };
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(Layer.provide(ProjectService.layer));
}
