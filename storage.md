# Storage

What the extension stores, where, and why. Add an entry whenever something new is stored, and keep every entry to what
is stored now.

Everything but the user settings it writes and the Sessions view's webview state lives in the Aggregor folder,
`~/.aggregor` (or `$AGGREGOR_HOME`), which only its owner can read. Every window and every VS Code profile shares it,
and it survives reloads, restarts and extension updates. The build F5 runs keeps its own, `~/.aggregorDev`, and
`$AGGREGOR_DATABASE_FILE` puts the database elsewhere, with `aggregor-pty.log` beside it.

## `data/aggregor.db`

A SQLite file, in WAL mode with foreign keys on, so `aggregor.db-wal` and `aggregor.db-shm` sit beside it. Every window
opens it through `@effect/sql-sqlite-node`, with Drizzle's query builder. `infrastructure/database/models/` defines each
table as a Drizzle table, one file per table, and `base.model.ts` the shared columns.

- **Every table** starts with `id` (a UUID v7, which also gives the row's creation time), `sortId` (its place in the
  table's order: a new row, or one upserted again, gets the table's highest plus one, a moved row and the rows after its
  new place get the next ones, and reads follow it), `updatedAt` (set on every write) and `deletedAt` (set by a soft
  delete; reads skip the row). Timestamps are ISO 8601 text in UTC, such as `2026-11-07T22:13:46.836Z`.
- **Migrations:** `apps/extension/assets/migrations/`, written by `pnpm db:generate`, one per schema change. A window
  applies the ones the database lacks when it starts, and Drizzle records each applied one in `__drizzle_migrations`.
- **Backup:** `data/aggregor.before-<migration>.db`, beside the database: a copy taken just before an update's
  migrations first ran, named after the first of them, with `aggregor.before-<migration>.db-wal` beside it when it was
  copied as files. Only the latest is kept. To go back to it: quit VS Code, delete `aggregor.db-wal` and
  `aggregor.db-shm`, then copy the backup over `aggregor.db`, and its `-wal`, if it has one, to `aggregor.db-wal`. The
  build that starts next runs the migrations again.
- **Read:** on demand: no window keeps a copy. A window hears of each write within 250 ms of another connection's
  (`aggregor-pty`'s or another window's), which it sees by polling `PRAGMA data_version`, and at once after its own; it
  then reads the rows whose `updatedAt` is at or after the last one it read.
- **Cleaned up:** never; soft-deleted rows stay. Each row is a few hundred bytes.

### `projects`

- **Holds:** `path`, unique: a folder sessions run in, `isAdded`: listed in the Sessions view, and `settings`: the
  project's settings as one JSON object (`worktreeFolder`, `filesToCopy`, `setupScript`, `newSessionWorkingTree`,
  `cleanUpBaseBranch`), `{}` until saved, each missing key read as its default. One list serves every window.
- **Written by:** `ProjectService` through the base service. Add Project upserts the row with `isAdded` set, which puts
  it at the end of the list, removed before or not; Remove Project clears `isAdded`. A window's own folder that makes
  way for the shown project is added the same way; a project already added keeps its place, so switching projects never
  moves one. A session in a window's own folder gives that folder a row without `isAdded`, so it stays one of the
  window's own. Move Up, Move Down and a drop on another added project rewrite `sortId`. Project Settings… writes
  `settings` whole, giving a listed project its row first.
- **Read by:** `ProjectService`: the added projects in `sortId` order, for the Sessions view and the project pickers.

### `sessions`

- **Holds:** `projectId`, `agentId` (its `aggregorApp.agents` key), `name` (the agent's latest title, or ours until it
  gives one), `customName` (the user's, from the row menu's Rename, or NULL), `viewedAt` (when the session last came
  into or left the user's view), `lifecycle` (`ongoing`, listed in the Sessions list, or `archived`, listed in the
  Archive list), `worktreePath` (the git worktree its agent works in, or NULL for its project's root), `baseBranchName`
  (the point Aggregor made that worktree from, which its diff counts from: the branch, or detached commit, its project
  had checked out, or the base branch chosen in New Session, `origin/<branch>` when it started from origin's copy; NULL
  in the project's root, in a worktree it didn't make, and for sessions made before the column), `runState` (`running`
  while Aggregor last saw its agent run, `interrupted` once a window started with every agent gone, as after a restart,
  else NULL), `importedAgentSessionId` (the agent's own id for a conversation imported from its history, which its
  arguments resume in place of the `id`; NULL for a session Aggregor started) and `pullRequestNumber` (the pull request
  the user linked, shown in place of the worktree branch's own; NULL when none is linked). Otherwise the `id` is also
  the agent's session id.
- **Written by:** `SessionService` through the base service: a row per New Session (and `SessionImportService`'s, a row
  per imported conversation), `name` when the agent's title in the row changes, `customName` on Rename,
  `PullRequestService`'s `pullRequestNumber` on Link Pull Request and Unlink Pull Request, `worktreePath` and
  `baseBranchName` on Change Working Tree and Unlink Worktree, `viewedAt` as the session comes into and leaves view,
  `sortId` on Move Up, Move Down and a drop on another of its project's sessions in the same list, `lifecycle` and
  `sortId` on Archive and Unarchive, which place the session last in its new list, `runState` as tmux's list of agents
  changes and as a window starts, and a soft delete on Remove Session. Removing a project keeps its sessions, so adding
  the project again lists them again.
- **Read by:** `SessionService`, with the project's path: the Sessions view reads each row of both lists as it draws it.
- **Status columns:** `status` (`unknown` until a report, `exited` once the agent is gone), `statusKind`,
  `statusMessage`, `statusProgress`, `statusChangedAt` (when the state last changed), `hasWorked` (it has reported
  `working`), `reportedTitle` (the title in its latest OSC 7501 report), `tasks` (a JSON array of the OSC 7501 records
  with an id, such as Claude Code's sub-agents and background shells, each with its id, state, kind, progress, message
  and title; `[]` at start and exit), `terminalTitle` (its latest window title) and `agentSessionId` (the latest window
  title that was a bare UUID: Codex's own id for its conversation). Written only by `aggregor-pty` (`apps/pty`), which
  runs the agent and reads them from its output. The Sessions view shows the status, kind, message and progress, and
  shows `done` as finished only while the turn ended after `viewedAt` and the session is out of view, and as working
  while a task works and the agent is not waiting on the user; the titles become `name`. `SessionService` reads
  `hasWorked` and `agentSessionId` when it opens a tab, so an agent started again resumes its conversation rather than
  starting a new one.

### `reviewComments`

- **Holds:** a comment the user wrote on code lines and hasn't sent to an agent yet: `filePath` (the file's absolute
  path), `startLine` and `endLine` (the lines it is about, counted from 1) and `body` (its text). A comment made on
  another version of the file, such as a diff's left side, also has `fileVersionDocumentUri` (the URI of the document it
  was made on, where its thread is drawn), `fileVersionName` (what a send calls the version: `HEAD`, `the index` or a
  commit) and `fileVersionLinesText` (the commented lines as that version has them); the three are empty for a comment
  on the file itself. One list serves every window.
- **Written by:** `ReviewCommentService` through the base service: a row per Add Comment, `body` on Save, `startLine`
  and `endLine` half a second after an edit of the file moved the comment's thread, and a soft delete on Delete, for
  each comment a send pasted into an agent, and for each one Discard Comments threw away.
- **Read by:** `ReviewCommentService`: every window draws each row as a comment thread on its file, and a send reads the
  rows under the target session's folder. `SessionService` counts the rows under each session's folder for its row.

## `data/aggregor-pty.log`

- **Holds:** one line per error `aggregor-pty` hits with the database, such as a locked file or a missing session row,
  with the time and session id; at most 10 lines a run.
- **Written by:** `aggregor-pty`, beside the database, since the agent's terminal is no place for its errors.
- **Cleaned up:** never; it only grows when something is wrong.

## `tmux.sock`

- **Holds:** the socket of Aggregor's own tmux server (`tmux -S`), which runs one tmux session per running agent, named
  by the session's id, and one per folder shell, named `shell-‹folder›-‹hash›`. tmux creates it, readable only by its
  owner.
- **Written by:** tmux, when a session tab starts the first agent or the Aggregor terminal the first shell; the server
  stops with its last session.
- **Read by:** each session tab's and the Aggregor terminal's `tmux new-session -A`, which starts or attaches to its
  tmux session, and `TmuxInfraService`, to list, switch, paste into and end them.
- **Why:** an agent, and a folder's shell, outlives its terminal, a reload and VS Code, and the server stays apart from
  the user's own tmux. In the Aggregor folder, a test's `AGGREGOR_HOME` gets a server of its own.
- **Cleaned up:** by tmux; a stale socket left by a reboot is replaced when the next server starts.

## `api.sock`

- **Holds:** the Unix socket the agent API's HTTP server listens on, mode 0600, so only its owner can connect.
- **Written by:** `AgentApiServerInfraService`, when a window starts and no other window's server answers on it; a stale
  socket that refuses connections is removed first.
- **Read by:** agent CLIs, through the agent skill's `curl --unix-socket`, and each window that starts, which connects
  once to learn whether another window serves it.
- **Why:** agents run Aggregor's commands through it; a file only its owner can open needs no port, token or Host check.
- **Cleaned up:** Node removes it when the serving window's runtime closes; one a crash leaves behind is removed by the
  next window that starts.

## `whats-new-seen-version`

- **Holds:** the Aggregor version whose What's New the user last saw, as one line of text, such as `0.0.26`.
- **Written by:** `WhatsNewInfraService.saveSeenVersion`, with the installed version, when the What's New dialog closes
  in any way, and on a first install, when the Sessions view first draws and no file exists yet.
- **Read by:** `WhatsNewService.listUnseenWhatsNewReleases`, on the Sessions view's first draw in each window, to pick
  the release notes after it up to the installed version.
- **Why:** a file in the Aggregor folder is shared by every window and VS Code profile, so the dialog shows once per
  version; one value needs no table or migration.
- **Cleaned up:** never; deleting it counts as a first install, which shows nothing and writes it again.

## `worktrees/`

- **Holds:** a folder per project, `<project folder name>-<the project id's last 6 characters>`, and in it a git
  worktree per session started in a new worktree, named after the session (`jstester-3`), on the branch
  `aggregor/<that name>`. A project whose settings name a worktree folder keeps its worktrees there instead.
- **Written by:** `WorktreeInfraService`, with `git worktree add` from the project's current commit, then the project's
  files to copy (its `.worktreeinclude`, or its settings' patterns) and its setup script, which runs in the session's
  tab before the agent.
- **Read by:** the session's tab and agent, which work in it, and the window, which shows it while the session is in
  front.
- **Renamed:** the branch, never the folder: to `aggregor/<title>` when the agent gives the session its first title,
  while the branch keeps its first name and was never pushed, and by Rename Branch in the session's menu.
- **Cleaned up:** Remove deletes a session's worktree, when Aggregor made it and no other session works there, and keeps
  its branch; git refuses a worktree with changes, and nothing is removed. Archive keeps the worktree. The project row's
  cleanup dialog deletes the worktrees and `aggregor/*` branches the user ticks, among those left over: worktrees
  Aggregor made that no ongoing session works in and no archived session's agent still runs in, and branches with no
  worktree or a leftover one. The archived sessions of a deleted worktree are forgotten with it. A project's folder is
  deleted with its last worktree.

## `anchor/`

- **Holds:**
  - `Aggregor/`, the anchor folder: empty but for `.vscode/settings.json`, with `files.exclude` set to `{"**": true}`
    and `terminal.integrated.cwd` set to the shown project.
  - `Aggregor.code-workspace`, Aggregor's workspace: the anchor folder, then the shown project, and as its `settings`
    the shown project's `.vscode/settings.json`, synced both ways, with relative paths and folder variables naming the
    project, plus `terminal.integrated.defaultProfile.linux` and `.osx` set to Aggregor's terminal profile.
  - `copiedProjectSettings.json`: the settings last copied into the workspace file and the project they came from, which
    each sync compares both sides with.
  - `sessionToReopen.json`: the session the window was switching to when it reloaded to open the workspace, with when.
- **Written by:** `WorkspaceInfraService`: the anchor folder's settings on every project switch, the workspace file and
  the session to reopen on the first switch, the workspace file's `folders` with the next project's `settings` in one
  write on later switches, its `folders` when a project is removed, and its `settings` and the last copy on each
  settings sync, all through VS Code's own copy of the workspace file, whose unsaved changes it saves when no other
  writer does; VS Code, any setting it or an extension writes at the workspace level.
- **Read by:** VS Code, the workspace file as the window's workspace and the anchor folder as its folder 0, which its
  own settings hide from Explorer; `WorkspaceInfraService`, the session to reopen when the window starts, and the
  workspace file's `settings` and the last copy on each settings sync.
- **Also written:** the shown project's own `.vscode/settings.json`, by `WorkspaceInfraService`, with each setting VS
  Code or an extension changed in the workspace file, as VS Code writes it there with the project open alone.
- **Why:** with the anchor folder at folder 0, the shown project swaps at folder 1; changing folder 0 restarts every
  extension. Its terminal cwd makes New Terminal count it and the project as one folder, so it opens in the project
  without asking. The workspace file names the window Aggregor and is never offered to be saved. It sits a level below
  the Aggregor folder, so the window never watches the database. Aggregor is meant for one window; a second window, in
  any profile, would share the anchor folder and its settings.
- **Cleaned up:** the session to reopen when the reloaded window reads it, or when one older than a minute is found; the
  rest never: an empty folder, a settings file of a few hundred bytes, a workspace file and the last copy. A
  `saveOffered` marker left from before 2026-11-10 is no longer read.

## User settings

- **Holds:** `aggregorApp.defaultAgent`, the agent New Session offers first; any `aggregorApp.*` setting an agent
  changes; the VS Code settings of Aggregor's look (`VSCODE_LOOK`) that differed when the user applied it.
- **Written by:** `SettingsConfig.saveDefaultAgentId`, when the user clicks an agent's **Set as Default** in the picker,
  and `SettingsConfig.saveUserSetting`, when the agent API runs `aggregorApp.updateSetting` or anything runs
  `aggregorApp.applyVsCodeLook` (the Sessions view's Apply, or an agent), into the user's `settings.json` through VS
  Code.
- **Read by:** `SessionService`, through `ISettingsConfig.readSessionSettings`, each time New Session runs; VS Code and
  each feature for the rest, and `GET /settings`.
- **Cleaned up:** by the user, like any setting.

## The Sessions view's webview state

- **Holds:** the lists the user folded away in the Sessions view (the Archive, until the user opens it), the projects
  folded away in each list, keyed by the list and the project's path, the id of the last session in front, whose row
  stays marked, whether the user hid New Session's worktree trust hint (Don't show again), and whether the view has
  offered the agent skill and Aggregor's VS Code look.
- **Written by:** `apps/webview`'s `sessions.store.ts`, through `sessions.service.ts` and the webview API's `setState`,
  each time a list or a project folds or unfolds, another session comes to the front, the hint is hidden, or the view
  offers the agent skill or the look.
- **Read by:** the webview's `sessions.store.ts`, with `getState`, when its page loads, which it does again each time VS
  Code shows the view after hiding it.
- **Why:** VS Code keeps a webview's state for it, so the view looks as it was left when its page reloads, without a
  table or a message to the extension; the extension says which session is in front only while the window has focus.
- **Cleaned up:** by VS Code, with the view's state.
