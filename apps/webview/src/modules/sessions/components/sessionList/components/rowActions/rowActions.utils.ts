import {
  ALWAYS_SHOWN_ACTION_BAR,
  HOVER_ACTION_BAR,
  TITLE_LINE_HOVER_ACTION_BAR,
  TURN_RUNNING_STATUSES
} from "@/modules/sessions/components/sessionList/components/rowActions/rowActions.constant.ts";
import {CURRENT_COMMIT_OPTION_ID} from "@/modules/sessions/components/userInputDialog/components/newSessionInput/newSessionInput.constant.ts";
import {
  askForBranchesWhenNeeded,
  findDefaultChoices,
  findDefaultWorkingTree,
  isAgentChoiceShown,
  makeNewSessionRequest
} from "@/modules/sessions/components/userInputDialog/components/newSessionInput/newSessionInput.utils.ts";
import {
  MENU_GROUP_LAYOUTS,
  SESSIONS_LABELS,
  USER_INPUT_TAGS,
  WEBVIEW_ACTIONS
} from "@/modules/sessions/sessions.constant.ts";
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
  UserInputAction,
  RowActionContext,
  MenuGroup
} from "@/modules/sessions/components/sessionList/components/rowActions/rowActions.type.ts";
import type {MenuGroupLayout, RowAction} from "@/modules/sessions/sessions.type.ts";
import type {CommandRequest, ProjectRowData, RowCommandArgument} from "@/views/sessions/sessions.view.type.ts";

export const selectActionBarClassName = (isHeader: boolean, isActionBarOnTitleLine: boolean) => {
  if (isHeader) return ALWAYS_SHOWN_ACTION_BAR;

  return isActionBarOnTitleLine ? TITLE_LINE_HOVER_ACTION_BAR : HOVER_ACTION_BAR;
};

// A group draws as a row of buttons only when all its items are made for that row.
const findMenuGroupLayout = (actionGroup: readonly RowAction[]): MenuGroupLayout => {
  const [firstAction] = actionGroup;
  if (firstAction === undefined || firstAction.menuLayout === undefined) return MENU_GROUP_LAYOUTS.LIST;
  const firstActionLayout = firstAction.menuLayout;

  return actionGroup.every((rowAction) => rowAction.menuLayout === firstActionLayout)
    ? firstActionLayout
    : MENU_GROUP_LAYOUTS.LIST;
};

export const makeMenuGroups = (actionGroups: readonly (readonly RowAction[])[]): readonly MenuGroup[] =>
  actionGroups.map((actionGroup) => ({
    groupKey: actionGroup.map((rowAction) => rowAction.commandId).join(" "),
    layout: findMenuGroupLayout(actionGroup),
    rowActions: actionGroup
  }));

const findSessionListItem = (rowActionContext: RowActionContext, sessionId: string | undefined) =>
  [...rowActionContext.projectRows, ...rowActionContext.archiveProjectRows]
    .flatMap((projectRow) => projectRow.sessionRows)
    .map((sessionRow) => sessionRow.sessionListItem)
    .find((sessionListItem) => sessionListItem.sessionId === sessionId);

const listSessionListItems = (projectRows: readonly ProjectRowData[], projectPath?: string) =>
  projectRows
    .filter((projectRow) => projectPath === undefined || projectRow.projectListItem.path === projectPath)
    .flatMap((projectRow) => projectRow.sessionRows.map((sessionRow) => sessionRow.sessionListItem));

const listStoppedSessionListItems = (
  rowActionContext: RowActionContext,
  commandId: RowAction["commandId"],
  commandArgument: RowCommandArgument
) => {
  if (commandId === SESSION_COMMANDS.STOP_AGENT) {
    const sessionListItem = findSessionListItem(rowActionContext, commandArgument.sessionId);

    return sessionListItem === undefined ? [] : [sessionListItem];
  }
  if (commandId === SESSION_COMMANDS.STOP_PROJECT_AGENTS)
    return listSessionListItems(rowActionContext.projectRows, commandArgument.projectPath);
  if (commandId === SESSION_COMMANDS.STOP_ARCHIVED_PROJECT_AGENTS)
    return listSessionListItems(rowActionContext.archiveProjectRows, commandArgument.projectPath);
  if (commandId === SESSION_COMMANDS.STOP_ONGOING_AGENTS) return listSessionListItems(rowActionContext.projectRows);

  return listSessionListItems(rowActionContext.archiveProjectRows);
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
  rowActionContext: RowActionContext,
  question: {readonly answer: {readonly consequence: string; readonly label: string}; readonly title: string},
  onConfirm: () => void
) => {
  rowActionContext.showUserInput({
    _tag: USER_INPUT_TAGS.QUESTION,
    answers: [{...question.answer, answerId: question.answer.label, isDestructive: true}],
    onConfirm,
    title: question.title
  });
};

const stopAgentsWithConfirmation = (
  rowActionContext: RowActionContext,
  rowAction: RowAction,
  commandArgument: RowCommandArgument
) => {
  const runningSessionListItems = listStoppedSessionListItems(
    rowActionContext,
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

  askDestructiveQuestion(rowActionContext, makeStopAgentsQuestion(runningAgentNames, turnRunningCount), stopAgents);
};

const removeSessionWithConfirmation = (rowActionContext: RowActionContext, commandArgument: RowCommandArgument) => {
  const sessionListItem = findSessionListItem(rowActionContext, commandArgument.sessionId);
  const removeSession = () => {
    runCommandOnHost(SESSION_COMMANDS.REMOVE, commandArgument);
  };
  if (sessionListItem === undefined || !sessionListItem.isAgentRunning) {
    removeSession();

    return;
  }

  askDestructiveQuestion(
    rowActionContext,
    {
      answer: {consequence: SESSION_NOTICES.REMOVE_STOPPING_AGENT, label: SESSION_LABELS.CONFIRM_REMOVE},
      title: SESSION_NOTICES.CONFIRM_REMOVE_RUNNING(sessionListItem.displayName)
    },
    removeSession
  );
};

const askForSessionName = (rowActionContext: RowActionContext, commandArgument: RowCommandArgument) => {
  const sessionListItem = findSessionListItem(rowActionContext, commandArgument.sessionId);
  if (sessionListItem === undefined) return;

  rowActionContext.showUserInput({
    _tag: USER_INPUT_TAGS.TEXT,
    onEnterText: (enteredText) => {
      runCommandOnHost(SESSION_COMMANDS.RENAME, {customName: enteredText, sessionId: sessionListItem.sessionId});
    },
    title: SESSION_LABELS.RENAME,
    value: sessionListItem.displayName
  });
};

const askForBranchName = (rowActionContext: RowActionContext, commandArgument: RowCommandArgument) => {
  const sessionListItem = findSessionListItem(rowActionContext, commandArgument.sessionId);
  if (sessionListItem === undefined) return;

  rowActionContext.showUserInput({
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
const moveSessionWithConfirmation = (
  rowActionContext: RowActionContext,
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
    rowActionContext,
    {
      answer: {consequence: SESSION_NOTICES.RESTART_AGENT_MID_TURN_CONSEQUENCE, label: SESSION_LABELS.RESTART_AGENT},
      title: SESSION_NOTICES.CONFIRM_RESTART_AGENT(movedSession.displayName)
    },
    moveSession
  );
};

const askForWorkingTree = (rowActionContext: RowActionContext, commandArgument: RowCommandArgument) => {
  const movedSession = findSessionListItem(rowActionContext, commandArgument.sessionId);
  if (movedSession === undefined) return;

  rowActionContext.showUserInput({
    _tag: USER_INPUT_TAGS.WORKING_TREE,
    branches: undefined,
    movedSession,
    onMove: (changeWorkingTreeRequest) => {
      moveSessionWithConfirmation(rowActionContext, movedSession, {
        commandArgument: changeWorkingTreeRequest,
        commandId: SESSION_COMMANDS.CHANGE_WORKING_TREE
      });
    },
    title: SESSION_LABELS.CHANGE_WORKING_TREE(movedSession.displayName)
  });
};

const unlinkWorktreeWithConfirmation = (rowActionContext: RowActionContext, commandArgument: RowCommandArgument) => {
  const movedSession = findSessionListItem(rowActionContext, commandArgument.sessionId);
  if (movedSession === undefined) return;

  moveSessionWithConfirmation(rowActionContext, movedSession, {
    commandArgument,
    commandId: SESSION_COMMANDS.UNLINK_WORKTREE
  });
};

const askForPullRequestToLink = (rowActionContext: RowActionContext, commandArgument: RowCommandArgument) => {
  const linkedSession = findSessionListItem(rowActionContext, commandArgument.sessionId);
  if (linkedSession === undefined) return;

  rowActionContext.showUserInput({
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
const pickPullRequestToOpen = (rowActionContext: RowActionContext, commandArgument: RowCommandArgument) => {
  const openedSession = findSessionListItem(rowActionContext, commandArgument.sessionId);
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

  rowActionContext.showUserInput({
    _tag: USER_INPUT_TAGS.PULL_REQUEST,
    linkedSession: openedSession,
    onLink: openChosenPullRequest,
    pullRequests: {pullRequests: pullRequestBranches, sessionId: openedSession.sessionId},
    submitLabel: GITHUB_CLI_LABELS.OPEN,
    title: GITHUB_CLI_LABELS.OPEN_PULL_REQUEST(openedSession.displayName)
  });
};

const findListedProject = (rowActionContext: RowActionContext, commandArgument: RowCommandArgument) =>
  rowActionContext.projectRows
    .map((projectRow) => projectRow.projectListItem)
    .find((listedProject) => listedProject.path === commandArgument.projectPath);

const editProjectSettings = (rowActionContext: RowActionContext, commandArgument: RowCommandArgument) => {
  const projectListItem = findListedProject(rowActionContext, commandArgument);
  if (projectListItem === undefined) return;

  rowActionContext.showUserInput({
    _tag: USER_INPUT_TAGS.PROJECT_SETTINGS,
    onSave: (settings) => {
      runCommandOnHost(PROJECT_COMMANDS.SAVE_SETTINGS, {projectPath: projectListItem.path, settings});
    },
    settings: projectListItem.settings,
    title: PROJECT_SETTINGS_LABELS.TITLE(projectListItem.name)
  });
};

const askForLeftoversToDelete = (rowActionContext: RowActionContext, commandArgument: RowCommandArgument) => {
  const projectListItem = findListedProject(rowActionContext, commandArgument);
  if (projectListItem === undefined) return;

  rowActionContext.showUserInput({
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

const askForSessionsToImport = (rowActionContext: RowActionContext, commandArgument: RowCommandArgument) => {
  const projectListItem = findListedProject(rowActionContext, commandArgument);
  if (projectListItem === undefined) return;

  rowActionContext.showUserInput({
    _tag: USER_INPUT_TAGS.IMPORT_SESSIONS,
    importableSessions: undefined,
    onImport: (importedSessions) => {
      rowActionContext.revealSessionsProject(projectListItem.path);
      runCommandOnHost(SESSION_COMMANDS.IMPORT, {importedSessions, projectPath: projectListItem.path});
    },
    projectPath: projectListItem.path,
    title: SESSION_IMPORT_LABELS.TITLE(projectListItem.name)
  });
  askHostForImportableSessions(projectListItem.path);
};

const startSession = (rowActionContext: RowActionContext, newSessionRequest: CommandRequest) => {
  if (typeof newSessionRequest.projectPath === "string")
    rowActionContext.revealSessionsProject(newSessionRequest.projectPath);
  runCommandOnHost(SESSION_COMMANDS.NEW_IN_CHOSEN_PROJECT, newSessionRequest);
};

const showNewSessionInput = (rowActionContext: RowActionContext, projectPath: string | undefined) => {
  askForBranchesWhenNeeded(
    undefined,
    findDefaultChoices(projectPath, rowActionContext.projectRows, rowActionContext.agentRows)
  );
  rowActionContext.showUserInput({
    _tag: USER_INPUT_TAGS.NEW_SESSION,
    branches: undefined,
    chosenProjectPath: projectPath,
    onStart: (newSessionRequest) => {
      startSession(rowActionContext, newSessionRequest);
    },
    title: SESSION_LABELS.NEW_SESSION
  });
};

const startSessionOrAskForChoices = (rowActionContext: RowActionContext, commandArgument: RowCommandArgument) => {
  const [onlyProjectRow] = rowActionContext.projectRows;
  if (onlyProjectRow === undefined) {
    runCommandOnHost(PROJECT_COMMANDS.ADD);

    return;
  }
  const projectPath =
    commandArgument.projectPath ??
    (rowActionContext.projectRows.length === 1 ? onlyProjectRow.projectListItem.path : undefined);
  const projectRow = rowActionContext.projectRows.find((listedRow) => listedRow.projectListItem.path === projectPath);
  const isChoiceLeft =
    projectRow === undefined ||
    projectRow.areSessionsLoading ||
    projectRow.worktrees !== undefined ||
    isAgentChoiceShown(rowActionContext.agentRows, rowActionContext.skipAgentPicker);
  if (!isChoiceLeft) {
    const projectChoices = {
      baseBranchName: CURRENT_COMMIT_OPTION_ID,
      projectPath: projectRow.projectListItem.path,
      workingTree: findDefaultWorkingTree(projectRow)
    };
    startSession(rowActionContext, makeNewSessionRequest(projectChoices, undefined));

    return;
  }
  showNewSessionInput(rowActionContext, projectPath);
};

const copySessionId = (rowActionContext: RowActionContext, commandArgument: RowCommandArgument) => {
  const sessionListItem = findSessionListItem(rowActionContext, commandArgument.sessionId);
  if (sessionListItem === undefined || sessionListItem.agentConversationId === undefined) return;
  const agentConversationId = sessionListItem.agentConversationId;
  navigator.clipboard.writeText(agentConversationId).catch(() => {
    rowActionContext.showUserInput({
      _tag: USER_INPUT_TAGS.TEXT,
      onEnterText: () => undefined,
      title: SESSIONS_LABELS.COPY_SESSION_ID_FAILED,
      value: agentConversationId
    });
  });
};

const userInputActions: Partial<Record<RowAction["commandId"], UserInputAction>> = {
  [GITHUB_CLI_COMMANDS.LINK_SESSION_PULL_REQUEST]: (rowActionContext, _rowAction, commandArgument) => {
    askForPullRequestToLink(rowActionContext, commandArgument);
  },
  [GITHUB_CLI_COMMANDS.OPEN_SESSION_PULL_REQUEST]: (rowActionContext, _rowAction, commandArgument) => {
    pickPullRequestToOpen(rowActionContext, commandArgument);
  },
  [PROJECT_COMMANDS.SAVE_SETTINGS]: (rowActionContext, _rowAction, commandArgument) => {
    editProjectSettings(rowActionContext, commandArgument);
  },
  [SESSION_COMMANDS.CHANGE_WORKING_TREE]: (rowActionContext, _rowAction, commandArgument) => {
    askForWorkingTree(rowActionContext, commandArgument);
  },
  [SESSION_COMMANDS.IMPORT]: (rowActionContext, _rowAction, commandArgument) => {
    askForSessionsToImport(rowActionContext, commandArgument);
  },
  [SESSION_COMMANDS.NEW_IN_CHOSEN_PROJECT]: (rowActionContext, _rowAction, commandArgument) => {
    startSessionOrAskForChoices(rowActionContext, commandArgument);
  },
  [SESSION_COMMANDS.REMOVE]: (rowActionContext, _rowAction, commandArgument) => {
    removeSessionWithConfirmation(rowActionContext, commandArgument);
  },
  [SESSION_COMMANDS.RENAME]: (rowActionContext, _rowAction, commandArgument) => {
    askForSessionName(rowActionContext, commandArgument);
  },
  [SESSION_COMMANDS.RENAME_BRANCH]: (rowActionContext, _rowAction, commandArgument) => {
    askForBranchName(rowActionContext, commandArgument);
  },
  [SESSION_COMMANDS.STOP_AGENT]: stopAgentsWithConfirmation,
  [SESSION_COMMANDS.STOP_ARCHIVED_AGENTS]: stopAgentsWithConfirmation,
  [SESSION_COMMANDS.STOP_ARCHIVED_PROJECT_AGENTS]: stopAgentsWithConfirmation,
  [SESSION_COMMANDS.STOP_ONGOING_AGENTS]: stopAgentsWithConfirmation,
  [SESSION_COMMANDS.STOP_PROJECT_AGENTS]: stopAgentsWithConfirmation,
  [SESSION_COMMANDS.UNLINK_WORKTREE]: (rowActionContext, _rowAction, commandArgument) => {
    unlinkWorktreeWithConfirmation(rowActionContext, commandArgument);
  },
  [VSCODE_LOOK_COMMANDS.APPLY]: (rowActionContext) => {
    if (rowActionContext.vsCodeLook !== undefined)
      rowActionContext.showUserInput(makeVsCodeLookQuestion(rowActionContext.vsCodeLook));
  },
  [WEBVIEW_ACTIONS.COPY_SESSION_ID]: (rowActionContext, _rowAction, commandArgument) => {
    copySessionId(rowActionContext, commandArgument);
  },
  [WORKTREE_COMMANDS.CLEAN_UP_LEFTOVERS]: (rowActionContext, _rowAction, commandArgument) => {
    askForLeftoversToDelete(rowActionContext, commandArgument);
  }
};

export const runRowAction = (
  rowActionContext: RowActionContext,
  rowAction: RowAction,
  commandArgument: RowCommandArgument | undefined
) => {
  const userInputAction = userInputActions[rowAction.commandId];
  if (userInputAction === undefined) {
    runCommandOnHost(rowAction.commandId, commandArgument);

    return;
  }

  userInputAction(rowActionContext, rowAction, commandArgument ?? {});
};
