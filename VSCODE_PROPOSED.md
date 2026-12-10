# VS Code proposed APIs

What Aggregor builds by hand, or leaves unbuilt, because VS Code's own API for it is still proposed. A proposed API runs
only in Insiders or under F5, and the Marketplace refuses an extension that names one in `enabledApiProposals`, so until
a proposal is stable its stand-in here is what ships. Each entry names the proposal
(`src/vscode-dts/vscode.proposed.<name>.d.ts` in microsoft/vscode; VS Code 1.147 knows 186), the member that would do
the job, what stands in for it, what that costs, and what goes once the proposal is stable. The last section lists the
workarounds that were checked against every proposal and that none would replace. Keep it to what holds now: add, change
or delete an entry in the same commit as its code.

## Built by hand, a proposal would replace it

### Trusting the worktrees folder: `workspaceTrust`

- **The proposal gives:** `workspace.requestResourceTrust({uri, message})`, VS Code's own dialog to trust a given
  folder; `workspace.isResourceTrusted(uri)`; and `workspace.onDidChangeWorkspaceTrustedFolders`. Stable has only
  `workspace.isTrusted` and `onDidGrantWorkspaceTrust`, for the whole window.
- **By hand:** while New worktree is chosen in New Session and `security.workspace.trust.enabled` is on (carried in
  `AGENTS_DRAWN`), a hint names the worktrees folder. **Trust Worktrees Folder…** (`copyPathThenManageTrust`,
  `worktreeTrustHint.utils.ts`) copies its path to the clipboard and runs `workbench.trust.manage` through
  `RUN_COMMAND`, where the user clicks Add Folder and pastes it. Don't show again is kept in the webview's state
  (`decisions/sessions/worktrees.md`, "New Session points to trusting the worktrees folder once").
- **Cost:** the paste is the user's; the copy fails once the page loses focus; and the hint shows whether or not the
  folder is already trusted, until the user hides it.
- **When stable:** the clipboard step, `VS_CODE_COMMANDS.MANAGE_WORKSPACE_TRUST` and its `RUN_COMMAND` entry, the trust
  setting in `AGENTS_DRAWN` and the stored Don't show again go; the button asks `requestResourceTrust`, and the hint
  shows only while `isResourceTrusted` is false.

### A session tab's name: `terminalTitle`

- **The proposal gives:** `TerminalOptions.titleTemplate`, a title template for one terminal; `"${sequence}"` makes the
  tab follow the title its process writes, while every other terminal keeps the user's `terminal.integrated.tabs.title`.
- **By hand:** `SessionService.startSessionTabNameSync`, a background job, calls
  `ITerminalInfraService.nameActiveSessionTab` after each write to a session and whenever a session's tab comes to the
  front; it runs VS Code's `workbench.action.terminal.renameWithArg` command, which renames only the active terminal
  (`decisions/sessions/terminals.md`, "A session's tab shows its row's name"; `terminal.utils.ts`).
- **Cost:** a tab in the background keeps its old name until it next comes to the front, and the tab is matched to its
  terminal by that name.
- **When stable:** `startSessionTabNameSync`, `nameActiveSessionTab` and `VS_CODE_COMMANDS.RENAME_ACTIVE_TERMINAL` go.
  The tab carries the name as its title instead: `apps/extension/assets/tmux.conf` turns on `set-titles` with a
  `set-titles-string` read from a session option Aggregor sets on each rename, so the shared tab follows a
  `switch-client` too.

## Partly covered by a proposal

### Marking sessions a restart cut off: `environmentPower`

- **The proposal gives:** `env.power.onWillShutdown` ("Fires when the system is about to shut down or reboot"; Linux and
  macOS only), `onDidSuspend` and `onDidResume`.
- **By hand:** `startRunStateSync` clears a session's `running` mark only once tmux's list has held still for 10
  seconds, so the mark outlasts a shutdown, and the next window that starts with no agent running turns every `running`
  mark into `interrupted` (`decisions/status/statusDisplay.md`, "A session cut off by a restart shows as interrupted").
- **Cost:** an agent that stops by itself keeps its mark for 10 seconds.
- **When stable:** the 10-second wait could go on Linux and macOS, with `onWillShutdown` marking the running sessions
  `interrupted`. The start-up rule stays: it also covers a logout, a killed tmux and Windows, which the event misses.

## Built another way because the proposal was turned down

Nothing here is deleted when the proposal is stable; using it is a new decision.

### Sessions and their list: `chatSessionsProvider`

- **The proposal gives:** an extension's agent sessions in VS Code's own sessions UI
  (`chat.createChatSessionItemController`; `ChatSessionItem` with `badge`, `status`, `archived`, `changes`), each
  opening as a chat editor through `ChatSessionContentProvider`.
- **Instead:** the `sessions` table, the Sessions webview (`apps/webview`) and each agent's own TUI in a terminal tab
  over tmux (`decisions/product.md`, "Agents run in their own terminal UIs"). `ROADMAP.md`'s Later holds it.
- **Why it would not replace them:** `ChatSessionStatus` has only `Failed`, `Completed`, `InProgress` and `NeedsInput`
  (no idle, exited or interrupted), an item has no project, and opening one shows a chat, not the agent's TUI.

### Codicon status badges: `codiconDecoration`

- **The proposal gives:** `FileDecoration2`, whose `badge` takes a `ThemeIcon`; `treeItemMarkdownLabel` adds a tree
  label with `$(icon)` in it.
- **Instead:** text badges (`●`, `✓`, `✕`, `○`) while the Sessions view was a tree (`decisions/status/statusDisplay.md`,
  "Each status has a row badge"). The view is a webview now and draws its own icons, so the proposal would change
  nothing.

## Not built, waiting on a proposal

### Comments on the agent's reply: `terminalSelection`

- **The proposal gives:** `Terminal.selection`, the text selected in a terminal. Nothing, proposed or stable, puts a
  comment thread on a terminal.
- **Instead:** nothing. A review comment goes on a file's lines only; `ROADMAP.md`'s "Comment on the agent's last reply"
  is open, and `decisions/review.md` holds the way round it (the reply opened from the agent's transcript as a read-only
  document).
- **When stable:** it still would not see a plain drag: `tmux.conf` turns the mouse on, so a drag selects in tmux's copy
  mode and VS Code's selection stays empty unless the user holds Shift.

### Generate Commit Message inside the commit box: `contribSourceControlInputBoxMenu`

- **The proposal gives:** the `scm/inputBox` menu, which puts a button inside Source Control's commit message box.
- **Instead:** the button sits on the Source Control title bar (`scm/title`, `when: scmProvider == git`) and is greyed
  out through the `aggregorApp.isGeneratingCommitMessage` context key while it runs (`decisions/commitMessage.md`).
- **When stable:** the menu entry moves from `scm/title` to `scm/inputBox`; nothing else changes.

## Designed, not built: picking an element in VS Code's browser

Tried in a headless VS Code 1.147 with a throwaway extension, on stable APIs only: a button on the browser tab's title
bar, Chrome's own highlight in the page, and the clicked element's HTML and computed styles read back, twice on one tab.
Nothing of it is in the repo yet; when it is built, each row below gains the unit that holds it and the rows it does not
use are deleted.

VS Code's integrated browser is a real editor tab with its own address bar, history, DevTools and storage, so none of
that is rebuilt. Its extension API is the `browser` proposal (microsoft/vscode#300319, in Backlog), which opens a tab
and hands out a Chrome DevTools Protocol (CDP) session to it. The proposal has no call that picks an element, and VS
Code's own Add Element to Chat sends only to its own chat, so the picker's CDP calls stay hand-written whatever happens
to the proposal; only the way to reach CDP changes.

| The proposal's API                                                  | What stands in for it now                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | What the stand-in costs                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Picker uses it                 |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| `window.openBrowserTab(url, options)`                               | `commands.executeCommand("workbench.action.browser.open", {url, openToSide, reuseUrlFilter})`, the command VS Code's built-in Simple Browser runs, after the same `commands.getCommands()` check that it exists.                                                                                                                                                                                                                                                                                                                                                                         | The command is VS Code's own, not API, so its id and arguments can change without notice. It returns nothing, so there is no handle on the tab. `openToSide` is the only placement: no `viewColumn`, `preserveFocus` or `background`.                                                                                                                                                                                                                                                                                                                  | Only if Aggregor opens the tab |
| `BrowserTab.startCDPSession()`                                      | `debug.startDebugging` with `{type: "editor-browser", request: "attach", urlFilter, internalConsoleOptions: "neverOpen"}` and `{noDebug, suppressDebugToolbar, suppressDebugStatusbar, suppressDebugView, suppressSaveBeforeStart}`. VS Code's built-in JavaScript debugger attaches to the tab and starts a child session for the page; `commands.executeCommand("extension.js-debug.requestCDPProxy", childSession.id)` then returns the `{host, port, path}` of a WebSocket that speaks CDP, which js-debug documents for extensions (`EXTENSION_AUTHORS.md`, CDP Sharing Mechanism). | A debug session exists for as long as the CDP link is open, so the link is opened for one pick and closed, never held. js-debug starts the page's session itself and passes none of the `suppress` options on, so the floating debug toolbar shows during a pick and the session is listed in Run and Debug; `noDebug` keeps the status bar's colour and `neverOpen` keeps the Debug Console shut. It fails when the user has disabled the built-in JavaScript Debugger. Only the child session answers the proxy request; the parent's never returns. | Yes                            |
| `BrowserCDPSession.sendMessage`, `onDidReceiveMessage`              | A WebSocket client on Node's global `WebSocket` that numbers each request and matches each reply by its id. Events arrive only for the names passed to js-debug's `JsDebug.subscribe` (`Overlay.*`).                                                                                                                                                                                                                                                                                                                                                                                     | Our own request and reply matching, and one more connection, to a port on localhost that js-debug picks.                                                                                                                                                                                                                                                                                                                                                                                                                                               | Yes                            |
| `BrowserCDPSession.close()`, `onDidClose`                           | `debug.stopDebugging(parentSession)` and `debug.onDidTerminateDebugSession`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | The session must be named: `stopDebugging()` with no session terminates instead of disconnecting, which closes the browser tab. Disconnecting takes about 2 seconds, and the debug toolbar stays that long after a pick.                                                                                                                                                                                                                                                                                                                               | Yes                            |
| `window.activeBrowserTab`, `onDidChangeActiveBrowserTab`            | The manifest's `editor/title` menu with `when: activeEditor == workbench.editor.browser`, which puts the pick button on a browser tab only. The tab to attach to is found by `urlFilter`.                                                                                                                                                                                                                                                                                                                                                                                                | The editor id is VS Code's own, not API. The button's command is handed `vscode-browser:/<tab id>` and the editor group, never the page's URL. js-debug attaches without asking only when `urlFilter` matches exactly one tab; with none or several it shows its own "Select a browser tab to debug" quick pick.                                                                                                                                                                                                                                       | Yes                            |
| `BrowserTab.url`                                                    | The URL Aggregor opened, or `Runtime.evaluate("location.href")` over CDP during a pick.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Between picks, where the user has navigated to is unknown.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | During a pick                  |
| `BrowserTab.title`                                                  | `window.tabGroups`: a browser tab's `label` is the page's title.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | A browser tab's `input` is `undefined`, so nothing says the tab is a browser but the manifest's context key.                                                                                                                                                                                                                                                                                                                                                                                                                                           | No                             |
| `BrowserTab.icon`                                                   | Nothing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | The page's favicon is out of reach.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | No                             |
| `window.browserTabs`, `onDidOpenBrowserTab`, `onDidCloseBrowserTab` | Nothing. `tabGroups.onDidChangeTabs` does fire for a browser tab, with its label and an `undefined` input.                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Browser tabs cannot be listed or told from any other tab without an input.                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | No                             |
| `window.onDidChangeBrowserTabState`                                 | Nothing between picks; `Page.frameNavigated` over CDP during one.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | A navigation outside a pick goes unseen.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | No                             |
| `BrowserTab.close()`                                                | Nothing: the user closes the tab.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `tabGroups.close` would need the tab told apart first.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | No                             |

The picker's own CDP calls, written by hand with or without the proposal: `DOM.enable`, `CSS.enable` and
`Overlay.enable`; `Overlay.setInspectMode` with `searchForNode`, which draws Chrome's highlight and its tooltip, and
with `none` to end it; the `Overlay.inspectNodeRequested` event, which carries the clicked node; `DOM.describeNode` and
`DOM.getOuterHTML` for the element; `DOM.getDocument`, `DOM.pushNodesByBackendIdsToFrontend` and
`CSS.getComputedStyleForNode` for its styles; `Runtime.evaluate` for the page's URL; and `Page.captureScreenshot` with a
clip for its picture. `Overlay.inspectModeCanceled`, which Escape sends, is in the protocol but was not tried.

**When the proposal is stable:** the debug session, the js-debug command, the WebSocket client and the `urlFilter`
lookup all become `window.activeBrowserTab.startCDPSession()`, and the debug toolbar no longer shows during a pick; the
open command becomes `window.openBrowserTab`. The manifest's button and the picker's CDP calls stay.

## Checked: no proposal replaces these

Each was checked against every proposal VS Code 1.147 knows. They stay hand-built until VS Code adds an API, proposed or
stable, so they are listed here only so the search is not run again.

- **Switching the project in view** (`decisions/projects/workspace.md`): the hidden anchor folder at folder 0, since
  changing folder 0 restarts every extension; `Aggregor.code-workspace` written by hand and opened with
  `vscode.openFolder`, which reloads the window once (with `sessionToReopen.json` to bring the session back), since no
  API saves an untitled workspace; the folder swap written into the workspace file, since `updateWorkspaceFolders`
  wedges the extension host, with a take-out-and-put-back and then `workbench.action.reloadWindow` as fallbacks; the
  two-way settings sync between the workspace file and the project's `.vscode/settings.json`, written with jsonc-parser
  because the settings API refuses other extensions' keys; a failed save retried 8 times; and
  `mise.selectWorkspaceFolder` after each switch, since mise follows folder 0. `agentSessionsWorkspace` gives only a
  read-only `workspace.isAgentSessionsWorkspace` flag, and no proposal touches workspace folders, saving a workspace or
  folder 0's restart.
- **Folder shells in tmux** (`decisions/projects/workspace.md`): `Terminal.show` opens a hidden panel and nothing says
  whether the panel is open; a restored terminal is found by its name because VS Code restores it without the env it was
  launched with; the shell's VS Code variables come from tmux's `show-environment`. `terminalShellEnv` reads a shell's
  env only through shell integration, which is off under tmux.
- **Session tabs** (`decisions/sessions/terminals.md`): `workbench.action.pinEditor` after waiting up to 5 seconds for
  the tab to come to the front, since only the tab in front can be pinned; a tab matched to its terminal through the
  active terminal, since `TabInputTerminal` names none; the shared tab keeps Aggregor's icon, since a terminal's icon
  can't change; a restored tab loses its icon (microsoft/vscode#329750); agents start from a terminal, since the
  extension host can't read other extensions' terminal env (`GIT_ASKPASS`, `VSCODE_GIT_IPC_HANDLE`).
- **Status from the agent** (`decisions/status/pty.md`): `aggregor-pty` reads OSC 7501 and titles between the agent and
  tmux. `terminalDataWriteEvent` (`window.onDidWriteTerminalData`) sees a terminal's raw output, but its file says it
  won't be made stable, it sees only this window's terminals with tmux in between, it can't answer `OSC 7501 ; ?` ahead
  of tmux, and nothing would record status while VS Code is closed. The session title's own change is read from the
  database, since `Terminal.name` has no change event (`decisions/sessions/titles.md`).
- **Sending to an agent** (`decisions/review.md`): comments are pasted with tmux's `paste-buffer -p`, since
  `Terminal.sendText` needs the session's tab open and reaches only the session the shared tab shows.
- **Review comments** (`decisions/review.md`): `configurationDefaults` for `comments.openView` and the two
  `editorCommentsWidget` range colours; a thread's range stretched past its last line so the highlight covers it; thread
  ranges moved by hand on each edit and saved after a delay, since VS Code leaves `CommentThread.range` on the old
  lines; `workbench.action.focusActiveEditorGroup` after the draft thread is disposed. `commentReveal`'s
  `reveal(…, {focus})` focuses only inside a thread, and no comment proposal reports a range change.
- **Alerts** (`decisions/alerts.md`): a desktop notification raised by the Sessions webview's `Notification`, on a
  permission VS Code gives its webviews without documenting it; a clicked notification's window brought forward by
  opening the session's `vscode://` link, since no API raises a window; and a VS Code notification that can't be closed
  once shown. `nativeWindowHandle` returns the active window's handle and raises nothing; `notificationTelemetry`'s id
  is for telemetry only.
- **The Sessions view** (`decisions/sessionsView/`): menus and questions drawn in the webview, since VS Code drops
  codicons from menu items and its quick pick sits at the window's top; Open Settings runs
  `workbench.action.openSettings` with `@ext:<id>`; the activity bar's count shows only once the view has been seen.
- **Data from outside the window** (`decisions/storage/database.md`, `decisions/backgroundJobs.md`):
  `PRAGMA data_version` polled every 250 ms, since `aggregor-pty` and other windows write the database; `ps`, `/proc`
  and cgroups read every 2 seconds for the process dropdown, since a terminal gives only its `processId`; storage
  outside `globalStorageUri`, since each profile has its own. `ipc` and `dataChannels` don't connect windows, and
  `profileContentHandlers` only exports and imports profiles.
- **The trace log** (`decisions/tracing.md`): the `aggregorApp.traceLogging` setting, since an extension can't set its
  output channel's level, and 35 MB of log at most, since an extension can't set its rotation.
