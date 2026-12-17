import {Context, Effect, Layer} from "effect";

import {PullRequestController} from "@/controllers/pullRequest.controller.ts";
import {GITHUB_COMMANDS, GITHUB_LABELS, GITHUB_NOTICES} from "@pkg/constants/src/gitHub.constant.ts";
import {StreamListenerUtils} from "@pkg/streams/src/streamListener.utils.ts";
import {VsCodeApi} from "@pkg/vscode/src/vscode.api.ts";

export class GitHubNoticesView extends Context.Service<GitHubNoticesView>()(
  "aggregor-app/presentation/views/gitHubNotices/gitHubNotices.view/GitHubNoticesView",
  {
    make: Effect.fn("GitHubNoticesView.make")(function* () {
      const streamListenerUtils = yield* StreamListenerUtils;
      const pullRequestController = yield* PullRequestController;
      const vsCodeApi = yield* VsCodeApi;

      const showGitHubSignInNotice = Effect.fn("GitHubNoticesView.showGitHubSignInNotice")(function* () {
        const pickedAction = yield* Effect.promise(() =>
          vsCodeApi.window.showInformationMessage(GITHUB_NOTICES.SIGNED_OUT, GITHUB_LABELS.SIGN_IN)
        );

        if (pickedAction === GITHUB_LABELS.SIGN_IN)
          yield* Effect.promise(() => vsCodeApi.commands.executeCommand(GITHUB_COMMANDS.SIGN_IN));
      });

      const gitHubSignedOutProblems = yield* pullRequestController.watchGitHubSignedOutForGitHubNoticesView;

      // In the background, so a notice waiting for a click holds back no other.
      yield* streamListenerUtils.startStreamListener(gitHubSignedOutProblems, () =>
        Effect.forkScoped(showGitHubSignInNotice())
      );

      return {};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(Layer.provide(PullRequestController.layer));
}
