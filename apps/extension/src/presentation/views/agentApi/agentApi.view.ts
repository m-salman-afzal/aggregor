import {Context, Effect, Layer, Schema, Stream, String} from "effect";
import {HttpRouter, HttpServer} from "effect/http";
import {HttpApiBuilder, HttpApiMiddleware} from "effect/http-api";

import {AgentController} from "@/controllers/agent.controller.ts";
import {ProjectController} from "@/controllers/project.controller.ts";
import {PullRequestController} from "@/controllers/pullRequest.controller.ts";
import {ReviewCommentController} from "@/controllers/reviewComment.controller.ts";
import {SessionController} from "@/controllers/session.controller.ts";
import {SessionImportController} from "@/controllers/sessionImport.controller.ts";
import {SessionProcessController} from "@/controllers/sessionProcess.controller.ts";
import {SettingsController} from "@/controllers/settings.controller.ts";
import {SkillController} from "@/controllers/skill.controller.ts";
import {WorktreeController} from "@/controllers/worktree.controller.ts";
import {RegisterCommandMiddleware} from "@/middlewares/registerCommand.middleware.ts";
import {AgentHttpApi, InvalidArgumentsMiddleware} from "@/views/agentApi/agentApi.httpApi.ts";
import {AGENT_API_ERRORS, AGENT_API_ROUTES} from "@pkg/constants/src/agentApi.constant.ts";
import {TRACE_SPAN_OPTIONS} from "@pkg/constants/src/tracing.constant.ts";

import type {HttpServerRequest} from "effect/http";
import type {HttpApiError} from "effect/http-api";

import type {VscodeUtilsErrors} from "@pkg/vscode/src/vscode.utils.ts";

export class AgentApiView extends Context.Service<AgentApiView>()(
  "aggregor-app/presentation/views/agentApi/agentApi.view/AgentApiView",
  {
    make: Effect.fn("AgentApiView.make")(function* () {
      const agentController = yield* AgentController;
      const projectController = yield* ProjectController;
      const pullRequestController = yield* PullRequestController;
      const reviewCommentController = yield* ReviewCommentController;
      const registerCommandMiddleware = yield* RegisterCommandMiddleware;
      const sessionController = yield* SessionController;
      const sessionImportController = yield* SessionImportController;
      const sessionProcessController = yield* SessionProcessController;
      const settingsController = yield* SettingsController;
      const skillController = yield* SkillController;
      const worktreeController = yield* WorktreeController;
      const httpServer = yield* HttpServer.HttpServer;

      const failWithInvalidArguments = Effect.fn("AgentApiView.failWithInvalidArguments")(function* (invalidArguments: {
        readonly message: string;
      }) {
        return yield* Effect.fail({error: AGENT_API_ERRORS.INVALID_ARGUMENTS, message: invalidArguments.message});
      });

      const failWithReadFailure = Effect.fn("AgentApiView.failWithReadFailure")(function* (readError: {
        readonly _tag: string;
      }) {
        return yield* Effect.fail({error: AGENT_API_ERRORS.READ_FAILED, message: readError._tag});
      });

      // A response its schema rejects is Aggregor's mistake, not the caller's, so it answers 500.
      const failWithUndecodedRequest = Effect.fn("AgentApiView.failWithUndecodedRequest")(function* (
        schemaError: HttpApiError.HttpApiSchemaError
      ) {
        if (schemaError.kind === "Body") return yield* Effect.die(schemaError.cause);

        return yield* failWithInvalidArguments(schemaError.cause);
      });

      const listCommands = Effect.fn(
        "AgentApiView.listCommands",
        TRACE_SPAN_OPTIONS.COMMAND
      )(function* () {
        return yield* registerCommandMiddleware.listRegisteredCommands;
      });

      // An empty body is a command without a request.
      const readCommandRequest = Effect.fn("AgentApiView.readCommandRequest")(function* (
        httpRequest: HttpServerRequest.HttpServerRequest
      ) {
        const requestText = yield* httpRequest.text;
        if (String.isEmpty(String.trim(requestText))) return undefined;

        return yield* Schema.decodeEffect(Schema.fromJsonString(Schema.Unknown))(requestText);
      });

      const runCommand = Effect.fn("AgentApiView.runCommand", TRACE_SPAN_OPTIONS.COMMAND)(
        function* (commandCall: {
          readonly params: {readonly commandId: string};
          readonly request: HttpServerRequest.HttpServerRequest;
        }) {
          const commandRequest = yield* readCommandRequest(commandCall.request);
          const commandResult = yield* registerCommandMiddleware.runCommandWithoutNotification(
            commandCall.params.commandId,
            commandRequest
          );

          return {result: commandResult === undefined ? null : commandResult};
        },
        Effect.catchTags({
          CommandFailedError: (commandFailed) =>
            Effect.fail({error: AGENT_API_ERRORS.COMMAND_FAILED, message: commandFailed.message}),
          CommandNotRegisteredError: (commandNotRegistered) =>
            Effect.fail({
              error: AGENT_API_ERRORS.COMMAND_NOT_FOUND,
              message: AGENT_API_ERRORS.NO_SUCH_COMMAND(commandNotRegistered.commandId)
            }),
          HttpServerError: failWithInvalidArguments,
          InvalidCommandRequestError: failWithInvalidArguments,
          SchemaError: failWithInvalidArguments
        })
      );

      const answerRead = Effect.fn("AgentApiView.answerRead", TRACE_SPAN_OPTIONS.COMMAND)(
        function* <Dto, ReadError extends {readonly _tag: string; readonly message: string}>(
          controllerRead: Effect.Effect<Dto, ReadError | VscodeUtilsErrors["InvalidVsCodeArgumentError"]>
        ) {
          return yield* controllerRead;
        },
        Effect.catchTag(
          "InvalidVsCodeArgumentError",
          (invalidArguments) => failWithInvalidArguments(invalidArguments),
          (readError) => failWithReadFailure(readError)
        )
      );

      // Branches and leftovers come twice, before and after git asks origin; the agent gets the second.
      const takeLastReading = Effect.fn("AgentApiView.takeLastReading")(function* <Dto, ReadError, StreamError>(
        controllerRead: Effect.Effect<Stream.Stream<Dto, StreamError>, ReadError>
      ) {
        return yield* Stream.unwrap(controllerRead).pipe(Stream.runLast, Effect.flatMap(Effect.fromOption));
      });

      const agentHandlers = HttpApiBuilder.group(AgentHttpApi, "agents", (handlers) =>
        handlers.handle("listAgents", () => answerRead(agentController.listAgentsForSessionsView))
      );

      // A raw handler reads the body itself, since curl labels a JSON one as a form unless told otherwise.
      const commandHandlers = HttpApiBuilder.group(AgentHttpApi, "commands", (handlers) =>
        handlers.handle("listCommands", listCommands).handleRaw("runCommand", runCommand)
      );

      const projectHandlers = HttpApiBuilder.group(AgentHttpApi, "projects", (handlers) =>
        handlers.handleAll({
          listImportableSessions: (request) =>
            answerRead(sessionImportController.listImportableSessionsForSessionsView(request.query.projectPath)),
          listProjectBranches: (request) =>
            worktreeController
              .listProjectBranchesForSessionsView(request.query.projectPath)
              .pipe(takeLastReading, answerRead),
          listProjectLeftovers: (request) =>
            worktreeController
              .listProjectLeftoversForSessionsView(request.query.projectPath)
              .pipe(takeLastReading, answerRead),
          listProjects: () => answerRead(projectController.listProjectsForSessionsView),
          listProjectSessions: (request) =>
            answerRead(
              sessionController.getProjectSessionsForSessionsView(
                request.query.projectPath,
                request.query.shownPageCount
              )
            )
        })
      );

      const reviewCommentHandlers = HttpApiBuilder.group(AgentHttpApi, "reviewComments", (handlers) =>
        handlers.handle("listReviewComments", () =>
          answerRead(reviewCommentController.listReviewCommentsForReviewCommentsView)
        )
      );

      const sessionHandlers = HttpApiBuilder.group(AgentHttpApi, "sessions", (handlers) =>
        handlers.handleAll({
          listArchive: () => answerRead(sessionController.listProjectsWithArchivedSessionsForSessionsView({})),
          listSessionProcesses: (request) =>
            answerRead(sessionProcessController.getSessionProcessesForAgentApi(request.query.sessionId)),
          listSessionPullRequests: (request) =>
            answerRead(pullRequestController.listSessionPullRequestsForSessionsView(request.query.sessionId))
        })
      );

      const settingsHandlers = HttpApiBuilder.group(AgentHttpApi, "settings", (handlers) =>
        handlers.handle("listSettings", () => answerRead(settingsController.getSettingsForAgentApi))
      );

      const skillHandlers = HttpApiBuilder.group(AgentHttpApi, "skills", (handlers) =>
        handlers.handle("listSkills", () => answerRead(skillController.listSkillsForSessionsView))
      );

      const agentApiRoutes = HttpApiBuilder.layer(AgentHttpApi, {openapiPath: AGENT_API_ROUTES.OPEN_API}).pipe(
        Layer.provide([
          agentHandlers,
          commandHandlers,
          projectHandlers,
          reviewCommentHandlers,
          sessionHandlers,
          settingsHandlers,
          skillHandlers
        ]),
        Layer.provide([
          HttpApiMiddleware.layerSchemaErrorTransform(InvalidArgumentsMiddleware, failWithUndecodedRequest),
          HttpServer.layerServices
        ])
      );
      const answerHttpRequest = yield* HttpRouter.toHttpEffect(agentApiRoutes);
      yield* httpServer.serve(answerHttpRequest);

      return {};
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make()).pipe(
    Layer.provide([
      AgentController.layer,
      ProjectController.layer,
      PullRequestController.layer,
      ReviewCommentController.layer,
      SessionController.layer,
      SessionImportController.layer,
      SessionProcessController.layer,
      SettingsController.layer,
      SkillController.layer,
      WorktreeController.layer,
      RegisterCommandMiddleware.layer
    ])
  );
}
