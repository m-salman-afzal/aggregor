import {Array, Context, Effect, Layer, Match, Ref, Result, Schema, Stream} from "effect";

import {AgentController} from "@/controllers/agent.controller.ts";
import {ProjectController} from "@/controllers/project.controller.ts";
import {PullRequestController} from "@/controllers/pullRequest.controller.ts";
import {SessionController} from "@/controllers/session.controller.ts";
import {SessionImportController} from "@/controllers/sessionImport.controller.ts";
import {SettingsController} from "@/controllers/settings.controller.ts";
import {SkillController} from "@/controllers/skill.controller.ts";
import {WhatsNewController} from "@/controllers/whatsNew.controller.ts";
import {WorktreeController} from "@/controllers/worktree.controller.ts";
import {SessionsPageUtils} from "@/views/sessions/sessionsPage.utils.ts";
import {AGENT_SETTINGS} from "@pkg/constants/src/agent.constant.ts";
import {SETTINGS_SECTION} from "@pkg/constants/src/app.constant.ts";
import {SESSION_PAGES} from "@pkg/constants/src/session.constant.ts";
import {
  SESSION_LISTS,
  SESSIONS_VIEW,
  SESSIONS_VIEW_MESSAGE_TAGS,
  SESSIONS_VIEW_SETTINGS,
  STATUS_LABELS,
  VIEW_BADGE_LABELS
} from "@pkg/constants/src/sessionsView.constant.ts";
import {WORKSPACE_TRUST_SETTINGS} from "@pkg/constants/src/vscode.constant.ts";
import {TaggedErrors} from "@pkg/errors/src/taggedErrors.utils.ts";
import {VsCodeApi} from "@pkg/vscode/src/vscode.api.ts";

import type {WebviewView} from "vscode";

import type {AgentListItemDto} from "@/dtos/agent.dto.ts";
import type {ProjectListItemDto} from "@/dtos/project.dto.ts";
import type {
  ProjectSessionsDto,
  SessionListChangeDto,
  SessionListItemDto,
  SessionWaitingOnUserDto
} from "@/dtos/session.dto.ts";
import type {SessionProcessesDto} from "@/dtos/sessionProcess.dto.ts";
import type {WhatsNewItemDto, WhatsNewReleaseDto} from "@/dtos/whatsNew.dto.ts";
import type {
  AgentRowData,
  ProjectRowData,
  SessionAlertNotification,
  SessionListId,
  SessionRowData,
  SessionsViewMessage,
  ShownSessionPages,
  WhatsNewItemRowData,
  WhatsNewReleaseRowData
} from "@/views/sessions/sessions.view.type.ts";

class SessionsDrawingUtilsErrors extends TaggedErrors({
  WebviewNotShownError: {}
}) {}

const FontSizeSettingSchema = Schema.Finite.check(Schema.isBetween({maximum: 24, minimum: 10}));

const AccentColorSettingSchema = Schema.String.check(Schema.isPattern(SESSIONS_VIEW_SETTINGS.ACCENT_COLOR_PATTERN));

export class SessionsDrawingUtils extends Context.Service<SessionsDrawingUtils>()(
  "aggregor-app/presentation/views/sessions/sessionsDrawing.utils/SessionsDrawingUtils",
  {
    make: Effect.fn("SessionsDrawingUtils.make")(function* () {
      const agentController = yield* AgentController;
      const projectController = yield* ProjectController;
      const pullRequestController = yield* PullRequestController;
      const sessionController = yield* SessionController;
      const sessionImportController = yield* SessionImportController;
      const settingsController = yield* SettingsController;
      const skillController = yield* SkillController;
      const whatsNewController = yield* WhatsNewController;
      const worktreeController = yield* WorktreeController;
      const sessionsPageUtils = yield* SessionsPageUtils;
      const vsCodeApi = yield* VsCodeApi;
      const webviewNotShown: Result.Result<WebviewView, SessionsDrawingUtilsErrors["WebviewNotShownError"]> =
        Result.fail(SessionsDrawingUtilsErrors.WebviewNotShownError.make());
      const webviewViewReference = yield* Ref.make(webviewNotShown);
      // Set while VS Code opens the view for What's New, which its first draw then shows.
      const isWhatsNewRequested = yield* Ref.make(false);
      // Kept for the window's life, so a list keeps the pages it showed when VS Code shows the view again.
      const shownSessionPages: ShownSessionPages = yield* Ref.make({
        [SESSION_LISTS.ARCHIVE]: {},
        [SESSION_LISTS.SESSIONS]: {}
      });

      const setShownWebviewView = Effect.fn("SessionsDrawingUtils.setShownWebviewView")(function* (
        webviewView: WebviewView
      ) {
        yield* Ref.set(webviewViewReference, Result.succeed(webviewView));
      });

      const clearShownWebviewView = Effect.fn("SessionsDrawingUtils.clearShownWebviewView")(function* () {
        yield* Ref.set(webviewViewReference, Result.fail(SessionsDrawingUtilsErrors.WebviewNotShownError.make()));
      });

      const findShownWebviewView = Effect.fn("SessionsDrawingUtils.findShownWebviewView")(function* () {
        const webviewViewResult = yield* Ref.get(webviewViewReference);

        return yield* Effect.fromResult(webviewViewResult);
      });

      // A webview that isn't listening yet drops the message, and asks for everything once it listens.
      const postToWebview = Effect.fn("SessionsDrawingUtils.postToWebview")(function* (
        sessionsViewMessage: SessionsViewMessage
      ) {
        const webviewView = yield* findShownWebviewView();

        yield* Effect.promise(() => webviewView.webview.postMessage(sessionsViewMessage));
      });

      // postMessage answers false when no page is live to take the message, so the alert's sender shows it another way.
      const drawSessionAlert = Effect.fn("SessionsDrawingUtils.drawSessionAlert")(function* (
        sessionAlertNotification: SessionAlertNotification
      ) {
        const webviewView = yield* findShownWebviewView();
        const sessionAlertRaised: SessionsViewMessage = {
          _tag: SESSIONS_VIEW_MESSAGE_TAGS.SESSION_ALERT_RAISED,
          sessionAlertNotification
        };
        const isPosted = yield* Effect.promise(() => webviewView.webview.postMessage(sessionAlertRaised));

        return yield* isPosted ? Effect.void : Effect.fail(SessionsDrawingUtilsErrors.WebviewNotShownError.make());
      });

      const makeSessionRow = Effect.fn("SessionsDrawingUtils.makeSessionRow")(function* (
        sessionListItem: SessionListItemDto
      ) {
        const webviewView = yield* findShownWebviewView();
        const sessionRow: SessionRowData = {
          ...(yield* sessionsPageUtils.getAgentIconUri(webviewView.webview, sessionListItem)),
          sessionListItem
        };

        return sessionRow;
      });

      const makeProjectRow = Effect.fn("SessionsDrawingUtils.makeProjectRow")(function* (
        projectSessions: ProjectSessionsDto
      ) {
        const projectRow: ProjectRowData = {
          areSessionsLoading: false,
          ...(projectSessions.worktrees === undefined ? {} : {worktrees: projectSessions.worktrees}),
          ...(projectSessions.worktreesRootPath === undefined
            ? {}
            : {worktreesRootPath: projectSessions.worktreesRootPath}),
          projectListItem: projectSessions.projectListItem,
          sessionPage: projectSessions.sessionPage,
          sessionRows: yield* Effect.forEach(
            projectSessions.sessionListItems,
            (sessionListItem) => makeSessionRow(sessionListItem),
            {concurrency: "unbounded"}
          )
        };

        return projectRow;
      });

      const makeLoadingProjectRow = Effect.fn("SessionsDrawingUtils.makeLoadingProjectRow")(function* (
        projectListItem: ProjectListItemDto
      ) {
        const loadingProjectRow: ProjectRowData = {
          areSessionsLoading: true,
          projectListItem,
          sessionPage: {hiddenSessionCount: 0, hiddenWaitingCount: 0, totalSessionCount: 0},
          sessionRows: []
        };

        return loadingProjectRow;
      });

      const findShownPageCount = Effect.fn("SessionsDrawingUtils.findShownPageCount")(function* (projectPath: string) {
        const shownPageCounts = yield* Ref.get(shownSessionPages);
        const shownPageCount = shownPageCounts[SESSION_LISTS.SESSIONS][projectPath];

        return shownPageCount === undefined ? SESSION_PAGES.FIRST_PAGE_COUNT : shownPageCount;
      });

      const drawArchive = Effect.fn("SessionsDrawingUtils.drawArchive")(function* () {
        const shownPageCounts = yield* Ref.get(shownSessionPages);
        const projectsWithArchivedSessions = yield* sessionController.listProjectsWithArchivedSessionsForSessionsView(
          shownPageCounts[SESSION_LISTS.ARCHIVE]
        );
        const projectRows = yield* Effect.forEach(
          projectsWithArchivedSessions,
          (projectSessions) => makeProjectRow(projectSessions),
          {concurrency: "unbounded"}
        );

        yield* postToWebview({_tag: SESSIONS_VIEW_MESSAGE_TAGS.ARCHIVE_DRAWN, projectRows});
      });

      const drawProject = Effect.fn("SessionsDrawingUtils.drawProject")(
        function* (projectPath: string) {
          const shownPageCount = yield* findShownPageCount(projectPath);
          const projectSessions = yield* sessionController.getProjectSessionsForSessionsView(
            projectPath,
            shownPageCount
          );
          const projectRow = yield* makeProjectRow(projectSessions);

          yield* postToWebview({_tag: SESSIONS_VIEW_MESSAGE_TAGS.PROJECT_DRAWN, projectRow});
        },
        Effect.catchTag("ProjectNotListedError", () => Effect.void)
      );

      const drawAllProjects = Effect.fn("SessionsDrawingUtils.drawAllProjects")(function* () {
        const projectListItems = yield* projectController.listProjectsForSessionsView;
        const projectRows = yield* Effect.forEach(
          projectListItems,
          (projectListItem) => makeLoadingProjectRow(projectListItem),
          {concurrency: "unbounded"}
        );

        yield* postToWebview({_tag: SESSIONS_VIEW_MESSAGE_TAGS.PROJECT_LIST_DRAWN, projectRows});
        yield* Effect.forEach(projectListItems, (projectListItem) => drawProject(projectListItem.path), {
          concurrency: SESSION_PAGES.PROJECT_READ_CONCURRENCY,
          discard: true
        });
      });

      const drawMoreSessions = Effect.fn("SessionsDrawingUtils.drawMoreSessions")(function* (moreSessionsRequest: {
        readonly listId: SessionListId;
        readonly projectPath: string;
      }) {
        yield* Ref.update(shownSessionPages, (shownPageCounts) => {
          const listPageCounts = shownPageCounts[moreSessionsRequest.listId];
          const shownPageCount = listPageCounts[moreSessionsRequest.projectPath];
          const nextPageCount = (shownPageCount === undefined ? SESSION_PAGES.FIRST_PAGE_COUNT : shownPageCount) + 1;

          return {
            ...shownPageCounts,
            [moreSessionsRequest.listId]: {...listPageCounts, [moreSessionsRequest.projectPath]: nextPageCount}
          };
        });
        yield* moreSessionsRequest.listId === SESSION_LISTS.ARCHIVE
          ? drawArchive()
          : drawProject(moreSessionsRequest.projectPath);
      });

      const drawImportableSessions = Effect.fn("SessionsDrawingUtils.drawImportableSessions")(
        function* (projectPath: string) {
          const importableSessions = yield* sessionImportController.listImportableSessionsForSessionsView(projectPath);

          yield* postToWebview({_tag: SESSIONS_VIEW_MESSAGE_TAGS.IMPORTABLE_SESSIONS_DRAWN, importableSessions});
        },
        Effect.catch((importError) =>
          Effect.logWarning("Could not list the project's importable sessions", importError)
        )
      );

      const drawLeftovers = Effect.fn("SessionsDrawingUtils.drawLeftovers")(
        function* (projectPath: string) {
          const projectLeftovers = yield* worktreeController.listProjectLeftoversForSessionsView(projectPath);

          // oxlint-disable-next-line eslint-js/no-restricted-syntax -- two lists, before and after the fetch, then it ends
          yield* Stream.runForEach(projectLeftovers, (leftovers) =>
            postToWebview({_tag: SESSIONS_VIEW_MESSAGE_TAGS.LEFTOVERS_DRAWN, leftovers})
          );
        },
        Effect.catch((leftoversError) => Effect.logWarning("Could not list the project's leftovers", leftoversError))
      );

      const drawSkills = Effect.fn("SessionsDrawingUtils.drawSkills")(
        function* () {
          const skillList = yield* skillController.listSkillsForSessionsView;

          yield* postToWebview({_tag: SESSIONS_VIEW_MESSAGE_TAGS.SKILLS_DRAWN, skillList});
        },
        Effect.catch((skillsError) => Effect.logWarning("Could not list the agent skills", skillsError))
      );

      const drawBranches = Effect.fn("SessionsDrawingUtils.drawBranches")(
        function* (projectPath: string) {
          const projectBranches = yield* worktreeController.listProjectBranchesForSessionsView(projectPath);

          // oxlint-disable-next-line eslint-js/no-restricted-syntax -- two lists, before and after the fetch, then it ends
          yield* Stream.runForEach(projectBranches, (branches) =>
            postToWebview({_tag: SESSIONS_VIEW_MESSAGE_TAGS.BRANCHES_DRAWN, branches})
          );
        },
        Effect.catch((branchesError) => Effect.logWarning("Could not list the project's branches", branchesError))
      );

      const drawPullRequests = Effect.fn("SessionsDrawingUtils.drawPullRequests")(
        function* (sessionId: string) {
          const pullRequests = yield* pullRequestController.listSessionPullRequestsForSessionsView(sessionId);

          yield* postToWebview({_tag: SESSIONS_VIEW_MESSAGE_TAGS.PULL_REQUESTS_DRAWN, pullRequests});
        },
        Effect.catch((pullRequestsError) =>
          Effect.logWarning("Could not list the session's pull requests", pullRequestsError)
        )
      );

      const drawSession = Effect.fn("SessionsDrawingUtils.drawSession")(
        function* (sessionId: string) {
          const sessionListItem = yield* sessionController.getSessionListItemForSessionsView(sessionId);
          const sessionRow = yield* makeSessionRow(sessionListItem);

          yield* postToWebview({_tag: SESSIONS_VIEW_MESSAGE_TAGS.SESSION_DRAWN, sessionRow});
        },
        Effect.catchTag("SessionNotFoundError", () => Effect.void)
      );

      const drawChange = Effect.fn("SessionsDrawingUtils.drawChange")(function* (
        sessionListChange: SessionListChangeDto
      ) {
        yield* Match.valueTags(sessionListChange, {
          ProjectListChanged: () => Effect.andThen(drawAllProjects(), drawArchive()),
          ProjectSessionsChanged: (projectSessionsChanged) =>
            Effect.andThen(drawProject(projectSessionsChanged.projectPath), drawArchive()),
          SessionChanged: (sessionChanged) => drawSession(sessionChanged.sessionId)
        });
      });

      const drawSessionProcesses = Effect.fn("SessionsDrawingUtils.drawSessionProcesses")(function* (
        sessionProcesses: SessionProcessesDto
      ) {
        yield* postToWebview({_tag: SESSIONS_VIEW_MESSAGE_TAGS.SESSION_PROCESSES_DRAWN, sessionProcesses});
      });

      const drawViewedSession = Effect.fn("SessionsDrawingUtils.drawViewedSession")(
        function* () {
          const viewedSessionId = yield* sessionController.findViewedSessionIdForSessionsView;

          yield* postToWebview({_tag: SESSIONS_VIEW_MESSAGE_TAGS.VIEWED_SESSION_CHANGED, sessionId: viewedSessionId});
        },
        Effect.catchTag("NoViewedSessionError", () => Effect.void)
      );

      const countViewSessionsWaitingOnUser = Effect.fn("SessionsDrawingUtils.countViewSessionsWaitingOnUser")(
        function* (sessionsWaitingOnUser: readonly SessionWaitingOnUserDto[], isArchiveView: boolean) {
          return Array.filter(
            sessionsWaitingOnUser,
            (sessionWaitingOnUser) => sessionWaitingOnUser.isArchived === isArchiveView
          ).length;
        }
      );

      // VS Code shows the view's badge on the activity bar too.
      const drawWaitingCounts = Effect.fn("SessionsDrawingUtils.drawWaitingCounts")(function* () {
        const webviewView = yield* findShownWebviewView();
        const sessionsWaitingOnUser = yield* sessionController.listSessionsWaitingOnUserForSessionsView;
        const tooltipLines = Array.map(sessionsWaitingOnUser, (sessionWaitingOnUser) =>
          VIEW_BADGE_LABELS.TOOLTIP_LINE(sessionWaitingOnUser.displayName, STATUS_LABELS[sessionWaitingOnUser.status])
        );
        const sessionsWaitingCount = yield* countViewSessionsWaitingOnUser(sessionsWaitingOnUser, false);
        const archiveWaitingCount = yield* countViewSessionsWaitingOnUser(sessionsWaitingOnUser, true);

        yield* Effect.sync(() => {
          webviewView.badge =
            tooltipLines.length === 0
              ? undefined
              : {tooltip: Array.join(tooltipLines, "\n"), value: tooltipLines.length};
        });
        yield* postToWebview({
          _tag: SESSIONS_VIEW_MESSAGE_TAGS.WAITING_COUNTS_DRAWN,
          archiveWaitingCount,
          sessionsWaitingCount
        });
      });

      const drawAppearance = Effect.fn("SessionsDrawingUtils.drawAppearance")(function* () {
        const configuredSettings = yield* vsCodeApi.getConfiguration(SETTINGS_SECTION);
        const fontSize = yield* Effect.orElseSucceed(
          Schema.decodeUnknownEffect(FontSizeSettingSchema)(configuredSettings.get(SESSIONS_VIEW_SETTINGS.FONT_SIZE)),
          () => SESSIONS_VIEW_SETTINGS.DEFAULT_FONT_SIZE
        );
        const accentColor = yield* Effect.orElseSucceed(
          Schema.decodeUnknownEffect(AccentColorSettingSchema)(
            configuredSettings.get(SESSIONS_VIEW_SETTINGS.ACCENT_COLOR)
          ),
          () => SESSIONS_VIEW_SETTINGS.DEFAULT_ACCENT_COLOR
        );

        yield* postToWebview({_tag: SESSIONS_VIEW_MESSAGE_TAGS.APPEARANCE_DRAWN, accentColor, fontSize});
      });

      const drawVsCodeLook = Effect.fn("SessionsDrawingUtils.drawVsCodeLook")(function* () {
        const vsCodeLook = yield* settingsController.readVsCodeLookForSessionsView;
        yield* postToWebview({_tag: SESSIONS_VIEW_MESSAGE_TAGS.VSCODE_LOOK_DRAWN, vsCodeLook});
      });

      const makeAgentRow = Effect.fn("SessionsDrawingUtils.makeAgentRow")(function* (agentListItem: AgentListItemDto) {
        const webviewView = yield* findShownWebviewView();
        const agentRow: AgentRowData = {
          agentListItem,
          iconUri: yield* sessionsPageUtils.makeIconWebviewUri(webviewView.webview, agentListItem.icon)
        };

        return agentRow;
      });

      // VS Code's own default turns trust on.
      const readWorkspaceTrustEnabled = Effect.fn("SessionsDrawingUtils.readWorkspaceTrustEnabled")(function* () {
        const trustSettings = yield* vsCodeApi.getConfiguration(WORKSPACE_TRUST_SETTINGS.SECTION);

        return yield* Effect.orElseSucceed(
          Schema.decodeUnknownEffect(Schema.Boolean)(trustSettings.get(WORKSPACE_TRUST_SETTINGS.ENABLED)),
          () => true
        );
      });

      const drawAgents = Effect.fn("SessionsDrawingUtils.drawAgents")(function* () {
        const configuredSettings = yield* vsCodeApi.getConfiguration(SETTINGS_SECTION);
        const skipAgentPicker = yield* Effect.orElseSucceed(
          Schema.decodeUnknownEffect(Schema.Boolean)(configuredSettings.get(AGENT_SETTINGS.SKIP_AGENT_PICKER)),
          () => false
        );
        const agentListItems = yield* agentController.listAgentsForSessionsView;
        const agentRows = yield* Effect.forEach(agentListItems, (agentListItem) => makeAgentRow(agentListItem), {
          concurrency: "unbounded"
        });

        yield* postToWebview({
          _tag: SESSIONS_VIEW_MESSAGE_TAGS.AGENTS_DRAWN,
          agentRows,
          isAgentSkillInstalled: yield* skillController.isAgentSkillInstalledForSessionsView,
          isWorkspaceTrustEnabled: yield* readWorkspaceTrustEnabled(),
          skipAgentPicker
        });
      });

      const makeWhatsNewItemRow = Effect.fn("SessionsDrawingUtils.makeWhatsNewItemRow")(function* (
        webviewView: WebviewView,
        whatsNewItem: WhatsNewItemDto
      ) {
        const whatsNewItemRow: WhatsNewItemRowData = {
          ...(whatsNewItem.clipPath === undefined
            ? {}
            : {clipUri: yield* sessionsPageUtils.makeClipWebviewUri(webviewView.webview, whatsNewItem.clipPath)}),
          description: whatsNewItem.description,
          title: whatsNewItem.title
        };

        return whatsNewItemRow;
      });

      const makeWhatsNewReleaseRow = Effect.fn("SessionsDrawingUtils.makeWhatsNewReleaseRow")(function* (
        whatsNewRelease: WhatsNewReleaseDto
      ) {
        const webviewView = yield* findShownWebviewView();
        const whatsNewReleaseRow: WhatsNewReleaseRowData = {
          isUnreleased: whatsNewRelease.isUnreleased,
          items: yield* Effect.forEach(
            whatsNewRelease.items,
            (whatsNewItem) => makeWhatsNewItemRow(webviewView, whatsNewItem),
            {concurrency: "unbounded"}
          ),
          version: whatsNewRelease.version
        };

        return whatsNewReleaseRow;
      });

      const drawWhatsNewReleases = Effect.fn("SessionsDrawingUtils.drawWhatsNewReleases")(function* (
        whatsNewReleases: readonly WhatsNewReleaseDto[]
      ) {
        if (whatsNewReleases.length === 0) return;
        const whatsNewReleaseRows = yield* Effect.forEach(
          whatsNewReleases,
          (whatsNewRelease) => makeWhatsNewReleaseRow(whatsNewRelease),
          {concurrency: "unbounded"}
        );

        yield* postToWebview({_tag: SESSIONS_VIEW_MESSAGE_TAGS.WHATS_NEW_SHOWN, whatsNewReleases: whatsNewReleaseRows});
      });

      const drawAllWhatsNew = Effect.fn("SessionsDrawingUtils.drawAllWhatsNew")(function* () {
        const whatsNewReleases = yield* whatsNewController.listWhatsNewReleasesForSessionsView;
        yield* drawWhatsNewReleases(whatsNewReleases);
      });

      // A hidden view can't show the dialog, so VS Code opens it and its first draw shows What's New.
      const showWhatsNew = Effect.fn("SessionsDrawingUtils.showWhatsNew")(
        function* () {
          yield* drawAllWhatsNew();
        },
        Effect.catchTag("WebviewNotShownError", () =>
          isWhatsNewRequested.pipe(
            Ref.set(true),
            Effect.andThen(Effect.promise(() => vsCodeApi.commands.executeCommand(`${SESSIONS_VIEW.ID}.focus`)))
          )
        )
      );

      const drawWhatsNewOnLoad = Effect.fn("SessionsDrawingUtils.drawWhatsNewOnLoad")(function* () {
        const wasRequested = yield* Ref.getAndSet(isWhatsNewRequested, false);
        if (wasRequested) return yield* drawAllWhatsNew();
        const unseenReleases = yield* whatsNewController.listUnseenWhatsNewReleasesForSessionsView;

        return yield* drawWhatsNewReleases(unseenReleases);
      });

      const drawAppUpdate = Effect.fn("SessionsDrawingUtils.drawAppUpdate")(function* () {
        const availableVersion = yield* whatsNewController.readAvailableVersionForSessionsView;
        yield* postToWebview({_tag: SESSIONS_VIEW_MESSAGE_TAGS.APP_UPDATE_DRAWN, availableVersion});
      });

      // The look first, so the rows draw in it; the rest draws together, each part as it is read.
      const drawEverything = Effect.fn("SessionsDrawingUtils.drawEverything")(function* () {
        yield* drawAppearance();
        yield* Effect.all(
          [
            drawAgents(),
            drawAllProjects(),
            drawArchive(),
            drawViewedSession(),
            drawAppUpdate(),
            drawVsCodeLook(),
            Effect.ignore(drawWhatsNewOnLoad(), {log: "Warn", message: "Could not show What's New"}),
            Effect.ignore(drawWaitingCounts(), {
              log: "Debug",
              message: "Could not draw the Sessions view's counts"
            })
          ],
          {concurrency: "unbounded", discard: true}
        );
      });

      return {
        clearShownWebviewView: clearShownWebviewView(),
        drawAgents: drawAgents(),
        drawAppearance: drawAppearance(),
        drawAppUpdate: drawAppUpdate(),
        drawBranches,
        drawChange,
        drawEverything: drawEverything(),
        drawImportableSessions,
        drawLeftovers,
        drawMoreSessions,
        drawPullRequests,
        drawSessionAlert,
        drawSessionProcesses,
        drawSkills: drawSkills(),
        drawViewedSession: drawViewedSession(),
        drawVsCodeLook: drawVsCodeLook(),
        drawWaitingCounts: drawWaitingCounts(),
        setShownWebviewView,
        showWhatsNew: showWhatsNew()
      };
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(
    Layer.provide([
      AgentController.layer,
      ProjectController.layer,
      PullRequestController.layer,
      SessionController.layer,
      SessionImportController.layer,
      SettingsController.layer,
      SkillController.layer,
      WhatsNewController.layer,
      WorktreeController.layer,
      SessionsPageUtils.layer
    ])
  );
}
