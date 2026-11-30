import {Context, Schema} from "effect";

import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";

import type {Effect} from "effect";

export interface ReleaseNoteItem {
  // Relative to the notes' folder, as the Markdown links it, so a preview of the file shows it too.
  readonly clipPath?: string;
  readonly description: string;
  readonly title: string;
}

// The next release's notes have no version yet.
export interface ReleaseNotes {
  readonly isUnreleased: boolean;
  readonly items: readonly ReleaseNoteItem[];
  readonly version: string;
}

export class IWhatsNewInfraServiceErrors extends TaggedErrors({
  SeenVersionNotFoundError: {},
  SeenVersionNotSavedError: {cause: Schema.Unknown}
}) {}

export class IWhatsNewInfraService extends Context.Service<
  IWhatsNewInfraService,
  {
    // A note that can't be read is left out.
    readonly listReleaseNotes: Effect.Effect<readonly ReleaseNotes[]>;
    readonly readSeenVersion: Effect.Effect<string, IWhatsNewInfraServiceErrors["SeenVersionNotFoundError"]>;
    readonly saveSeenVersion: (
      version: string
    ) => Effect.Effect<void, IWhatsNewInfraServiceErrors["SeenVersionNotSavedError"]>;
  }
>()("aggregor-app/application/interfaces/whatsNew.infraService.interface/IWhatsNewInfraService") {}
