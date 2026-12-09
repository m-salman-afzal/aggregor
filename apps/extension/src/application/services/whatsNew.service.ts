import {Array, Context, Effect, Layer, PubSub, Result, Schedule, Stream, SubscriptionRef} from "effect";

import {AppVersionDomainService} from "@/domainServices/appVersion.domainService.ts";
import {IAppVersionInfraService} from "@/interfaces/appVersion.infraService.interface.ts";
import {IWhatsNewInfraService} from "@/interfaces/whatsNew.infraService.interface.ts";
import {APP_RELEASES} from "@pkg/constants/src/whatsNew.constant.ts";

import type {WhatsNewReleaseDto} from "@/dtos/whatsNew.dto.ts";
import type {ReleaseNotes} from "@/interfaces/whatsNew.infraService.interface.ts";

export class WhatsNewService extends Context.Service<WhatsNewService>()(
  "aggregor-app/application/services/whatsNew.service/WhatsNewService",
  {
    make: Effect.fn("WhatsNewService.make")(function* () {
      const whatsNewInfraService = yield* IWhatsNewInfraService;
      const appVersionInfraService = yield* IAppVersionInfraService;
      const appVersionDomainService = yield* AppVersionDomainService;
      const whatsNewRequests = yield* PubSub.unbounded<true>();
      // "" while the installed version is the newest published one.
      const availableVersion = yield* SubscriptionRef.make("");

      const makeWhatsNewRelease = Effect.fn("WhatsNewService.makeWhatsNewRelease")(function* (
        releaseNotes: ReleaseNotes
      ) {
        const whatsNewRelease: WhatsNewReleaseDto = {
          isUnreleased: releaseNotes.isUnreleased,
          items: Array.map(releaseNotes.items, (releaseNoteItem) => ({...releaseNoteItem})),
          version: releaseNotes.version
        };

        return whatsNewRelease;
      });

      // The next release's notes lead, so an F5 build previews them; a released version never shows them.
      const listWhatsNewReleases = Effect.fn("WhatsNewService.listWhatsNewReleases")(function* () {
        const releaseNotes = yield* whatsNewInfraService.listReleaseNotes;
        const notesWithItems = Array.filter(releaseNotes, (notes) => notes.items.length > 0);
        const releasedNotes = Array.filter(notesWithItems, (notes) => !notes.isUnreleased);
        const newestFirstVersions = yield* appVersionDomainService.sortVersionsNewestFirst(
          Array.map(releasedNotes, (notes) => notes.version)
        );
        const newestFirstNotes = [
          ...Array.filter(notesWithItems, (notes) => notes.isUnreleased),
          ...Array.flatMap(newestFirstVersions, (version) =>
            Array.filter(releasedNotes, (notes) => notes.version === version)
          )
        ];

        return yield* Effect.forEach(newestFirstNotes, (notes) => makeWhatsNewRelease(notes), {
          concurrency: "unbounded"
        });
      });

      const isReleaseUnseen = Effect.fn("WhatsNewService.isReleaseUnseen")(function* (
        whatsNewRelease: WhatsNewReleaseDto,
        seenVersion: string,
        installedVersion: string
      ) {
        const isAfterSeen = yield* appVersionDomainService.isVersionOlder(seenVersion, whatsNewRelease.version);
        const isAfterInstalled = yield* appVersionDomainService.isVersionOlder(
          installedVersion,
          whatsNewRelease.version
        );

        return !whatsNewRelease.isUnreleased && isAfterSeen && !isAfterInstalled;
      });

      // A first install has nothing new to show: it only records the version it starts on.
      const listUnseenWhatsNewReleases = Effect.fn("WhatsNewService.listUnseenWhatsNewReleases")(function* () {
        const installedVersion = yield* appVersionInfraService.readInstalledVersion;
        const seenVersion = yield* Effect.result(whatsNewInfraService.readSeenVersion);
        yield* Effect.annotateCurrentSpan({installedVersion, seenVersion: Result.getOrElse(seenVersion, () => "")});
        if (Result.isFailure(seenVersion)) {
          yield* Effect.ignore(whatsNewInfraService.saveSeenVersion(installedVersion), {log: "Warn"});

          return [];
        }
        if (seenVersion.success === installedVersion) return [];
        const whatsNewReleases = yield* listWhatsNewReleases();

        return yield* Effect.filter(whatsNewReleases, (whatsNewRelease) =>
          isReleaseUnseen(whatsNewRelease, seenVersion.success, installedVersion)
        );
      });

      const markWhatsNewSeen = Effect.fn("WhatsNewService.markWhatsNewSeen")(function* () {
        const installedVersion = yield* appVersionInfraService.readInstalledVersion;
        yield* whatsNewInfraService.saveSeenVersion(installedVersion);
      });

      const requestWhatsNew = Effect.fn("WhatsNewService.requestWhatsNew")(function* () {
        yield* PubSub.publish(whatsNewRequests, true);
      });

      const watchWhatsNewRequests = Effect.fn("WhatsNewService.watchWhatsNewRequests")(function* () {
        return Stream.fromPubSub(whatsNewRequests);
      });

      // A failed read keeps what the last one found, and the next hour tries again.
      const checkAvailableVersion = Effect.fn("WhatsNewService.checkAvailableVersion")(
        function* () {
          const publishedVersions = yield* appVersionInfraService.listPublishedVersions;
          const newestVersion = yield* appVersionDomainService.findNewestVersion(publishedVersions);
          const installedVersion = yield* appVersionInfraService.readInstalledVersion;
          const isUpdateAvailable = yield* appVersionDomainService.isVersionOlder(installedVersion, newestVersion);
          yield* Effect.annotateCurrentSpan({installedVersion, isUpdateAvailable, newestVersion});
          yield* SubscriptionRef.set(availableVersion, isUpdateAvailable ? newestVersion : "");
        },
        Effect.catchTag("PublishedVersionsNotReadError", (readError) =>
          Effect.logWarning("Could not read Aggregor's published versions", readError)
        )
      );

      const startAvailableVersionCheck = Effect.fn("WhatsNewService.startAvailableVersionCheck")(function* () {
        yield* checkAvailableVersion().pipe(
          Effect.repeat(Schedule.spaced(APP_RELEASES.CHECK_INTERVAL)),
          Effect.forkScoped
        );
      });

      const watchAvailableVersion = Effect.fn("WhatsNewService.watchAvailableVersion")(function* () {
        return SubscriptionRef.changes(availableVersion);
      });

      return {
        listUnseenWhatsNewReleases: listUnseenWhatsNewReleases(),
        listWhatsNewReleases: listWhatsNewReleases(),
        markWhatsNewSeen: markWhatsNewSeen(),
        openAppUpdate: appVersionInfraService.openAppExtensionPage,
        readAvailableVersion: SubscriptionRef.get(availableVersion),
        requestWhatsNew: requestWhatsNew(),
        startAvailableVersionCheck: startAvailableVersionCheck(),
        watchAvailableVersion: watchAvailableVersion(),
        watchWhatsNewRequests: watchWhatsNewRequests()
      };
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make());
}
