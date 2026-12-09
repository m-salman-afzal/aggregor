import {NodeServices} from "@effect/platform-node";
import {SqliteClient} from "@effect/sql-sqlite-node";
import {Config, Context, Effect, Layer, Schema} from "effect";
import {FileSystem} from "effect/FileSystem";
import {Path} from "effect/Path";
import {make as makeReactivity, Reactivity} from "effect/reactivity/Reactivity";
import {SqlSchema} from "effect/sql";

import {AgentHistoryUtils} from "@/infraServices/agentHistory/agentHistory.utils.ts";
import {CODEX_HISTORY} from "@pkg/constants/src/agentHistory.constant.ts";

import type {AgentConversation} from "@/interfaces/agentHistory.infraService.interface.ts";

const CodexThreadRowSchema = Schema.Struct({
  firstUserMessage: Schema.String,
  id: Schema.String,
  name: Schema.NullOr(Schema.String),
  updatedAt: Schema.Finite
});

type CodexThreadRow = typeof CodexThreadRowSchema.Type;

export class CodexHistoryUtils extends Context.Service<CodexHistoryUtils>()(
  "aggregor-app/infrastructure/services/agentHistory/codexHistory.utils/CodexHistoryUtils",
  {
    make: Effect.fn("CodexHistoryUtils.make")(function* () {
      const agentHistoryUtils = yield* AgentHistoryUtils;
      const fileSystem = yield* FileSystem;
      const path = yield* Path;

      const findCodexDatabasePath = Effect.fn("CodexHistoryUtils.findCodexDatabasePath")(function* () {
        const codexHomePath = yield* agentHistoryUtils.readFolderFromEnvironment(
          CODEX_HISTORY.HOME_ENV,
          CODEX_HISTORY.DEFAULT_HOME_FOLDER
        );
        const sqliteHomePath = yield* Config.String(CODEX_HISTORY.SQLITE_HOME_ENV).pipe(
          Config.withDefault(""),
          Effect.orDie
        );

        return path.join(sqliteHomePath === "" ? codexHomePath : sqliteHomePath, CODEX_HISTORY.DATABASE_FILE_NAME);
      });

      const decodeCodexConversation = Effect.fn("CodexHistoryUtils.decodeCodexConversation")(function* (
        codexThreadRow: CodexThreadRow
      ) {
        const agentConversation: AgentConversation = {
          agentSessionId: codexThreadRow.id,
          title: yield* agentHistoryUtils.formatTextAsOneLineTitle(
            codexThreadRow.name === null || codexThreadRow.name === ""
              ? codexThreadRow.firstUserMessage
              : codexThreadRow.name
          ),
          updatedAtMillis: codexThreadRow.updatedAt * 1000
        };

        return agentConversation;
      });

      // Codex's own list leaves out empty threads, subagents', and those started by exec or an MCP client.
      const listCodexConversations = Effect.fn("CodexHistoryUtils.listCodexConversations")(
        function* (folderPath: string) {
          const databaseFilePath = yield* findCodexDatabasePath();
          yield* Effect.annotateCurrentSpan({databaseFilePath});
          const isDatabaseFound = yield* fileSystem.exists(databaseFilePath);
          if (!isDatabaseFound) return [];
          const codexSql = yield* SqliteClient.make({filename: databaseFilePath, readonly: true});
          const codexThreadRows = yield* SqlSchema.findAll({
            execute: (threadFolderPath) => codexSql`
              SELECT id, name, first_user_message AS firstUserMessage, updated_at AS updatedAt
              FROM threads
              WHERE cwd = ${threadFolderPath} AND archived = 0 AND first_user_message <> ''
                AND source IN ('cli', 'vscode')
                AND id NOT IN (SELECT child_thread_id FROM thread_spawn_edges)`,
            Request: Schema.String,
            Result: CodexThreadRowSchema
          })(folderPath);

          return yield* Effect.forEach(codexThreadRows, decodeCodexConversation, {concurrency: "unbounded"});
        },
        Effect.scoped,
        Effect.provideServiceEffect(Reactivity, makeReactivity)
      );

      return {listCodexConversations};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(
    Layer.provide([AgentHistoryUtils.layer, NodeServices.layer])
  );
}
