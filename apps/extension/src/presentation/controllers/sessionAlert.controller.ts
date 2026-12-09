import {Context, Effect, Layer} from "effect";

import {SessionAlertService} from "@/services/sessionAlert.service.ts";

export class SessionAlertController extends Context.Service<SessionAlertController>()(
  "aggregor-app/presentation/controllers/sessionAlert.controller/SessionAlertController",
  {
    make: Effect.fn("SessionAlertController.make")(function* () {
      const sessionAlertService = yield* SessionAlertService;

      const watchSessionAlertsForSessionAlertsView = Effect.fn(
        "SessionAlertController.watchSessionAlertsForSessionAlertsView"
      )(function* () {
        return yield* sessionAlertService.watchSessionAlerts;
      });

      return {watchSessionAlertsForSessionAlertsView: watchSessionAlertsForSessionAlertsView()};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make());
}
