import {Array, Context, Effect, Layer, Schema} from "effect";
import {FetchHttpClient, HttpClient, HttpClientRequest, HttpClientResponse} from "effect/http";

import {
  IAppVersionInfraService,
  IAppVersionInfraServiceErrors
} from "@/interfaces/appVersion.infraService.interface.ts";
import {APP_RELEASES} from "@pkg/constants/src/whatsNew.constant.ts";
import {VsCodeApi} from "@pkg/vscode/src/vscode.api.ts";

const AppPackageJsonSchema = Schema.Struct({version: Schema.String});

const ExtensionQueryReplySchema = Schema.Struct({
  results: Schema.Array(
    Schema.Struct({
      extensions: Schema.Array(Schema.Struct({versions: Schema.Array(Schema.Struct({version: Schema.String}))}))
    })
  )
});

export class AppVersionInfraService extends Context.Service<AppVersionInfraService>()(
  "aggregor-app/infrastructure/services/vscode/appVersion.infraService/AppVersionInfraService",
  {
    make: Effect.fn("AppVersionInfraService.make")(function* () {
      const vsCodeApi = yield* VsCodeApi;
      const unfilteredHttpClient = yield* HttpClient.HttpClient;
      const httpClient = HttpClient.filterStatusOk(unfilteredHttpClient);

      const readInstalledVersion = Effect.fn("AppVersionInfraService.readInstalledVersion")(function* () {
        const appExtension = vsCodeApi.extensions.getExtension(vsCodeApi.extensionId);
        const appPackageJson = yield* Schema.decodeUnknownEffect(AppPackageJsonSchema)(
          appExtension === undefined ? {} : appExtension.packageJSON
        );

        return appPackageJson.version;
      }, Effect.orDie);

      // Each platform's VSIX is its own version entry, so the same version can repeat.
      const listPublishedVersions = Effect.fn("AppVersionInfraService.listPublishedVersions")(
        function* () {
          const queryRequest = HttpClientRequest.post(APP_RELEASES.QUERY_URL, {
            headers: {accept: APP_RELEASES.QUERY_ACCEPT_HEADER}
          }).pipe(HttpClientRequest.bodyText(APP_RELEASES.QUERY_BODY(vsCodeApi.extensionId), "application/json"));
          const queryResponse = yield* httpClient.execute(queryRequest);
          const extensionQueryReply =
            yield* HttpClientResponse.schemaBodyJson(ExtensionQueryReplySchema)(queryResponse);

          return Array.dedupe(
            Array.flatMap(extensionQueryReply.results, (queryResult) =>
              Array.flatMap(queryResult.extensions, (publishedExtension) =>
                Array.map(publishedExtension.versions, (publishedVersion) => publishedVersion.version)
              )
            )
          );
        },
        Effect.mapError((cause) => IAppVersionInfraServiceErrors.PublishedVersionsNotReadError.make({cause}))
      );

      const openAppExtensionPage = Effect.fn("AppVersionInfraService.openAppExtensionPage")(function* () {
        yield* Effect.promise(() =>
          vsCodeApi.commands.executeCommand(APP_RELEASES.OPEN_EXTENSION_COMMAND, vsCodeApi.extensionId)
        );
      });

      return {
        listPublishedVersions: listPublishedVersions(),
        openAppExtensionPage: openAppExtensionPage(),
        readInstalledVersion: readInstalledVersion()
      };
    })
  }
) {
  public static readonly layer = Layer.effect(IAppVersionInfraService, this.make()).pipe(
    Layer.provide(FetchHttpClient.layer)
  );
}
