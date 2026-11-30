import {Context, Effect, Layer, Schema} from "effect";

import {WhatsNewErrorMessage} from "@/errorMessages/whatsNew.errorMessage.ts";
import {RegisterCommandMiddleware} from "@/middlewares/registerCommand.middleware.ts";
import {WhatsNewService} from "@/services/whatsNew.service.ts";
import {WHATS_NEW_COMMANDS} from "@pkg/constants/src/whatsNew.constant.ts";

export class WhatsNewController extends Context.Service<WhatsNewController>()(
  "aggregor-app/presentation/controllers/whatsNew.controller/WhatsNewController",
  {
    make: Effect.fn("WhatsNewController.make")(function* () {
      const registerCommandMiddleware = yield* RegisterCommandMiddleware;
      const whatsNewService = yield* WhatsNewService;
      const whatsNewErrorMessage = yield* WhatsNewErrorMessage;

      const showWhatsNewWhenAsked = Effect.fn("WhatsNewController.showWhatsNewWhenAsked")(function* () {
        yield* whatsNewService.requestWhatsNew;
      });

      const markWhatsNewSeenWhenClosed = Effect.fn("WhatsNewController.markWhatsNewSeenWhenClosed")(function* () {
        yield* whatsNewService.markWhatsNewSeen;
      });

      const openAppUpdateWhenAsked = Effect.fn("WhatsNewController.openAppUpdateWhenAsked")(function* () {
        yield* whatsNewService.openAppUpdate;
      });

      const listWhatsNewReleasesForSessionsView = Effect.fn("WhatsNewController.listWhatsNewReleasesForSessionsView")(
        function* () {
          return yield* whatsNewService.listWhatsNewReleases;
        }
      );

      const listUnseenWhatsNewReleasesForSessionsView = Effect.fn(
        "WhatsNewController.listUnseenWhatsNewReleasesForSessionsView"
      )(function* () {
        return yield* whatsNewService.listUnseenWhatsNewReleases;
      });

      const watchWhatsNewRequestsForSessionsView = Effect.fn("WhatsNewController.watchWhatsNewRequestsForSessionsView")(
        function* () {
          return yield* whatsNewService.watchWhatsNewRequests;
        }
      );

      const readAvailableVersionForSessionsView = Effect.fn("WhatsNewController.readAvailableVersionForSessionsView")(
        function* () {
          return yield* whatsNewService.readAvailableVersion;
        }
      );

      const watchAvailableVersionForSessionsView = Effect.fn("WhatsNewController.watchAvailableVersionForSessionsView")(
        function* () {
          return yield* whatsNewService.watchAvailableVersion;
        }
      );

      yield* registerCommandMiddleware.registerCommand({
        commandId: WHATS_NEW_COMMANDS.SHOW,
        controller: showWhatsNewWhenAsked,
        getCommandErrorMessage: whatsNewErrorMessage.getWhatsNewCommandErrorMessage,
        requestSchema: Schema.Void
      });
      yield* registerCommandMiddleware.registerCommand({
        commandId: WHATS_NEW_COMMANDS.MARK_SEEN,
        controller: markWhatsNewSeenWhenClosed,
        getCommandErrorMessage: whatsNewErrorMessage.getWhatsNewCommandErrorMessage,
        requestSchema: Schema.Void
      });
      yield* registerCommandMiddleware.registerCommand({
        commandId: WHATS_NEW_COMMANDS.OPEN_APP_UPDATE,
        controller: openAppUpdateWhenAsked,
        getCommandErrorMessage: whatsNewErrorMessage.getWhatsNewCommandErrorMessage,
        requestSchema: Schema.Void
      });

      return {
        listUnseenWhatsNewReleasesForSessionsView: listUnseenWhatsNewReleasesForSessionsView(),
        listWhatsNewReleasesForSessionsView: listWhatsNewReleasesForSessionsView(),
        readAvailableVersionForSessionsView: readAvailableVersionForSessionsView(),
        watchAvailableVersionForSessionsView: watchAvailableVersionForSessionsView(),
        watchWhatsNewRequestsForSessionsView: watchWhatsNewRequestsForSessionsView()
      };
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(
    Layer.provide([WhatsNewErrorMessage.layer, RegisterCommandMiddleware.layer])
  );
}
