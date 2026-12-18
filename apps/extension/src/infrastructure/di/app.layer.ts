import {NodeServices} from "@effect/platform-node";
import {Effect, Layer} from "effect";
import {SecureRandom} from "effect/crypto";

import {SettingsConfig} from "@/config/settings.config.ts";
import {BackgroundJobs} from "@/di/backgroundJobs.layer.ts";
import {AgentTaskDomainService} from "@/domainServices/agentTask.domainService.ts";
import {AppVersionDomainService} from "@/domainServices/appVersion.domainService.ts";
import {EntityIdDomainService} from "@/domainServices/entityId.domainService.ts";
import {FolderShellDomainService} from "@/domainServices/folderShell.domainService.ts";
import {PaginationDomainService} from "@/domainServices/pagination.domainService.ts";
import {ReviewCommentDomainService} from "@/domainServices/reviewComment.domainService.ts";
import {SessionDomainService} from "@/domainServices/session.domainService.ts";
import {SortOrderDomainService} from "@/domainServices/sortOrder.domainService.ts";
import {WorktreeDomainService} from "@/domainServices/worktree.domainService.ts";
import {AgentHistoryInfraService} from "@/infraServices/agentHistory/agentHistory.infraService.ts";
import {CommitCliInfraService} from "@/infraServices/commitCli/commitCli.infraService.ts";
import {GitInfraService} from "@/infraServices/git/git.infraService.ts";
import {WorktreeInfraService} from "@/infraServices/git/worktree.infraService.ts";
import {GitHubInfraService} from "@/infraServices/gitHub/gitHub.infraService.ts";
import {AgentApiServerInfraService} from "@/infraServices/http/agentApiServer.infraService.ts";
import {ShellCommandInfraService} from "@/infraServices/os/shellCommand.infraService.ts";
import {SkillInfraService} from "@/infraServices/os/skill.infraService.ts";
import {WhatsNewInfraService} from "@/infraServices/os/whatsNew.infraService.ts";
import {ProcessInfraService} from "@/infraServices/process/process.infraService.ts";
import {TmuxInfraService} from "@/infraServices/tmux/tmux.infraService.ts";
import {AppVersionInfraService} from "@/infraServices/vscode/appVersion.infraService.ts";
import {EditorInfraService} from "@/infraServices/vscode/editor.infraService.ts";
import {ProgressInfraService} from "@/infraServices/vscode/progress.infraService.ts";
import {SourceControlInfraService} from "@/infraServices/vscode/sourceControl.infraService.ts";
import {TerminalInfraService} from "@/infraServices/vscode/terminal/terminal.infraService.ts";
import {UserInputPromptInfraService} from "@/infraServices/vscode/userInputPrompt.infraService.ts";
import {WorkspaceInfraService} from "@/infraServices/vscode/workspace.infraService.ts";
import {AgentRepository} from "@/repositories/agent.repository.ts";
import {ProjectRepository} from "@/repositories/project.repository.ts";
import {ReviewCommentRepository} from "@/repositories/reviewComment.repository.ts";
import {SessionRepository} from "@/repositories/session.repository.ts";
import {AgentService} from "@/services/agent.service.ts";
import {CommitMessageService} from "@/services/commitMessage.service.ts";
import {FolderShellService} from "@/services/folderShell.service.ts";
import {ProjectService} from "@/services/project.service.ts";
import {PullRequestService} from "@/services/pullRequest.service.ts";
import {RequiredToolsService} from "@/services/requiredTools.service.ts";
import {ReviewCommentService} from "@/services/reviewComment.service.ts";
import {SessionService} from "@/services/session.service.ts";
import {SessionAlertService} from "@/services/sessionAlert.service.ts";
import {SessionImportService} from "@/services/sessionImport.service.ts";
import {SessionProcessService} from "@/services/sessionProcess.service.ts";
import {SettingsService} from "@/services/settings.service.ts";
import {SkillService} from "@/services/skill.service.ts";
import {WhatsNewService} from "@/services/whatsNew.service.ts";
import {WorkspaceService} from "@/services/workspace.service.ts";
import {WorktreeService} from "@/services/worktree.service.ts";
import {StreamListenerUtils} from "@pkg/streams/src/streamListener.utils.ts";
import {VscodeUtils} from "@pkg/vscode/src/vscode.utils.ts";

import type {HttpServer} from "effect/http";

import type {VsCodeApi} from "@pkg/vscode/src/vscode.api.ts";

const DomainLayer = Layer.mergeAll(
  AgentTaskDomainService.layer,
  AppVersionDomainService.layer,
  EntityIdDomainService.layer,
  FolderShellDomainService.layer,
  PaginationDomainService.layer,
  ReviewCommentDomainService.layer,
  SessionDomainService.layer,
  SortOrderDomainService.layer,
  WorktreeDomainService.layer
).pipe(Layer.withSpan("Domain"), Layer.provide(SecureRandom.layerWebCrypto));

const InfrastructureLayer = Layer.mergeAll(
  AgentApiServerInfraService.layer,
  AgentHistoryInfraService.layer,
  AgentRepository.layer,
  AppVersionInfraService.layer,
  CommitCliInfraService.layer,
  EditorInfraService.layer,
  GitHubInfraService.layer,
  GitInfraService.layer,
  ProcessInfraService.layer,
  ProgressInfraService.layer,
  ProjectRepository.layer,
  ReviewCommentRepository.layer,
  SessionRepository.layer,
  SettingsConfig.layer,
  ShellCommandInfraService.layer,
  SkillInfraService.layer,
  SourceControlInfraService.layer,
  TerminalInfraService.layer,
  TmuxInfraService.layer,
  UserInputPromptInfraService.layer,
  WhatsNewInfraService.layer,
  WorkspaceInfraService.layer,
  WorktreeInfraService.layer
).pipe(
  Layer.withSpan("Infrastructure"),
  Layer.provide([DomainLayer, StreamListenerUtils.layer, VscodeUtils.layer])
) satisfies Layer.Layer<never, unknown, VsCodeApi>;

const ApplicationServicesLayer = Layer.mergeAll(
  AgentService.layer,
  CommitMessageService.layer,
  FolderShellService.layer,
  ProjectService.layer,
  PullRequestService.layer,
  RequiredToolsService.layer,
  ReviewCommentService.layer,
  SessionService.layer,
  SessionAlertService.layer,
  SessionImportService.layer,
  SessionProcessService.layer,
  SettingsService.layer,
  SkillService.layer,
  WhatsNewService.layer,
  WorkspaceService.layer,
  WorktreeService.layer,
  BackgroundJobs.layer
).pipe(
  Layer.withSpan("Application"),
  Layer.provide([DomainLayer, InfrastructureLayer, NodeServices.layer, StreamListenerUtils.layer])
);

// The same InfrastructureLayer value as ApplicationServicesLayer's, so the runtime builds it, and the socket, once.
const HttpServerLayer = Layer.effectContext(Effect.context<HttpServer.HttpServer>()).pipe(
  Layer.provide(InfrastructureLayer)
);

export const ApplicationLayer = Layer.merge(ApplicationServicesLayer, HttpServerLayer);
