import {Schema} from "effect";

export const WhatsNewItemDtoSchema = Schema.Struct({
  clipFileName: Schema.optionalKey(Schema.String),
  description: Schema.String,
  title: Schema.String
});

export type WhatsNewItemDto = typeof WhatsNewItemDtoSchema.Type;

export const WhatsNewReleaseDtoSchema = Schema.Struct({
  isUnreleased: Schema.Boolean,
  items: Schema.Array(WhatsNewItemDtoSchema),
  version: Schema.String
});

export type WhatsNewReleaseDto = typeof WhatsNewReleaseDtoSchema.Type;
