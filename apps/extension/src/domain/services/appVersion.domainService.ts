import {Array, Context, Effect, Layer, Order, String} from "effect";

const VERSION_PART_SEPARATOR = ".";

export class AppVersionDomainService extends Context.Service<AppVersionDomainService>()(
  "aggregor-app/domain/services/appVersion.domainService/AppVersionDomainService",
  {
    make: Effect.fn("AppVersionDomainService.make")(function* () {
      const readVersionParts = Effect.fn("AppVersionDomainService.readVersionParts")(function* (
        version: string,
        partCount: number
      ) {
        const versionParts = String.isEmpty(version)
          ? []
          : Array.map(String.split(VERSION_PART_SEPARATOR)(version), Number);

        return Array.pad(versionParts, partCount, 0);
      });

      // An empty version predates versioned releases, so it is older than any other.
      const isVersionOlder = Effect.fn("AppVersionDomainService.isVersionOlder")(function* (
        version: string,
        comparedVersion: string
      ) {
        const partCount = Math.max(
          String.split(VERSION_PART_SEPARATOR)(version).length,
          String.split(VERSION_PART_SEPARATOR)(comparedVersion).length
        );
        const versionParts = yield* readVersionParts(version, partCount);
        const comparedVersionParts = yield* readVersionParts(comparedVersion, partCount);

        return Order.isLessThan(Array.makeOrder(Order.Number))(versionParts, comparedVersionParts);
      });

      const findNewestVersion = Effect.fn("AppVersionDomainService.findNewestVersion")(function* (
        versions: readonly string[]
      ) {
        const keepNewestVersion = Effect.reduce(
          () => "",
          (newestVersion: string, version: string) =>
            Effect.map(isVersionOlder(newestVersion, version), (isNewer) => (isNewer ? version : newestVersion))
        );

        return yield* keepNewestVersion(versions);
      });

      const sortVersionsNewestFirst = Effect.fn("AppVersionDomainService.sortVersionsNewestFirst")(function* (
        versions: readonly string[]
      ) {
        const partCount = Math.max(
          0,
          ...Array.map(versions, (version) => String.split(VERSION_PART_SEPARATOR)(version).length)
        );
        const versionParts = yield* Effect.forEach(versions, (version) => readVersionParts(version, partCount), {
          concurrency: "unbounded"
        });
        const newestFirstOrder = Order.flip(
          Order.mapInput(
            Array.makeOrder(Order.Number),
            (versionEntry: readonly [string, readonly number[]]) => versionEntry[1]
          )
        );

        return Array.map(
          Array.sort(Array.zip(versions, versionParts), newestFirstOrder),
          (versionEntry) => versionEntry[0]
        );
      });

      return {findNewestVersion, isVersionOlder, sortVersionsNewestFirst};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make());
}
