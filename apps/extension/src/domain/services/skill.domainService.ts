import {Array, Context, Effect, Layer, Order, String} from "effect";

const VERSION_PART_SEPARATOR = ".";

export class SkillDomainService extends Context.Service<SkillDomainService>()(
  "aggregor-app/domain/services/skill.domainService/SkillDomainService",
  {
    make: Effect.fn("SkillDomainService.make")(function* () {
      const readVersionParts = Effect.fn("SkillDomainService.readVersionParts")(function* (
        version: string,
        partCount: number
      ) {
        const versionParts = String.isEmpty(version)
          ? []
          : Array.map(String.split(VERSION_PART_SEPARATOR)(version), Number);

        return Array.pad(versionParts, partCount, 0);
      });

      // A skill without a version predates versioned releases, so it is older than any app.
      const isSkillVersionOlder = Effect.fn("SkillDomainService.isSkillVersionOlder")(function* (
        skillVersion: string,
        appVersion: string
      ) {
        const partCount = Math.max(
          String.split(VERSION_PART_SEPARATOR)(skillVersion).length,
          String.split(VERSION_PART_SEPARATOR)(appVersion).length
        );
        const skillVersionParts = yield* readVersionParts(skillVersion, partCount);
        const appVersionParts = yield* readVersionParts(appVersion, partCount);

        return Order.isLessThan(Array.makeOrder(Order.Number))(skillVersionParts, appVersionParts);
      });

      return {isSkillVersionOlder};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make());
}
