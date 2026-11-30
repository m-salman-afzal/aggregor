import {Context, Effect, Layer, Match} from "effect";

import {WHATS_NEW_ERRORS} from "@pkg/constants/src/whatsNew.constant.ts";

import type {WhatsNewService} from "@/services/whatsNew.service.ts";

type WhatsNewCommandError = Effect.Error<WhatsNewService["Service"]["markWhatsNewSeen"]>;

export class WhatsNewErrorMessage extends Context.Service<WhatsNewErrorMessage>()(
  "aggregor-app/presentation/errorMessages/whatsNew.errorMessage/WhatsNewErrorMessage",
  {
    make: Effect.fn("WhatsNewErrorMessage.make")(function* () {
      const getWhatsNewCommandErrorMessage = Effect.fn("WhatsNewErrorMessage.getWhatsNewCommandErrorMessage")(
        function* (whatsNewCommandError: WhatsNewCommandError) {
          return Match.valueTags(whatsNewCommandError, {
            SeenVersionNotSavedError: () => ({message: WHATS_NEW_ERRORS.SEEN_VERSION_NOT_SAVED})
          });
        }
      );

      return {getWhatsNewCommandErrorMessage};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make());
}
