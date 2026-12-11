import {Context, Schema} from "effect";

import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";

import type {Effect} from "effect";

export interface CommentThreadLocation {
  readonly endLine: number;
  readonly filePath: string;
  readonly fileVersionDocumentUri: string | undefined;
}

export class IEditorInfraServiceErrors extends TaggedErrors({
  DocumentNotShownError: {cause: Schema.Unknown}
}) {}

export class IEditorInfraService extends Context.Service<
  IEditorInfraService,
  {
    readonly showCommentThread: (
      commentThreadLocation: CommentThreadLocation
    ) => Effect.Effect<void, IEditorInfraServiceErrors["DocumentNotShownError"]>;
  }
>()("aggregor-app/application/interfaces/editor.infraService.interface/IEditorInfraService") {}
