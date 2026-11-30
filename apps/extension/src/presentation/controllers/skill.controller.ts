import {Context, Effect, Layer, Schema} from "effect";

import {OpenSkillRequestDtoSchema} from "@/dtos/skill.dto.ts";
import {SkillErrorMessage} from "@/errorMessages/skill.errorMessage.ts";
import {RegisterCommandMiddleware} from "@/middlewares/registerCommand.middleware.ts";
import {SkillService} from "@/services/skill.service.ts";
import {AGENT_SKILL_COMMANDS, SKILL_COMMANDS} from "@pkg/constants/src/skill.constant.ts";

import type {OpenSkillRequestDto} from "@/dtos/skill.dto.ts";

export class SkillController extends Context.Service<SkillController>()(
  "aggregor-app/presentation/controllers/skill.controller/SkillController",
  {
    make: Effect.fn("SkillController.make")(function* () {
      const registerCommandMiddleware = yield* RegisterCommandMiddleware;
      const skillService = yield* SkillService;
      const skillErrorMessage = yield* SkillErrorMessage;

      const openChosenSkill = Effect.fn("SkillController.openChosenSkill")(function* (request: OpenSkillRequestDto) {
        yield* skillService.openSkill(request);
      });

      const installAgentSkillWhenAsked = Effect.fn("SkillController.installAgentSkillWhenAsked")(function* () {
        yield* skillService.installAgentSkill;
      });

      const updateAgentSkillWhenAsked = Effect.fn("SkillController.updateAgentSkillWhenAsked")(function* () {
        yield* skillService.updateAgentSkill;
      });

      const listSkillsForSessionsView = Effect.fn("SkillController.listSkillsForSessionsView")(function* () {
        return yield* skillService.listSkills;
      });

      const isAgentSkillInstalledForSessionsView = Effect.fn("SkillController.isAgentSkillInstalledForSessionsView")(
        function* () {
          return yield* skillService.isAgentSkillInstalled;
        }
      );

      const watchAgentSkillInstallsForSessionsView = Effect.fn(
        "SkillController.watchAgentSkillInstallsForSessionsView"
      )(function* () {
        return yield* skillService.watchAgentSkillInstalls;
      });

      const checkAgentSkillVersionForSkillNoticesView = Effect.fn(
        "SkillController.checkAgentSkillVersionForSkillNoticesView"
      )(function* () {
        return yield* skillService.checkAgentSkillVersion;
      });

      yield* registerCommandMiddleware.registerCommand({
        commandId: SKILL_COMMANDS.OPEN,
        controller: openChosenSkill,
        getCommandErrorMessage: skillErrorMessage.getSkillCommandErrorMessage,
        requestSchema: OpenSkillRequestDtoSchema
      });
      yield* registerCommandMiddleware.registerCommand({
        commandId: AGENT_SKILL_COMMANDS.INSTALL,
        controller: installAgentSkillWhenAsked,
        getCommandErrorMessage: skillErrorMessage.getAgentSkillCommandErrorMessage,
        requestSchema: Schema.Void
      });
      yield* registerCommandMiddleware.registerCommand({
        commandId: AGENT_SKILL_COMMANDS.UPDATE,
        controller: updateAgentSkillWhenAsked,
        getCommandErrorMessage: skillErrorMessage.getAgentSkillCommandErrorMessage,
        requestSchema: Schema.Void
      });

      return {
        checkAgentSkillVersionForSkillNoticesView: checkAgentSkillVersionForSkillNoticesView(),
        isAgentSkillInstalledForSessionsView: isAgentSkillInstalledForSessionsView(),
        listSkillsForSessionsView: listSkillsForSessionsView(),
        openChosenSkill,
        watchAgentSkillInstallsForSessionsView: watchAgentSkillInstallsForSessionsView()
      };
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(
    Layer.provide([SkillErrorMessage.layer, RegisterCommandMiddleware.layer])
  );
}
