import {integer, sqliteTable, text} from "drizzle-orm/sqlite-core";

import {BASE_COLUMNS} from "@/models/base.model.ts";

export const ReviewCommentTableModel = sqliteTable("reviewComments", {
  ...BASE_COLUMNS,
  body: text().notNull(),
  endLine: integer().notNull(),
  filePath: text().notNull(),
  fileVersionDocumentUri: text(),
  fileVersionLinesText: text(),
  fileVersionName: text(),
  startLine: integer().notNull()
});
