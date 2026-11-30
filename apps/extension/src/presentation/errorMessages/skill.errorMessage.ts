import {Context, Effect, Layer, Match} from "effect";

import {AGENT_SKILL_ERRORS, SKILL_ERRORS} from "@pkg/constants/src/skill.constant.ts";

import type {SkillService} from "@/services/skill.service.ts";

type AgentSkillCommandError = Effect.Error<SkillService["Service"]["installAgentSkill"]>;
type SkillCommandError = Effect.Error<ReturnType<SkillService["Service"]["openSkill"]>>;

export class SkillErrorMessage extends Context.Service<SkillErrorMessage>()(
  "aggregor-app/presentation/errorMessages/skill.errorMessage/SkillErrorMessage",
  {
    make: Effect.fn("SkillErrorMessage.make")(function* () {
      const getSkillCommandErrorMessage = Effect.fn("SkillErrorMessage.getSkillCommandErrorMessage")(function* (
        skillCommandError: SkillCommandError
      ) {
        return Match.valueTags(skillCommandError, {
          SkillFileNotOpenedError: (error) => ({message: SKILL_ERRORS.OPEN_FAILED(error.skillFilePath)})
        });
      });

      const getAgentSkillCommandErrorMessage = Effect.fn("SkillErrorMessage.getAgentSkillCommandErrorMessage")(
        function* (agentSkillCommandError: AgentSkillCommandError) {
          return Match.valueTags(agentSkillCommandError, {
            NpxUnavailableError: () => ({message: AGENT_SKILL_ERRORS.NPX_UNAVAILABLE})
          });
        }
      );

      return {getAgentSkillCommandErrorMessage, getSkillCommandErrorMessage};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make());
}
