import {Schema} from "effect";

import {BaseEntity} from "@/entities/base/base.entity.ts";

export class ReviewCommentEntity extends BaseEntity.extend<ReviewCommentEntity>("ReviewComment")({
  body: Schema.String,
  endLine: Schema.Int,
  filePath: Schema.String,
  fileVersionDocumentUri: Schema.optional(Schema.String),
  fileVersionLinesText: Schema.optional(Schema.String),
  fileVersionName: Schema.optional(Schema.String),
  startLine: Schema.Int
}) {
  public get lineRange(): string {
    return this.startLine === this.endLine ? `${this.startLine}` : `${this.startLine}-${this.endLine}`;
  }
}
