import {NodeServices} from "@effect/platform-node";
import {SqliteClient} from "@effect/sql-sqlite-node";
import {Array, Config, Context, Effect, Layer, Schema, String} from "effect";
import {FileSystem} from "effect/FileSystem";
import {Path} from "effect/Path";
import {make as makeReactivity, Reactivity} from "effect/reactivity/Reactivity";
import {SqlSchema} from "effect/sql";

import {AgentHistoryUtils} from "@/infraServices/agentHistory/agentHistory.utils.ts";
import {OPENCODE_HISTORY} from "@pkg/constants/src/agentHistory.constant.ts";

import type {AgentConversation} from "@/interfaces/agentHistory.infraService.interface.ts";

const OpenCodeSessionRowSchema = Schema.Struct({
  firstPrompt: Schema.NullOr(Schema.String),
  id: Schema.String,
  title: Schema.NullOr(Schema.String),
  updatedAt: Schema.Finite
});

type OpenCodeSessionRow = typeof OpenCodeSessionRowSchema.Type;

export class OpenCodeHistoryUtils extends Context.Service<OpenCodeHistoryUtils>()(
  "aggregor-app/infrastructure/services/agentHistory/openCodeHistory.utils/OpenCodeHistoryUtils",
  {
    make: Effect.fn("OpenCodeHistoryUtils.make")(function* () {
      const agentHistoryUtils = yield* AgentHistoryUtils;
      const fileSystem = yield* FileSystem;
      const path = yield* Path;

      // OPENCODE_DB names the database in place of opencode.db, as a path or a file name in OpenCode's data folder.
      const findOpenCodeDatabasePath = Effect.fn("OpenCodeHistoryUtils.findOpenCodeDatabasePath")(function* () {
        const dataHomePath = yield* agentHistoryUtils.readFolderFromEnvironment(
          OPENCODE_HISTORY.DATA_HOME_ENV,
          OPENCODE_HISTORY.DEFAULT_DATA_HOME
        );
        const configuredDatabase = yield* Config.String(OPENCODE_HISTORY.DATABASE_ENV).pipe(
          Config.withDefault(""),
          Effect.orDie
        );
        if (path.isAbsolute(configuredDatabase)) return configuredDatabase;

        return path.join(
          dataHomePath,
          OPENCODE_HISTORY.FOLDER_NAME,
          configuredDatabase === "" ? OPENCODE_HISTORY.DATABASE_FILE_NAME : configuredDatabase
        );
      });

      const decodeOpenCodeConversation = Effect.fn("OpenCodeHistoryUtils.decodeOpenCodeConversation")(function* (
        openCodeSessionRow: {readonly firstPrompt: string} & OpenCodeSessionRow
      ) {
        const agentConversation: AgentConversation = {
          agentSessionId: String.startsWith(OPENCODE_HISTORY.SESSION_ID_PREFIX)(openCodeSessionRow.id)
            ? String.slice(OPENCODE_HISTORY.SESSION_ID_PREFIX.length)(openCodeSessionRow.id)
            : openCodeSessionRow.id,
          title: yield* agentHistoryUtils.formatTextAsOneLineTitle(
            openCodeSessionRow.title === null || openCodeSessionRow.title === ""
              ? openCodeSessionRow.firstPrompt
              : openCodeSessionRow.title
          ),
          updatedAtMillis: openCodeSessionRow.updatedAt
        };

        return agentConversation;
      });

      // A child session is a subagent's.
      const listOpenCodeConversations = Effect.fn("OpenCodeHistoryUtils.listOpenCodeConversations")(
        function* (folderPath: string) {
          const databaseFilePath = yield* findOpenCodeDatabasePath();
          yield* Effect.annotateCurrentSpan({databaseFilePath});
          const isDatabaseFound = yield* fileSystem.exists(databaseFilePath);
          if (!isDatabaseFound) return [];
          const openCodeSql = yield* SqliteClient.make({filename: databaseFilePath, readonly: true});
          const openCodeSessionRows = yield* SqlSchema.findAll({
            execute: (sessionFolderPath) => openCodeSql`
              SELECT session.id, session.title, session.time_updated AS updatedAt,
                (SELECT json_extract(message.data, '$.text') FROM session_message AS message
                  WHERE message.session_id = session.id AND message.type = 'user' ORDER BY message.seq LIMIT 1) AS firstPrompt
              FROM session_v2 AS session
              WHERE session.directory = ${sessionFolderPath} AND session.parent_id IS NULL AND session.time_archived IS NULL`,
            Request: Schema.String,
            Result: OpenCodeSessionRowSchema
          })(folderPath);

          return yield* Effect.forEach(
            Array.filter(
              openCodeSessionRows,
              (
                openCodeSessionRow
              ): openCodeSessionRow is {
                readonly firstPrompt: string;
              } & OpenCodeSessionRow => openCodeSessionRow.firstPrompt !== null
            ),
            decodeOpenCodeConversation,
            {concurrency: "unbounded"}
          );
        },
        Effect.scoped,
        Effect.provideServiceEffect(Reactivity, makeReactivity)
      );

      return {listOpenCodeConversations};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(
    Layer.provide([AgentHistoryUtils.layer, NodeServices.layer])
  );
}
