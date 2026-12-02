import {TURN_RUNNING_STATUSES} from "@/modules/sessions/components/sessionList/components/rowActions/rowActions.constant.ts";
import {CURRENT_COMMIT_OPTION_ID} from "@/modules/sessions/components/userInputDialog/components/newSessionInput/newSessionInput.constant.ts";
import {
  askForBranchesWhenNeeded,
  findDefaultChoices,
  findDefaultWorkingTree,
  isAgentChoiceShown,
  makeNewSessionRequest
} from "@/modules/sessions/components/userInputDialog/components/newSessionInput/newSessionInput.utils.ts";
import {SESSIONS_LABELS, USER_INPUT_TAGS, WEBVIEW_ACTIONS} from "@/modules/sessions/sessions.constant.ts";
import {
  askHostForImportableSessions,
  askHostForLeftovers,
  askHostForPullRequests,
  openSessionBranchPullRequest,
  runCommandOnHost
} from "@/modules/sessions/sessions.service.ts";
import {makeVsCodeLookQuestion} from "@/modules/sessions/sessions.utils.ts";
import {SESSION_IMPORT_LABELS} from "@pkg/constants/src/agentHistory.constant.ts";
import {LEFTOVER_LABELS, WORKTREE_COMMANDS} from "@pkg/constants/src/git.constant.ts";
import {GITHUB_CLI_COMMANDS, GITHUB_CLI_LABELS} from "@pkg/constants/src/gitHubCli.constant.ts";
import {PROJECT_COMMANDS, PROJECT_SETTINGS_LABELS} from "@pkg/constants/src/project.constant.ts";
import {SESSION_COMMANDS, SESSION_LABELS, SESSION_NOTICES} from "@pkg/constants/src/session.constant.ts";
import {VSCODE_LOOK_COMMANDS} from "@pkg/constants/src/settings.constant.ts";

import type {SessionListItemDto} from "@/dtos/session.dto.ts";
import type {
  AskingAction,
  AskingContext,
  MenuGroup
} from "@/modules/sessions/components/sessionList/components/rowActions/rowActions.type.ts";
import type {RowAction} from "@/modules/sessions/sessions.type.ts";
import type {CommandRequest, ProjectRowData, RowCommandArgument} from "@/views/sessions/sessions.view.type.ts";

const findSharedRowLabel = (actionGroup: readonly RowAction[]) => {
  const [firstAction] = actionGroup;
  if (firstAction === undefined) return undefined;

  return actionGroup.every((rowAction) => rowAction.sharedRowLabel === firstAction.sharedRowLabel)
    ? firstAction.sharedRowLabel
    : undefined;
};

export const makeMenuGroups = (actionGroups: readonly (readonly RowAction[])[]): readonly MenuGroup[] =>
  actionGroups.map((actionGroup) => ({
    groupKey: actionGroup.map((rowAction) => rowAction.commandId).join(" "),
    rowActions: actionGroup,
    sharedRowLabel: findSharedRowLabel(actionGroup)
  }));

const findSessionListItem = (askingContext: AskingContext, sessionId: string | undefined) =>
  [...askingContext.projectRows, ...askingContext.archiveProjectRows]
    .flatMap((projectRow) => projectRow.sessionRows)
    .map((sessionRow) => sessionRow.sessionListItem)
    .find((sessionListItem) => sessionListItem.sessionId === sessionId);

const listSessionListItems = (projectRows: readonly ProjectRowData[], projectPath?: string) =>
  projectRows
    .filter((projectRow) => projectPath === undefined || projectRow.projectListItem.path === projectPath)
    .flatMap((projectRow) => projectRow.sessionRows.map((sessionRow) => sessionRow.sessionListItem));

const listStoppedSessionListItems = (
  askingContext: AskingContext,
  commandId: RowAction["commandId"],
  commandArgument: RowCommandArgument
) => {
  if (commandId === SESSION_COMMANDS.STOP_AGENT) {
    const sessionListItem = findSessionListItem(askingContext, commandArgument.sessionId);

    return sessionListItem === undefined ? [] : [sessionListItem];
  }
  if (commandId === SESSION_COMMANDS.STOP_PROJECT_AGENTS)
    return listSessionListItems(askingContext.projectRows, commandArgument.projectPath);
  if (commandId === SESSION_COMMANDS.STOP_ARCHIVED_PROJECT_AGENTS)
    return listSessionListItems(askingContext.archiveProjectRows, commandArgument.projectPath);
  if (commandId === SESSION_COMMANDS.STOP_ONGOING_AGENTS) return listSessionListItems(askingContext.projectRows);

  return listSessionListItems(askingContext.archiveProjectRows);
};

const makeStopAgentsQuestion = (runningAgentNames: readonly string[], turnRunningCount: number) => {
  const [firstRunningAgentName] = runningAgentNames;
  if (runningAgentNames.length === 1 && firstRunningAgentName !== undefined)
    return {
      answer: {
        consequence: SESSION_NOTICES.STOP_AGENT_MID_TURN_CONSEQUENCE,
        label: SESSION_LABELS.STOP_AGENT
      },
      title: SESSION_NOTICES.CONFIRM_STOP_AGENT(firstRunningAgentName)
    };

  return {
    answer: {
      consequence: SESSION_NOTICES.STOP_AGENTS_MID_TURN_CONSEQUENCE(turnRunningCount),
      label: SESSION_LABELS.STOP_AGENTS
    },
    title: SESSION_NOTICES.CONFIRM_STOP_AGENTS(runningAgentNames.length)
  };
};

const askDestructiveQuestion = (
  askingContext: AskingContext,
  question: {readonly answer: {readonly consequence: string; readonly label: string}; readonly title: string},
  onConfirm: () => void
) => {
  askingContext.showUserInput({
    _tag: USER_INPUT_TAGS.QUESTION,
    answers: [{...question.answer, answerId: question.answer.label, isDestructive: true}],
    onConfirm,
    title: question.title
  });
};

const stopAgentsAsking = (askingContext: AskingContext, rowAction: RowAction, commandArgument: RowCommandArgument) => {
  const runningSessionListItems = listStoppedSessionListItems(
    askingContext,
    rowAction.commandId,
    commandArgument
  ).filter((sessionListItem) => sessionListItem.isAgentRunning);
  const turnRunningCount = runningSessionListItems.filter((sessionListItem) =>
    TURN_RUNNING_STATUSES.includes(sessionListItem.status)
  ).length;
  const stopAgents = () => {
    runCommandOnHost(rowAction.commandId, commandArgument);
  };
  if (turnRunningCount === 0) {
    stopAgents();

    return;
  }
  const runningAgentNames = runningSessionListItems.map((sessionListItem) => sessionListItem.displayName);

  askDestructiveQuestion(askingContext, makeStopAgentsQuestion(runningAgentNames, turnRunningCount), stopAgents);
};

const removeSessionAsking = (askingContext: AskingContext, commandArgument: RowCommandArgument) => {
  const sessionListItem = findSessionListItem(askingContext, commandArgument.sessionId);
  const removeSession = () => {
    runCommandOnHost(SESSION_COMMANDS.REMOVE, commandArgument);
  };
  if (sessionListItem === undefined || !sessionListItem.isAgentRunning) {
    removeSession();

    return;
  }

  askDestructiveQuestion(
    askingContext,
    {
      answer: {consequence: SESSION_NOTICES.REMOVE_STOPPING_AGENT, label: SESSION_LABELS.CONFIRM_REMOVE},
      title: SESSION_NOTICES.CONFIRM_REMOVE_RUNNING(sessionListItem.displayName)
    },
    removeSession
  );
};

const renameSessionAsking = (askingContext: AskingContext, commandArgument: RowCommandArgument) => {
  const sessionListItem = findSessionListItem(askingContext, commandArgument.sessionId);
  if (sessionListItem === undefined) return;

  askingContext.showUserInput({
    _tag: USER_INPUT_TAGS.TEXT,
    onEnterText: (enteredText) => {
      runCommandOnHost(SESSION_COMMANDS.RENAME, {customName: enteredText, sessionId: sessionListItem.sessionId});
    },
    title: SESSION_LABELS.RENAME,
    value: sessionListItem.displayName
  });
};

const renameBranchAsking = (askingContext: AskingContext, commandArgument: RowCommandArgument) => {
  const sessionListItem = findSessionListItem(askingContext, commandArgument.sessionId);
  if (sessionListItem === undefined) return;

  askingContext.showUserInput({
    _tag: USER_INPUT_TAGS.TEXT,
    onEnterText: (enteredText) => {
      if (enteredText.trim() === "") return;
      runCommandOnHost(SESSION_COMMANDS.RENAME_BRANCH, {branchName: enteredText, sessionId: sessionListItem.sessionId});
    },
    title: SESSION_LABELS.RENAME_BRANCH,
    value: sessionListItem.branchName ?? ""
  });
};

// Moving restarts a running agent in the new folder, so it asks only when that would cut a turn short.
const moveSessionAsking = (
  askingContext: AskingContext,
  movedSession: SessionListItemDto,
  moveCommand: {readonly commandArgument: CommandRequest; readonly commandId: RowAction["commandId"]}
) => {
  const moveSession = () => {
    runCommandOnHost(moveCommand.commandId, moveCommand.commandArgument);
  };
  if (!movedSession.isAgentRunning || !TURN_RUNNING_STATUSES.includes(movedSession.status)) {
    moveSession();

    return;
  }

  askDestructiveQuestion(
    askingContext,
    {
      answer: {consequence: SESSION_NOTICES.RESTART_AGENT_MID_TURN_CONSEQUENCE, label: SESSION_LABELS.RESTART_AGENT},
      title: SESSION_NOTICES.CONFIRM_RESTART_AGENT(movedSession.displayName)
    },
    moveSession
  );
};

const changeWorkingTreeAsking = (askingContext: AskingContext, commandArgument: RowCommandArgument) => {
  const movedSession = findSessionListItem(askingContext, commandArgument.sessionId);
  if (movedSession === undefined) return;

  askingContext.showUserInput({
    _tag: USER_INPUT_TAGS.WORKING_TREE,
    branches: undefined,
    movedSession,
    onMove: (changeWorkingTreeRequest) => {
      moveSessionAsking(askingContext, movedSession, {
        commandArgument: changeWorkingTreeRequest,
        commandId: SESSION_COMMANDS.CHANGE_WORKING_TREE
      });
    },
    title: SESSION_LABELS.CHANGE_WORKING_TREE(movedSession.displayName)
  });
};

const unlinkWorktreeAsking = (askingContext: AskingContext, commandArgument: RowCommandArgument) => {
  const movedSession = findSessionListItem(askingContext, commandArgument.sessionId);
  if (movedSession === undefined) return;

  moveSessionAsking(askingContext, movedSession, {commandArgument, commandId: SESSION_COMMANDS.UNLINK_WORKTREE});
};

const linkPullRequestAsking = (askingContext: AskingContext, commandArgument: RowCommandArgument) => {
  const linkedSession = findSessionListItem(askingContext, commandArgument.sessionId);
  if (linkedSession === undefined) return;

  askingContext.showUserInput({
    _tag: USER_INPUT_TAGS.PULL_REQUEST,
    linkedSession,
    onLink: (pullRequestNumber) => {
      runCommandOnHost(GITHUB_CLI_COMMANDS.LINK_SESSION_PULL_REQUEST, {
        pullRequestNumber,
        sessionId: linkedSession.sessionId
      });
    },
    pullRequests: undefined,
    submitLabel: GITHUB_CLI_LABELS.LINK,
    title: GITHUB_CLI_LABELS.LINK_PULL_REQUEST(linkedSession.displayName)
  });
  askHostForPullRequests(linkedSession.sessionId);
};

const listPullRequestBranches = (sessionListItem: SessionListItemDto) =>
  sessionListItem.branches.flatMap((sessionBranch) =>
    sessionBranch.pullRequest === undefined
      ? []
      : [{...sessionBranch.pullRequest, branchName: sessionBranch.branchName}]
  );

// A session whose branches have several pull requests asks which one to open.
const openPullRequestAsking = (askingContext: AskingContext, commandArgument: RowCommandArgument) => {
  const openedSession = findSessionListItem(askingContext, commandArgument.sessionId);
  if (openedSession === undefined) return;
  const pullRequestBranches = listPullRequestBranches(openedSession);
  const openChosenPullRequest = (pullRequestNumber: number) => {
    const chosenBranch = openedSession.branches.find(
      (sessionBranch) => sessionBranch.pullRequest?.number === pullRequestNumber
    );
    if (chosenBranch !== undefined) openSessionBranchPullRequest(openedSession.sessionId, chosenBranch);
  };
  const [onlyPullRequestBranch] = pullRequestBranches;
  if (onlyPullRequestBranch === undefined) {
    runCommandOnHost(GITHUB_CLI_COMMANDS.OPEN_SESSION_PULL_REQUEST, commandArgument);

    return;
  }
  if (pullRequestBranches.length === 1) {
    openChosenPullRequest(onlyPullRequestBranch.number);

    return;
  }

  askingContext.showUserInput({
    _tag: USER_INPUT_TAGS.PULL_REQUEST,
    linkedSession: openedSession,
    onLink: openChosenPullRequest,
    pullRequests: {pullRequests: pullRequestBranches, sessionId: openedSession.sessionId},
    submitLabel: GITHUB_CLI_LABELS.OPEN,
    title: GITHUB_CLI_LABELS.OPEN_PULL_REQUEST(openedSession.displayName)
  });
};

const findListedProject = (askingContext: AskingContext, commandArgument: RowCommandArgument) =>
  askingContext.projectRows
    .map((projectRow) => projectRow.projectListItem)
    .find((listedProject) => listedProject.path === commandArgument.projectPath);

const editProjectSettings = (askingContext: AskingContext, commandArgument: RowCommandArgument) => {
  const projectListItem = findListedProject(askingContext, commandArgument);
  if (projectListItem === undefined) return;

  askingContext.showUserInput({
    _tag: USER_INPUT_TAGS.PROJECT_SETTINGS,
    onSave: (settings) => {
      runCommandOnHost(PROJECT_COMMANDS.SAVE_SETTINGS, {projectPath: projectListItem.path, settings});
    },
    settings: projectListItem.settings,
    title: PROJECT_SETTINGS_LABELS.TITLE(projectListItem.name)
  });
};

const cleanUpLeftoversAsking = (askingContext: AskingContext, commandArgument: RowCommandArgument) => {
  const projectListItem = findListedProject(askingContext, commandArgument);
  if (projectListItem === undefined) return;

  askingContext.showUserInput({
    _tag: USER_INPUT_TAGS.CLEAN_UP,
    leftovers: undefined,
    onDelete: (chosenLeftovers) => {
      runCommandOnHost(WORKTREE_COMMANDS.CLEAN_UP_LEFTOVERS, {...chosenLeftovers, projectPath: projectListItem.path});
    },
    projectPath: projectListItem.path,
    title: LEFTOVER_LABELS.TITLE(projectListItem.name)
  });
  askHostForLeftovers(projectListItem.path);
};

const importSessionsAsking = (askingContext: AskingContext, commandArgument: RowCommandArgument) => {
  const projectListItem = findListedProject(askingContext, commandArgument);
  if (projectListItem === undefined) return;

  askingContext.showUserInput({
    _tag: USER_INPUT_TAGS.IMPORT_SESSIONS,
    importableSessions: undefined,
    onImport: (importedSessions) => {
      askingContext.revealSessionsProject(projectListItem.path);
      runCommandOnHost(SESSION_COMMANDS.IMPORT, {importedSessions, projectPath: projectListItem.path});
    },
    projectPath: projectListItem.path,
    title: SESSION_IMPORT_LABELS.TITLE(projectListItem.name)
  });
  askHostForImportableSessions(projectListItem.path);
};

const startSession = (askingContext: AskingContext, newSessionRequest: CommandRequest) => {
  if (typeof newSessionRequest.projectPath === "string")
    askingContext.revealSessionsProject(newSessionRequest.projectPath);
  runCommandOnHost(SESSION_COMMANDS.NEW_IN_CHOSEN_PROJECT, newSessionRequest);
};

const showNewSessionInput = (askingContext: AskingContext, projectPath: string | undefined) => {
  askForBranchesWhenNeeded(
    undefined,
    findDefaultChoices(projectPath, askingContext.projectRows, askingContext.agentRows)
  );
  askingContext.showUserInput({
    _tag: USER_INPUT_TAGS.NEW_SESSION,
    branches: undefined,
    chosenProjectPath: projectPath,
    onStart: (newSessionRequest) => {
      startSession(askingContext, newSessionRequest);
    },
    title: SESSION_LABELS.NEW_SESSION
  });
};

const startSessionAsking = (askingContext: AskingContext, commandArgument: RowCommandArgument) => {
  const [onlyProjectRow] = askingContext.projectRows;
  if (onlyProjectRow === undefined) {
    runCommandOnHost(PROJECT_COMMANDS.ADD);

    return;
  }
  const projectPath =
    commandArgument.projectPath ??
    (askingContext.projectRows.length === 1 ? onlyProjectRow.projectListItem.path : undefined);
  const projectRow = askingContext.projectRows.find((listedRow) => listedRow.projectListItem.path === projectPath);
  const isChoiceLeft =
    projectRow === undefined ||
    projectRow.areSessionsLoading ||
    projectRow.worktrees !== undefined ||
    isAgentChoiceShown(askingContext.agentRows, askingContext.skipAgentPicker);
  if (!isChoiceLeft) {
    const projectChoices = {
      baseBranchName: CURRENT_COMMIT_OPTION_ID,
      projectPath: projectRow.projectListItem.path,
      workingTree: findDefaultWorkingTree(projectRow)
    };
    startSession(askingContext, makeNewSessionRequest(projectChoices, undefined));

    return;
  }
  showNewSessionInput(askingContext, projectPath);
};

const copySessionId = (askingContext: AskingContext, commandArgument: RowCommandArgument) => {
  const sessionListItem = findSessionListItem(askingContext, commandArgument.sessionId);
  if (sessionListItem === undefined || sessionListItem.agentConversationId === undefined) return;
  const agentConversationId = sessionListItem.agentConversationId;
  navigator.clipboard.writeText(agentConversationId).catch(() => {
    askingContext.showUserInput({
      _tag: USER_INPUT_TAGS.TEXT,
      onEnterText: () => undefined,
      title: SESSIONS_LABELS.COPY_SESSION_ID_FAILED,
      value: agentConversationId
    });
  });
};

const askingActions: Partial<Record<RowAction["commandId"], AskingAction>> = {
  [GITHUB_CLI_COMMANDS.LINK_SESSION_PULL_REQUEST]: (askingContext, _rowAction, commandArgument) => {
    linkPullRequestAsking(askingContext, commandArgument);
  },
  [GITHUB_CLI_COMMANDS.OPEN_SESSION_PULL_REQUEST]: (askingContext, _rowAction, commandArgument) => {
    openPullRequestAsking(askingContext, commandArgument);
  },
  [PROJECT_COMMANDS.SAVE_SETTINGS]: (askingContext, _rowAction, commandArgument) => {
    editProjectSettings(askingContext, commandArgument);
  },
  [SESSION_COMMANDS.CHANGE_WORKING_TREE]: (askingContext, _rowAction, commandArgument) => {
    changeWorkingTreeAsking(askingContext, commandArgument);
  },
  [SESSION_COMMANDS.IMPORT]: (askingContext, _rowAction, commandArgument) => {
    importSessionsAsking(askingContext, commandArgument);
  },
  [SESSION_COMMANDS.NEW_IN_CHOSEN_PROJECT]: (askingContext, _rowAction, commandArgument) => {
    startSessionAsking(askingContext, commandArgument);
  },
  [SESSION_COMMANDS.REMOVE]: (askingContext, _rowAction, commandArgument) => {
    removeSessionAsking(askingContext, commandArgument);
  },
  [SESSION_COMMANDS.RENAME]: (askingContext, _rowAction, commandArgument) => {
    renameSessionAsking(askingContext, commandArgument);
  },
  [SESSION_COMMANDS.RENAME_BRANCH]: (askingContext, _rowAction, commandArgument) => {
    renameBranchAsking(askingContext, commandArgument);
  },
  [SESSION_COMMANDS.STOP_AGENT]: stopAgentsAsking,
  [SESSION_COMMANDS.STOP_ARCHIVED_AGENTS]: stopAgentsAsking,
  [SESSION_COMMANDS.STOP_ARCHIVED_PROJECT_AGENTS]: stopAgentsAsking,
  [SESSION_COMMANDS.STOP_ONGOING_AGENTS]: stopAgentsAsking,
  [SESSION_COMMANDS.STOP_PROJECT_AGENTS]: stopAgentsAsking,
  [SESSION_COMMANDS.UNLINK_WORKTREE]: (askingContext, _rowAction, commandArgument) => {
    unlinkWorktreeAsking(askingContext, commandArgument);
  },
  [VSCODE_LOOK_COMMANDS.APPLY]: (askingContext) => {
    if (askingContext.vsCodeLook !== undefined)
      askingContext.showUserInput(makeVsCodeLookQuestion(askingContext.vsCodeLook));
  },
  [WEBVIEW_ACTIONS.COPY_SESSION_ID]: (askingContext, _rowAction, commandArgument) => {
    copySessionId(askingContext, commandArgument);
  },
  [WORKTREE_COMMANDS.CLEAN_UP_LEFTOVERS]: (askingContext, _rowAction, commandArgument) => {
    cleanUpLeftoversAsking(askingContext, commandArgument);
  }
};

export const runRowActionAsking = (
  askingContext: AskingContext,
  rowAction: RowAction,
  commandArgument: RowCommandArgument | undefined
) => {
  const askingAction = askingActions[rowAction.commandId];
  if (askingAction === undefined) {
    runCommandOnHost(rowAction.commandId, commandArgument);

    return;
  }

  askingAction(askingContext, rowAction, commandArgument ?? {});
};
