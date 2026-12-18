import {Array, Context, Effect, Layer, Result} from "effect";

import {RequiredToolsController} from "@/controllers/requiredTools.controller.ts";
import {
  REQUIRED_TOOL_NEEDS,
  REQUIRED_TOOLS_COMMANDS,
  REQUIRED_TOOLS_LABELS,
  REQUIRED_TOOLS_NOTICES,
  TOOL_INSTALL_PAGES
} from "@pkg/constants/src/requiredTools.constant.ts";
import {StreamListenerUtils} from "@pkg/streams/src/streamListener.utils.ts";
import {VsCodeApi} from "@pkg/vscode/src/vscode.api.ts";

import type {MissingToolDto, MissingToolsDto} from "@/dtos/requiredTools.dto.ts";

export class RequiredToolsNoticesView extends Context.Service<RequiredToolsNoticesView>()(
  "aggregor-app/presentation/views/requiredToolsNotices/requiredToolsNotices.view/RequiredToolsNoticesView",
  {
    make: Effect.fn("RequiredToolsNoticesView.make")(function* () {
      const streamListenerUtils = yield* StreamListenerUtils;
      const requiredToolsController = yield* RequiredToolsController;
      const vsCodeApi = yield* VsCodeApi;

      const describeToolNeed = Effect.fn("RequiredToolsNoticesView.describeToolNeed")(function* (
        missingTool: MissingToolDto
      ) {
        return missingTool.foundVersion === undefined
          ? REQUIRED_TOOL_NEEDS.tmux
          : REQUIRED_TOOL_NEEDS.tmuxTooOld(missingTool.foundVersion);
      });

      const offerInstallPages = Effect.fn("RequiredToolsNoticesView.offerInstallPages")(function* (
        missingToolsDto: MissingToolsDto,
        toolNeeds: string
      ) {
        const pageLabels = Array.map(missingToolsDto.missingTools, (missingTool) =>
          REQUIRED_TOOLS_LABELS.INSTALL_PAGE(missingTool.toolName)
        );
        const pickedAction = yield* Effect.promise(() =>
          vsCodeApi.window.showInformationMessage(
            REQUIRED_TOOLS_NOTICES.MISSING_WITHOUT_PACKAGE_MANAGER(toolNeeds),
            ...pageLabels
          )
        );
        const pickedTool = Result.fromOption(
          Array.findFirst(
            missingToolsDto.missingTools,
            (missingTool) => REQUIRED_TOOLS_LABELS.INSTALL_PAGE(missingTool.toolName) === pickedAction
          ),
          () => undefined
        );
        if (Result.isFailure(pickedTool)) return;

        yield* Effect.promise(() =>
          vsCodeApi.env.openExternal(vsCodeApi.Uri.parse(TOOL_INSTALL_PAGES[pickedTool.success.toolName]))
        );
      });

      const offerInstallCommand = Effect.fn("RequiredToolsNoticesView.offerInstallCommand")(function* (
        toolNeeds: string,
        installCommandLine: string
      ) {
        const pickedAction = yield* Effect.promise(() =>
          vsCodeApi.window.showInformationMessage(
            REQUIRED_TOOLS_NOTICES.MISSING(toolNeeds, installCommandLine),
            REQUIRED_TOOLS_LABELS.INSTALL
          )
        );

        if (pickedAction === REQUIRED_TOOLS_LABELS.INSTALL)
          yield* Effect.promise(() => vsCodeApi.commands.executeCommand(REQUIRED_TOOLS_COMMANDS.INSTALL));
      });

      const offerInstall = Effect.fn("RequiredToolsNoticesView.offerInstall")(function* (
        missingToolsDto: MissingToolsDto
      ) {
        const toolNeedList = yield* Effect.forEach(missingToolsDto.missingTools, describeToolNeed, {
          concurrency: "unbounded"
        });
        const toolNeeds = Array.join(toolNeedList, " and ");

        yield* Result.fromNullishOr(missingToolsDto.installCommandLine, () => undefined).pipe(
          Result.match({
            onFailure: () => offerInstallPages(missingToolsDto, toolNeeds),
            onSuccess: (installCommandLine) => offerInstallCommand(toolNeeds, installCommandLine)
          })
        );
      });

      const missingToolsChecks = yield* requiredToolsController.watchMissingToolsForRequiredToolsNoticesView;

      // In the background, so a notice waiting for a click holds back the next check.
      yield* streamListenerUtils.startStreamListener(missingToolsChecks, (missingToolsDto) =>
        Effect.forkScoped(offerInstall(missingToolsDto))
      );

      return {};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(Layer.provide(RequiredToolsController.layer));
}
