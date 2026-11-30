---
name: aggregor
description:
  Manage and configure Aggregor, the VS Code extension that runs coding-agent sessions. Use when the user asks to list,
  start, open, rename, reorder, archive, stop or remove Aggregor sessions; move a session to a worktree or rename its
  branch; add, remove, reorder or configure projects; clean up leftover worktrees; import conversations; link pull
  requests; add or send review comments; write a commit message; set the default agent or add an agent CLI; change
  Aggregor's settings; or set VS Code up the way Aggregor is meant to look (side bar on the right, activity bar on top,
  panel at the bottom).
metadata:
  version: "0.0.27"
---

# Aggregor

Aggregor's VS Code window serves an HTTP API on a Unix socket:

```sh
SOCK="${AGGREGOR_API_SOCKET:-$HOME/.aggregor/api.sock}"
curl -s --unix-socket "$SOCK" http://aggregor/commands
curl -s --unix-socket "$SOCK" -H 'content-type: application/json' -d '{"sessionId":"..."}' http://aggregor/commands/<commandId>
```

- `GET /commands` lists every command with its request's JSON Schema; check a body against it before sending. Send no
  body when a command has none. Leave optional fields out; never send `null`.
- Take ids and paths from the reads below, never guess them. Put query values through URL encoding
  (`curl -G --data-urlencode projectPath=...`).
- A success is 200 `{"result": ...}`. A failure is `{"error", "message"}`: 400 `InvalidArguments`, 404
  `CommandNotFound`, 422 `CommandFailed` or `ReadFailed`; tell the user its message.
- When curl can't connect (exit code 7: connection refused, or no such socket), no VS Code window with Aggregor is
  running; tell the user.
- Before a destructive command (removing a session, which deletes its worktree; removing a project; stopping agents;
  cleaning up leftovers), ask the user, unless they asked for exactly that.

## Reads

- `GET /projects`: the listed projects (path, name, settings), in the Sessions list's order.
  `GET /projects/sessions?projectPath=&shownPageCount=1` returns one project with its 10 newest sessions (id, title,
  agent, status, branch, worktree, pull request) and its worktrees; when `sessionPage.hiddenSessionCount` is above 0,
  `shownPageCount=N` returns its 10 × N newest.
- `GET /archive`: the same for archived sessions.
- `GET /agents`: the agents whose command is on PATH, the default first.
- `GET /settings`: every Aggregor setting's current value.
- `GET /projects/branches?projectPath=`, `/projects/leftovers?projectPath=`,
  `/projects/importable-sessions?projectPath=`.
- `GET /sessions/pull-requests?sessionId=`, `/sessions/processes?sessionId=` (what runs in the session's agent terminal
  and folder shell).
- `GET /review-comments`: the review comments not sent yet.
- `GET /skills`: the agent skills on the machine, the global ones and each listed project's, each once with the agents
  that load it and its `SKILL.md` path.

## Use cases

Each line is a `POST /commands/<commandId>` and the fields its body takes.

Sessions:

- Start one: `aggregorApp.newSessionInChosenProject` with `projectPath`, `workingTree` and, for an agent other than the
  default, `agentId`. `workingTree` is `{"_tag":"ProjectRoot"}`, `{"_tag":"NewWorktree"}` (with `baseBranchName` from
  the branches read to start from another branch) or `{"_tag":"ExistingWorktree","worktreePath":...}` (one of the
  project's `worktrees`).
- Show one in its tab: `aggregorApp.openSession` `sessionId`; this resumes an exited session's conversation.
- Rename: `aggregorApp.renameSession` `sessionId`, `customName` (an empty name hands the title back to the agent).
  Rename its branch: `aggregorApp.renameSessionBranch` `sessionId`, `branchName`.
- Move to another working tree: `aggregorApp.changeSessionWorkingTree` `sessionId`, `workingTree`; back to the project
  root: `aggregorApp.unlinkSessionWorktree` `sessionId`.
- Reorder: `aggregorApp.moveSessionUp`, `aggregorApp.moveSessionDown` `sessionId`.
- Archive: `aggregorApp.archiveSession` and `aggregorApp.unarchiveSession` `sessionId`,
  `aggregorApp.archiveProjectSessions` `projectPath`, `aggregorApp.archiveOngoingSessions` (every listed session). An
  archived agent keeps running.
- Stop agents: `aggregorApp.stopSessionAgent` `sessionId`; `aggregorApp.stopProjectSessionAgents` and
  `aggregorApp.stopArchivedProjectSessionAgents` `projectPath`; `aggregorApp.stopOngoingSessionAgents`,
  `aggregorApp.stopArchivedSessionAgents`.
- Remove: `aggregorApp.removeSession` `sessionId` stops its agent and deletes its worktree, keeping the branch.
- Open a terminal: `aggregorApp.openSessionFolderTerminal` `sessionId`, `aggregorApp.openProjectTerminal` `projectPath`.
- Import earlier conversations: `aggregorApp.importSessions` `projectPath`, `importedSessions` copied from the
  importable-sessions read.

Projects:

- Add: `aggregorApp.addProjectFolder` `projectPath`, the absolute path of an existing folder. (`aggregorApp.addProject`
  opens VS Code's folder picker for the user instead.)
- Remove from the list: `aggregorApp.removeProject` `projectPath`. Reorder: `aggregorApp.moveProjectUp`,
  `aggregorApp.moveProjectDown` `projectPath`.
- Configure: `aggregorApp.saveProjectSettings` `projectPath`, `settings`: send the project's whole
  `projectListItem.settings` with your change (`worktreeFolder`, `filesToCopy`, `setupScript` run in each new worktree,
  `newSessionWorkingTree`, `cleanUpBaseBranch`).
- Clean up leftover worktrees and `aggregor/*` branches: read the leftovers, then `aggregorApp.cleanUpProjectLeftovers`
  `projectPath`, `branchNames`, `worktreePaths` with the ones to delete.

Pull requests (needs `gh`): `aggregorApp.linkSessionPullRequest` `sessionId`, `pullRequestNumber` (from the session's
pull-requests read); `aggregorApp.unlinkSessionPullRequest` and `aggregorApp.openSessionPullRequest` `sessionId`;
`aggregorApp.signInToGitHubCli` opens `gh auth login` in a terminal.

Review comments: `aggregorApp.addReviewComment` `filePath` (absolute), `startLine`, `endLine` (1-based), `body`;
`aggregorApp.editReviewComment` `reviewCommentId`, `body`; `aggregorApp.removeReviewComment` `reviewCommentId`;
`aggregorApp.sendSessionReviewComments` `sessionId` pastes the comments under its folder into its agent's prompt;
`aggregorApp.sendReviewComments` sends them to the session last in view.

Commit: `aggregorApp.generateCommitMessage` `{"rootUri":{"fsPath":"<repository root>"}}` writes the staged diff's commit
message, then commits and pushes it unless the `autoCommit` and `autoPush` settings are off.

Agents and settings:

- Default agent: `aggregorApp.setDefaultAgent` `agentId`.
- One setting: `aggregorApp.updateSetting` `setting`, `value` (the schema lists each setting and its values); it returns
  the previous value, to report or undo. `agents` adds a CLI, changes a built-in's name, command, arguments, `env` or
  icon, or hides one with `null`; it replaces the whole value, so start from the settings read.
- `aggregorApp.openSettings` shows Aggregor's settings to the user; `aggregorApp.installRequiredTools` installs a
  missing tmux or `gh` in a terminal.
- What's new in Aggregor: `aggregorApp.showWhatsNew` opens the What's New dialog in the Sessions view;
  `aggregorApp.openAppUpdate` opens Aggregor's page in the Extensions view, where VS Code installs a newer version.

## VS Code's look

Aggregor is meant to run in VS Code set up like this. When the user asks for that look, or to move the side bar,
activity bar or panel, change their VS Code user settings yourself; Aggregor has no command for it.

```jsonc
{
  // Layout: files on the right, the activity bar across the top
  "workbench.sideBar.location": "right",
  "workbench.activityBar.location": "top",
  "workbench.layoutControl.enabled": false,
  "workbench.view.alwaysShowHeaderActions": true,
  "window.menuBarVisibility": "compact",
  "debug.toolBarLocation": "commandCenter",
  // Chrome
  "workbench.experimental.modernUI": true,
  "workbench.modernUIFrostedGlass": false,
  "workbench.reduceTransparency": "on",
  "workbench.sizeCustomizations": {"panels.spacing": 8},
  // Editors and tabs
  "workbench.startupEditor": "none",
  "workbench.editor.empty.hint": "hidden",
  "workbench.editor.enablePreview": false,
  "workbench.editor.highlightModifiedTabs": true,
  "workbench.editor.tabSizingFixedMaxWidth": 50,
  "editor.minimap.enabled": false,
  "editor.stickyScroll.enabled": false,
  "terminal.integrated.stickyScroll.enabled": false,
  // Trees
  "workbench.tree.indent": 15,
  "workbench.tree.renderIndentGuides": "none",
  "workbench.tree.enableStickyScroll": false,
  "explorer.compactFolders": false
}
```

- The file is `~/.config/Code/User/settings.json` on Linux and `~/Library/Application Support/Code/User/settings.json`
  on macOS (`Code - Insiders` for Insiders). A window on another profile reads `User/profiles/<id>/settings.json`; ask
  which one when unsure.
- It is JSON with comments and trailing commas: change or add only these keys with a small edit, and keep every other
  line and comment. Before writing, show the user the keys you will change with their current values, and apply only
  what they agree to. VS Code applies the change without a reload.
- The panel's alignment is window layout, not a setting: for the panel at the bottom spanning the right, tell the user
  to run **Set Panel Alignment to Right** from the Command Palette.
