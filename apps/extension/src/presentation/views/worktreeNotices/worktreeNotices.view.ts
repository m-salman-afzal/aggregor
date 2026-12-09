import {Context, Effect, Layer, Stream} from "effect";

import {WorktreeController} from "@/controllers/worktree.controller.ts";
import {WORKTREE_NOTICES} from "@pkg/constants/src/git.constant.ts";
import {VsCodeApi} from "@pkg/vscode/src/vscode.api.ts";

export class WorktreeNoticesView extends Context.Service<WorktreeNoticesView>()(
  "aggregor-app/presentation/views/worktreeNotices/worktreeNotices.view/WorktreeNoticesView",
  {
    make: Effect.fn("WorktreeNoticesView.make")(function* () {
      const worktreeController = yield* WorktreeController;
      const vsCodeApi = yield* VsCodeApi;

      const showBaseBranchNotFetchedNotice = Effect.fn("WorktreeNoticesView.showBaseBranchNotFetchedNotice")(function* (
        branchName: string
      ) {
        yield* Effect.promise(() =>
          vsCodeApi.window.showWarningMessage(WORKTREE_NOTICES.BASE_BRANCH_NOT_FETCHED(branchName))
        );
      });

      const unfetchedBaseBranchNames = yield* worktreeController.watchUnfetchedBaseBranchesForWorktreeNoticesView;

      // In the background, so a notice still shown holds back no other.
      yield* Effect.forkScoped(
        Stream.runForEach(unfetchedBaseBranchNames, (branchName) =>
          Effect.forkScoped(showBaseBranchNotFetchedNotice(branchName))
        )
      );

      return {};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(Layer.provide(WorktreeController.layer));
}
