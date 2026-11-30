import {Context, Effect, Layer} from "effect";

import {SkillController} from "@/controllers/skill.controller.ts";
import {AGENT_SKILL_COMMANDS, AGENT_SKILL_LABELS, AGENT_SKILL_NOTICES} from "@pkg/constants/src/skill.constant.ts";
import {VsCodeApi} from "@pkg/vscode/src/vscode.api.ts";

export class SkillNoticesView extends Context.Service<SkillNoticesView>()(
  "aggregor-app/presentation/views/skillNotices/skillNotices.view/SkillNoticesView",
  {
    make: Effect.fn("SkillNoticesView.make")(function* () {
      const skillController = yield* SkillController;
      const vsCodeApi = yield* VsCodeApi;

      const offerAgentSkillUpdate = Effect.fn("SkillNoticesView.offerAgentSkillUpdate")(function* () {
        const agentSkillVersion = yield* skillController.checkAgentSkillVersionForSkillNoticesView;
        if (!agentSkillVersion.isOutdated) return;
        const pickedAction = yield* Effect.promise(() =>
          vsCodeApi.window.showInformationMessage(
            AGENT_SKILL_NOTICES.OUTDATED(agentSkillVersion.appVersion),
            AGENT_SKILL_LABELS.UPDATE
          )
        );

        if (pickedAction === AGENT_SKILL_LABELS.UPDATE)
          yield* Effect.promise(() => vsCodeApi.commands.executeCommand(AGENT_SKILL_COMMANDS.UPDATE));
      });

      // In the background, so the window's start doesn't wait for the notice's click.
      yield* Effect.forkScoped(offerAgentSkillUpdate());

      return {};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(Layer.provide(SkillController.layer));
}
