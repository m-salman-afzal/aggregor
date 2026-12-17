import {NodeServices} from "@effect/platform-node";
import {Context, Effect, Layer, Result} from "effect";

import {ClaudeHistoryUtils} from "@/infraServices/agentHistory/claudeHistory.utils.ts";
import {CodexHistoryUtils} from "@/infraServices/agentHistory/codexHistory.utils.ts";
import {CopilotHistoryUtils} from "@/infraServices/agentHistory/copilotHistory.utils.ts";
import {OpenCodeHistoryUtils} from "@/infraServices/agentHistory/openCodeHistory.utils.ts";
import {
  IAgentHistoryInfraService,
  IAgentHistoryInfraServiceErrors
} from "@/interfaces/agentHistory.infraService.interface.ts";
import {AGENT_HISTORY_AGENT_IDS} from "@pkg/constants/src/agentHistory.constant.ts";

import type {AgentIdValueObject} from "@/valueObjects/agentId.valueObject.ts";
import type {ProjectPathValueObject} from "@/valueObjects/projectPath.valueObject.ts";

type ConversationReader =
  | ClaudeHistoryUtils["Service"]["listClaudeConversations"]
  | CodexHistoryUtils["Service"]["listCodexConversations"]
  | CopilotHistoryUtils["Service"]["listCopilotConversations"]
  | OpenCodeHistoryUtils["Service"]["listOpenCodeConversations"];

export class AgentHistoryInfraService extends Context.Service<AgentHistoryInfraService>()(
  "aggregor-app/infrastructure/services/agentHistory/agentHistory.infraService/AgentHistoryInfraService",
  {
    make: Effect.fn("AgentHistoryInfraService.make")(function* () {
      const claudeHistoryUtils = yield* ClaudeHistoryUtils;
      const codexHistoryUtils = yield* CodexHistoryUtils;
      const copilotHistoryUtils = yield* CopilotHistoryUtils;
      const openCodeHistoryUtils = yield* OpenCodeHistoryUtils;
      const conversationReaders: Readonly<Record<string, ConversationReader>> = {
        [AGENT_HISTORY_AGENT_IDS.CLAUDE]: claudeHistoryUtils.listClaudeConversations,
        [AGENT_HISTORY_AGENT_IDS.CODEX]: codexHistoryUtils.listCodexConversations,
        [AGENT_HISTORY_AGENT_IDS.COPILOT]: copilotHistoryUtils.listCopilotConversations,
        [AGENT_HISTORY_AGENT_IDS.OPENCODE]: openCodeHistoryUtils.listOpenCodeConversations
      };

      const listAgentConversations = Effect.fn("AgentHistoryInfraService.listAgentConversations")(function* (
        agentId: AgentIdValueObject,
        folderPath: ProjectPathValueObject
      ) {
        yield* Effect.annotateCurrentSpan({agentId, folderPath});
        const conversationReader = yield* Result.fromNullishOr(conversationReaders[agentId], () =>
          IAgentHistoryInfraServiceErrors.AgentHistoryNotReadError.make({agentId})
        ).pipe(Effect.fromResult);
        const agentConversations = yield* conversationReader(folderPath).pipe(
          Effect.catchTag("AgentHistoryNotFoundError", () => Effect.succeed([])),
          Effect.mapError((cause) => IAgentHistoryInfraServiceErrors.AgentHistoryReadFailedError.make({agentId, cause}))
        );
        yield* Effect.annotateCurrentSpan({conversationCount: agentConversations.length});

        return agentConversations;
      });

      return {listAgentConversations};
    })
  }
) {
  public static readonly layer = Layer.effect(IAgentHistoryInfraService, this.make()).pipe(
    Layer.provide([
      ClaudeHistoryUtils.layer,
      CodexHistoryUtils.layer,
      CopilotHistoryUtils.layer,
      OpenCodeHistoryUtils.layer,
      NodeServices.layer
    ])
  );
}
