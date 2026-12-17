# Components

What Aggregor is built from, runs on, and is checked and released with: what each component is, which part of it we use,
why, and what else was weighed. [decisions/](decisions/README.md) holds the full reasoning; an entry named here is a
heading there. No version is written here, or in any other Markdown file, since a copy goes stale: look it up where it
is pinned. Each `package.json` lists its packages as `catalog:`, whose versions are in `pnpm-workspace.yaml`; crates are
in `apps/pty/Cargo.toml`, the Rust toolchain in `apps/pty/rust-toolchain.toml`, and CI's tools in `.github/workflows/`.
The minimum tmux is a requirement, so it stays. Update this file in the same commit as a change that adds, removes or
changes how a component is used.

## On the user's machine

### VS Code

- **What it is:** the editor the extension runs in, through its extension API.
- **What we use:** `engines.vscode`, set to the `@types/vscode` version, `extensionKind: ["workspace"]` (in a WSL or
  remote window the extension, tmux and the agents run there), the Aggregor activity-bar container with the Sessions
  webview view, menus and `aggregorApp.*` settings. APIs: `registerWebviewViewProvider` with `retainContextWhenHidden`,
  `createTerminal` (`shellPath`, `isTransient`, an editor-tab `location`, `env`, `iconPath`), `createQuickPick`,
  `showInputBox`, `withProgress`, `registerUriHandler` with `env.asExternalUri` and `env.openExternal`,
  `comments.createCommentController` with a commenting range provider, the manifest's `comments/*` menus and its
  `configurationDefaults` for `comments.openView` and two comment colours, for review comments, a log
  `createOutputChannel` for the trace, `workspace.updateWorkspaceFolders` (only for a window without a saved workspace
  file), `openTextDocument`, `showTextDocument` with a `selection`, `applyEdit` and `TextDocument.save`, and the
  `vscode.openFolder`, `workbench.action.reloadWindow`, `workbench.action.pinEditor`, `workbench.trust.manage`,
  `workbench.action.focusActiveEditorGroup` and `workbench.action.focusCommentOnCurrentLine` (which expands the review
  comment under the cursor) commands. `packages/vscode` holds `VsCodeApi`, the one runtime `vscode` import.
- **Why:** terminals, trees, Source Control and diffs already exist in VS Code, through stable APIs only.
- **Alternatives:** "Agents run in their own terminal UIs": an ACP client with a webview chat UI; VS Code's chat
  sessions API, a proposed API. "Every session's agent runs in tmux": tabs drawn as `Pseudoterminal`s over one tmux
  control-mode client. harness-foundation 3, Decided 1: codicon row badges, a proposed API. "Questions are asked in VS
  Code's quick pick": modal warnings, notifications with buttons, changing `window.dialogStyle`.

### tmux

- **What it is:** a terminal multiplexer whose sessions keep running with no client attached.
- **What we use:** tmux 3.2 or newer from `PATH`; without it a notice at start, and a failed start, offer Install, which
  runs the system package manager in a terminal (see "Missing tmux installs with one command"). The calls live in
  `infrastructure/services/tmux/` (`tmuxServer.utils.ts` runs them, `sessionAgent.utils.ts` and `folderShell.utils.ts`
  say what each is for), with names in `packages/constants/src/tmux.constant.ts`:
  - `tmux -V` before each start.
  - A session's tab runs tmux itself, with no shell:
    `tmux -S ‹socket› -f ‹extension›/assets/tmux.conf -u new-session -A -s ‹sessionId› [-e NAME=value]… -c ‹project› -- aggregor-pty …`.
    `-A` attaches when the tmux session runs and starts it otherwise; `-e` passes the agent's `env` setting.
  - `list-sessions -F '#{session_name}'` reads which agents run; `kill-session -t =‹sessionId›` stops one;
    `source-file ‹conf›` reloads the config into a server that already runs, since `-f` is read only at server start.
  - `list-panes -s -t =‹name› -F '#{pane_pid} #{pid}'` reads what each pane of an agent's or a folder shell's session
    runs, and the server's own process id, for the processes an open dropdown shows (see "ps, /proc and cgroups").
  - `list-clients -F '#{client_pid} #{client_name} #{session_name}'` reads which session each tab shows, a tab being the
    tmux client with its process id; `switch-client -E -c ‹client› -t =‹sessionId›` attaches the shared tab to another
    running session, and `-E` leaves that session's environment as it is.
  - `send-keys -X -t =‹sessionId›: cancel`, `load-buffer -b aggregor-review -` with the text on stdin, and
    `paste-buffer -p -d -b aggregor-review -t =‹sessionId›:` put the review comments into an agent's prompt as one
    bracketed paste, without sending it. `cancel` leaves copy mode first, where tmux leaves the brackets out and each
    newline would arrive as Enter; stdin keeps a `;` at the text's end from ending the tmux command.
  - The window's Aggregor terminal runs tmux the same way for a folder's shell, as one command list:
    `new-session -A -s shell-‹folder›-‹hash› -c ‹folder› -- sh -c 'unset TMUX TMUX_PANE; exec "$@" "$SHELL" -l' sh [systemd-run … --]`,
    then `set-option -t =‹name›:` for `status on`, `history-limit 100000` and `@aggregor_folder_label`. The same
    `list-clients` line, with `#{session_path}`, reads which folder's shell that terminal shows, and the same
    `switch-client` attaches it to another's; one not running yet is started first with `new-session -d` and an `-e` for
    each line of the shown shell's `show-environment`. `kill-session` ends a shell.
  - `assets/tmux.conf` replaces `~/.tmux.conf`: no prefix, no status bar but a shell's own line, which shows its
    session's `@aggregor_folder_label`, mouse on with only a plain terminal's bindings (`unbind-key -a -T root`, then
    the wheel, drag, double, triple and middle clicks, and clicks passed to apps that ask), 50,000 lines of history,
    `escape-time 0`, `focus-events`, `extended-keys`, `window-size latest`, 24-bit colour, OSC 52, and
    `update-environment` for VS Code's terminal variables and `AGGREGOR_SESSION_ID`.
- **`tmux.sock`:** the Unix socket Aggregor's own tmux server listens on. `getTmuxSocketPath`
  (`apps/extension/src/infrastructure/utils/tmuxSocket.utils.ts`) puts it in the Aggregor folder: `~/.aggregor`,
  `~/.aggregorDev` for the F5 build (`.vscode/launch.json` sets `AGGREGOR_HOME`), or `$AGGREGOR_HOME`. Every call passes
  `-S ‹socket›`, so it reaches only that server. tmux creates the socket, readable only by its owner, when the first
  terminal starts, and the server exits with its last session. A server of its own keeps Aggregor's sessions and
  `tmux.conf` apart from the user's tmux and `~/.tmux.conf`, and gives each Aggregor folder its own server, so the
  installed build, the F5 build and a test never share one (harness-foundation 5, Decided 4; `storage.md`).
- **Why:** an agent outlives its tab, a reload and VS Code, and so do a folder's shell and what runs in it. The tab is
  attached from the agent's first byte, so tmux answers its colour queries, and the agent gets the tab's terminal
  environment. tmux can attach a terminal's client to another session without VS Code seeing a change, which is how one
  tab shows any session and one panel terminal any folder's shell.
- **Alternatives:** "Every session's agent runs in tmux": a hidden VS Code terminal running `tmux new-session -d` with
  the tab only attaching; tmux as the extension's child process; one control-mode (`-CC`) client for every tab.
  harness-foundation 5, Decided 3: a pkexec install prompt and a bundled tmux (`ROADMAP.md`'s M6 plans a bundled tmux).
  Decided 4: a named server, `-L aggregor`. The harness-foundation plan names psmux for native Windows later.
  - Other options for the multiplexer itself, not weighed in `decisions/`: GNU screen, Zellij, dtach or abduco.

### systemd-run

- **What it is:** systemd's command that runs a process under the user's service manager, here as a transient scope.
- **What we use:** `systemd-run --user --scope --quiet --collect` (`SYSTEMD_SCOPE` in
  `packages/constants/src/tmux.constant.ts`, called from `tmuxServer.utils.ts`), probed once with `-- true` when the
  extension starts:
  - A session's tab and the Aggregor terminal run `systemd-run … -- tmux …`, so the tmux server the first of them starts
    lives in a cgroup of its own, not VS Code's.
  - Inside tmux, each agent runs as `systemd-run … [-p MemoryMax=‹aggregorApp.sessionMemoryLimit›] -- aggregor-pty …`,
    one cgroup per agent with everything it starts, and each folder's shell as `systemd-run … -- "$SHELL" -l`, one
    cgroup per shell.
  - Without a systemd user manager (macOS, WSL without systemd, a container) the probe fails and all run as before.
- **Why:** systemd-oomd and the kernel kill a whole cgroup, and the tmux server stayed in the cgroup of whichever
  process started it, VS Code's, so one agent's memory took VS Code and every agent down.
- **Alternatives:** "Each agent runs in a systemd scope of its own" in `decisions/sessions/terminals.md`.

### ps, /proc and cgroups

- **What it is:** the operating system's own record of its processes: the `ps` command, and on Linux `/proc` and cgroup
  v2.
- **What we use:** `infrastructure/services/process/`, with names in `packages/constants/src/process.constant.ts`
  (`PROCESS_LISTING`, `LINUX_PROCESS_FILES`), while a session's dropdown is open: `ps -A -o pid=,ppid=,command=` for
  every process, its parent and command line; on Linux `/proc/‹pid›/cgroup` for each pane and the tmux server, and a
  pane in a scope of its own brings in its cgroup's `cgroup.procs`.
- **Why:** no dependency, and the cgroup shows what an agent started even after it left the tree.
- **Alternatives:** "A session's terminal processes show in its dropdown" in `decisions/sessionsView/webview.md`.

### aggregor-pty

- **What it is:** Aggregor's own Rust binary (`apps/pty`), shipped as `bin/aggregor-pty` in the Linux and macOS VSIXs.
- **What we use:** `aggregor-pty --database ‹db› --session ‹sessionId› -- ‹command› ‹args›…` inside each tmux session.
  It runs the agent in a pty of its terminal's size and copies bytes both ways (`main.rs`, `terminal.rs`), finds OSC
  7501 and OSC 0/2 in the output (`scanner.rs`) and answers `OSC 7501 ; ?`, checks reports against the spec
  (`report.rs`), and writes the status, title and `agentSessionId` columns onto the session's row from a writer thread
  (`store.rs`), `exited` when the agent exits. On Linux it first raises its own `oom_score_adj` to 500, which the agent
  inherits. Errors go to `data/aggregor-pty.log`. `build:pty` builds it into `apps/extension/bin/`.
- **Why:** status comes from the agent's own OSC 7501 reports and titles, which only a process between the agent and its
  terminal can read; VS Code's terminal API can't.
- **Alternatives:** "`aggregor-pty` runs each agent and records its status": one `agentTitle` column picked by the
  binary, writing the database from the output thread, printing errors to the agent's screen. harness-foundation's plan,
  Agreed 7: Claude Code hooks, transcript lookups and title guessing as the source of status.

### portable-pty

- **What it is:** a Rust crate from WezTerm that opens pseudo-terminals on Unix and Windows.
- **What we use:** `native_pty_system().openpty(PtySize)`, `slave.spawn_command(CommandBuilder)`, `MasterPty::resize`
  and `ChildKiller` (`apps/pty/src/main.rs`).
- **Why:** it also covers native Windows, planned later. Its last release is from February 2025, so Renovate's
  abandoned-package warning is off for it.
- **Alternatives:** "`aggregor-pty` runs each agent and records its status": a pty layer of our own on rustix, with
  fewer and newer crates but Unix only.

### rusqlite

- **What it is:** a Rust SQLite binding.
- **What we use:** its `bundled` feature, which compiles SQLite into the binary: `Connection::open_with_flags`,
  `busy_timeout`, and one `UPDATE` by `id` per change that skips soft-deleted rows (`apps/pty/src/store.rs`).
- **Why:** the binary writes the session rows of the database the extension reads.
- **Alternatives:** Not weighed in `decisions/`.
  - Other options: sqlx, the `sqlite` crate, or the `sqlite3` CLI.

### rustix

- **What it is:** a Rust crate of safe bindings to POSIX system calls.
- **What we use:** its `termios` feature: `tcgetattr` and `tcsetattr` for raw mode and its restore, `tcgetwinsize` for
  the window size (`apps/pty/src/terminal.rs`).
- **Why:** `aggregor-pty`'s terminal goes into raw mode, and the agent's pty takes its size.
- **Alternatives:** Not weighed in `decisions/` as the termios layer.
  - Other options: nix, libc, or the termios crate.

### signal-hook

- **What it is:** a Rust crate for Unix signals.
- **What we use:** `iterator::Signals` for `SIGWINCH` (resize the pty) and `SIGHUP`, `SIGTERM` and `SIGINT` (passed on
  to the agent), in `apps/pty/src/main.rs`.
- **Why:** resizes and hangups reach the agent.
- **Alternatives:** Not weighed in `decisions/`.
  - Other options: nix's `sigaction`, ctrlc, or tokio's signal module.

### base64

- **What it is:** a Rust base64 crate.
- **What we use:** a `GeneralPurpose` engine that decodes base64 values in OSC 7501 reports (`apps/pty/src/report.rs`).
- **Why:** OSC 7501 reports carry some values in base64.
- **Alternatives:** Not weighed in `decisions/`.
  - Other options: data-encoding, or a hand-written decoder.

### SQLite

- **What it is:** the embedded database engine behind `~/.aggregor/data/aggregor.db`.
- **What we use:** one file every window and every `aggregor-pty` opens: Node's built-in `node:sqlite` in the extension
  (the Node in VS Code's Electron), rusqlite's bundled SQLite in `aggregor-pty`. WAL mode, a 5-second busy timeout,
  foreign keys, migrations in one write transaction, `VACUUM INTO` for the backup before migrating
  (`infrastructure/utils/database.utils.ts`), and `PRAGMA data_version` read every 250 ms to see other connections'
  writes (`infrastructure/repositories/base/`). `storage.md` describes the file.
- **Why:** a file any process can write, real relations, and no native module to ship.
- **Alternatives:** "Projects and sessions live in SQLite": VS Code's `globalState`; a native SQLite module, which needs
  a build per Electron version. "Windows see outside writes by polling `data_version`": re-reading on focus, watching
  the WAL file, a socket from the binary, a change counter column kept by triggers.

### Agent CLIs

- **What it is:** the coding agents whose own terminal UIs run in session tabs.
- **What we use:** the built-ins in `aggregorApp.agents`' default (`apps/extension/package.json`): `claude` (Claude
  Code), `codex`, `agy` (Antigravity), `opencode` and `copilot` (GitHub Copilot), each with its start and resume
  arguments; any other CLI is one settings entry. Each reports status through OSC 7501, except Copilot, which sends none
  and shows as idle. New Session lists those whose command is on `PATH` (`os/shellCommand.infraService.ts`). Import
  Sessions reads four agents' own stores, read-only, for the conversations a project's folder had
  (`infrastructure/services/agentHistory/`): Claude Code's `~/.claude/projects/<folder>/*.jsonl` (the first and last 64
  KB of each), Codex's `threads` table in `~/.codex/state_5.sqlite`, OpenCode's `session_v2` in
  `~/.local/share/opencode/opencode.db`, and Copilot's `~/.copilot/session-state/*/workspace.yaml`, each moved by the
  variable the agent itself reads (`CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `XDG_DATA_HOME` or `OPENCODE_DB`, `COPILOT_HOME`).
- **Why:** each agent keeps its own UI, and VS Code supplies the rest.
- **Alternatives:** "Agents run in their own terminal UIs": an ACP client with a webview chat UI, VS Code's chat
  sessions API. The harness-foundation plan: Antigravity in place of Gemini CLI, which is deprecated; crush, goose, pi
  and grok as later built-ins. "Codex resumes its own conversation by id": `codex resume --last`, reading Codex's
  session files, a `SessionStart` hook.

### Claude Code CLI for commit messages

- **What it is:** Claude Code's non-interactive mode, the default command behind the Source Control commit message
  button.
- **What we use:** `aggregorApp.commitCommand`, by default
  `claude -p "…" --system-prompt "…" --tools "" --strict-mcp-config --setting-sources "" --no-session-persistence --model claude-haiku-5-5 --effort low`,
  run through a shell in the repository root with the staged diff on stdin; stdout is the message
  (`infrastructure/services/commitCli/commitCli.infraService.ts`). The prompt has no inner double quotes, so it runs the
  same under sh and cmd.exe. The two flags after `--tools` keep the user's settings, plugins, hooks and MCP servers out
  of the run. `.vscode/settings.json` overrides it here with aggregor's scopes.
- **Why:** not recorded; "Commit messages come from a shell command" makes it a setting any command can replace.
- **Alternatives:** Not weighed in `decisions/`.
  - Other options: the Anthropic API called from the extension, or VS Code's Language Model API (`vscode.lm`).

### VS Code's Git extension

- **What it is:** VS Code's built-in Git extension, `vscode.git`, and its API.
- **What we use:** `activate()`, then `getAPI(1)`: `getRepository` and `inputBox.value` to put a written commit message
  in Source Control's input, and `openRepository` and `status()` to show a session's folder there
  (`infrastructure/services/vscode/sourceControl.infraService.ts`). Its types are `packages/typings/src/git.d.ts`,
  fetched by `pnpm --filter=@pkg/typings sync:git-types`. Agents get its credential helper through tmux's
  `update-environment`.
- **Why:** "Review agent edits with git": Source Control and its diffs already exist, and only the Git extension reaches
  its input box.
- **Alternatives:** "The commit button commits and pushes with the git on PATH" in `decisions/commitMessage.md`: the
  extension's `diff(true)`, `commit` and `push`.
  - Other options: simple-git, or isomorphic-git.

### The git command line

- **What it is:** git itself, the `git` the user has on `PATH`.
- **What we use:** for the commit message button `git diff --cached`, `git commit --file -`, and `git push`, or for a
  branch with no upstream (`git rev-parse @{upstream}`) `git remote`, `git symbolic-ref HEAD` and
  `git push --set-upstream` (`infrastructure/services/git/git.infraService.ts`); `git worktree add`, `list --porcelain`,
  `remove` and `prune`, `git rev-parse --verify` for a free branch name, `git ls-files --others --ignored` for the files
  a new worktree gets, `git status --porcelain` for a worktree's changes, and for cleanup `git for-each-ref` (each
  `aggregor/*` branch's upstream and worktree), `git remote prune origin`, `git symbolic-ref refs/remotes/origin/HEAD`
  for the base branch, `git merge-base --is-ancestor` and `git branch -D`, and for a worktree session's row
  `git merge-base`, `git diff --numstat` and `git ls-files --others --exclude-standard`
  (`infrastructure/services/git/worktree.infraService.ts`); `git config --get-regexp '^remote\.(upstream|origin)\.url$'`
  for a folder's GitHub repository and `git config --get-urlmatch http.proxy ‹repository URL›` for the proxy GitHub's
  API goes through (`infrastructure/services/gitHub/gitHub.infraService.ts`).
- **Why:** the Git extension's API reaches only repositories open in Source Control, and opening each project's would
  list them all there; the command line works on any project's folder. A commit and push on it run the user's own hooks,
  config and credentials, as their terminal does.
- **Alternatives:** the Git extension's `createWorktree` and `state.worktrees` (see `decisions/sessions/worktrees.md`).

### GitHub's REST API and VS Code's GitHub sign-in

- **What it is:** GitHub's REST API on `https://api.github.com`, and the GitHub authentication provider built into VS
  Code, the account in its Accounts menu.
- **What we use:** `GET /repos/{owner}/{repo}/pulls` (by `head` for a branch's pull request, and the 100 newest for Link
  Pull Request's dialog) and `GET /repos/{owner}/{repo}/pulls/{pull_number}` for a linked one, at API version
  `2026-03-10`, reading `number`, `title`, `html_url`, `state`, `draft`, `merged_at`, `created_at`, `head.ref` and
  `stack`; `authentication.getSession("github", ["repo"])`, silent before each request and with `createIfNone` for Sign
  In, and `authentication.onDidChangeSessions` to look every pull request up again after a sign-in or sign-out
  (`infrastructure/services/gitHub/gitHub.infraService.ts`, with the JSON read by `gitHub.transformer.ts`). github.com
  only.
- **Why:** "Pull requests come from GitHub's REST API, signed in through VS Code" in
  `decisions/sessions/pullRequests.md`: nothing to install or sign in to beyond VS Code, an API version Aggregor ships
  with, and GitHub's stacks, which only the REST API exposes.
- **Alternatives:** the GitHub CLI, `gh pr view` and `gh pr list` with gh's own sign-in (the earlier decision); a gh
  Aggregor downloads itself.

### skills CLI

- **What it is:** Vercel's agent skills installer (`skills` on npm), run with the user's `npx`; Aggregor never ships it,
  and needs Node.js on `PATH` only for it.
- **What we use:** `npx skills add m-salman-afzal/aggregor --skill aggregor --global --yes` and
  `npx skills update aggregor --global --yes`, in the setup terminal when the user installs or updates the agent skill
  (`application/services/skill.service.ts`); it reads `skills/aggregor/SKILL.md` from the repo's default branch, links
  one copy into each agent's folder it finds, and sends its own anonymous telemetry, from which skills.sh lists skills.
- **Why:** it already knows every agent's skill folders and keeps installed skills up to date, so Aggregor writes no
  agent folder itself.
- **Alternatives:** "The skills CLI installs the agent skill from the repo…" in `decisions/agentApi.md`: Aggregor
  writing the skill and linking Claude Code's folder itself.

### Visual Studio Marketplace

- **What it is:** Microsoft's extension gallery, which VS Code installs Aggregor and its updates from.
- **What we use:** its public `extensionquery` endpoint, posted once at start and then hourly for Aggregor's published
  versions (`infrastructure/services/vscode/appVersion.infraService.ts`), and VS Code's `extension.open` command for
  Aggregor's page when the update button is clicked.
- **Why:** "A pulsing button in the Sessions list's header…" in `decisions/whatsNew.md`: it is the source VS Code
  updates from, so the button never points at a version VS Code can't install yet.
- **Alternatives:** GitHub's latest release.

### GitHub Pull Requests extension

- **What it is:** GitHub's VS Code extension for pull requests (`GitHub.vscode-pull-request-github`), when the user has
  it installed.
- **What we use:** its link
  `vscode://GitHub.vscode-pull-request-github/open-pull-request-webview?uri=‹pull request URL›` (since its 0.122.0),
  opened with `env.openExternal` when `aggregorApp.openPullRequestIn` is `vscode`; without the extension the pull
  request opens in the browser.
- **Why:** its commands take only its own tree items, so the link is the one way another extension opens a given pull
  request in it.
- **Alternatives:** none weighed.

### The system's notifications

- **What it is:** the desktop's own notifications: the notification service of GNOME and other Linux desktops, macOS's
  Notification Center and Windows' toasts.
- **What we use:** the web `Notification` API in the Sessions webview (`raiseSessionAlert` in
  `apps/webview/src/modules/sessions/sessions.service.ts`), when the VS Code window isn't focused: a title and a body,
  `close()` for a session's older notification, and its `click` and `error` events. VS Code grants its webviews the
  `notifications` permission and Electron sends the notification as VS Code's own, so the extension starts no process
  for it.
- **Why:** a session out of view that needs the user reaches them when VS Code isn't focused, the same way on Linux,
  macOS and Windows, and a click comes back to the window that sent it.
- **Alternatives:** "Sessions out of view notify, and the view's badge counts those waiting on you": each system's own
  command (`notify-send`, `osascript`, a PowerShell toast), which Ubuntu's AppArmor profile broke on Linux; D-Bus from
  the extension host, Linux only; the terminal's OSC 99, which VS Code shows only in the window.

## Inside the extension

### Effect

- **What it is:** a TypeScript library for typed errors, services, concurrency and tracing.
- **What we use:** `effect`: `Effect.fn` for every function, which gives it its span; `Context.Service` classes in the
  form Effect's docs use, for ports and for units (`make` and a static `layer`); `Layer` for each implementation's and
  unit's own dependencies, and `Layer.mergeAll` with `Layer.withSpan` for each level (`infrastructure/di/app.layer.ts`,
  `extension.ts`); `ManagedRuntime` in `extension.ts`; `Schema` for tagged errors (`Schema.TaggedError`, one per key of
  a file's errors class, through `@pkg/errors`' `TaggedErrors`), entities, enum value objects and argument decoding;
  `Result`; `Stream`, `SubscriptionRef`, `PubSub` and `Schedule`; `Cache` for what git says of two commits and
  `ScopedCache` for the connection to each git proxy; `Config`; `Tracer` and `Logger` for the trace log
  (`infrastructure/logger/traceLog.layer.ts`); and the unstable `effect/sql`, `effect/process` (`ChildProcess`),
  `effect/FileSystem`, `effect/Path`, `effect/crypto` (`SecureRandom.uuidV7`), `effect/reactivity`, and `effect/http`
  (`HttpServer`, `HttpRouter`) and `effect/http-api` (the agent API's endpoints, their schemas and OpenAPI document)
  with `effect/net`'s `NetAddress` for the agent API, each allowed by name in `packages/tsconfigs/tsconfig.base.json`;
  `Schema.toJsonSchemaDocument` writes each command's request JSON Schema for the agent API's `GET /commands`.
- **Why:** "Effect 4" records no reason for the choice; it is what gives every function its span and every failure a
  typed error.
- **Alternatives:** Not weighed in `decisions/`.
  - Other options: plain async TypeScript with OpenTelemetry, fp-ts, or neverthrow.

### @effect/platform-node

- **What it is:** Effect's Node.js implementations of its platform services.
- **What we use:** `NodeServices.layer`, for `FileSystem`, `Path` and `ChildProcessSpawner`: each infrastructure layer
  that reads one gives it to itself, and `infrastructure/di/app.layer.ts` gives it to the application services, for
  `Path`. `NodeHttpServer.make`, on a `node:http` server listening on `api.sock`, is the agent API's `HttpServer`
  (`infrastructure/services/http/agentApiServer.infraService.ts`).
- **Why:** the code asks for Effect's platform services, and this layer provides them in the extension host. The agent
  API is an `HttpApi`, so the server that runs them is Effect's too (see "The agent API is HTTP on a Unix socket the
  first window owns").
- **Alternatives:** Not weighed in `decisions/`.
  - Other options: `node:fs` and `node:child_process` directly, or execa.

### @effect/sql-sqlite-node

- **What it is:** Effect's SQL client for SQLite on Node's built-in `node:sqlite`.
- **What we use:** `SqliteClient.layer({filename})` for the window's connection, with its default WAL mode and busy
  timeout (`infrastructure/di/database.layer.ts`), and `SqliteClient.make({readonly: true})` for the backup.
- **Why:** no native module, and every query shows in the trace.
- **Alternatives:** "Projects and sessions live in SQLite": a native SQLite module. "The database is backed up before it
  migrates": `node:sqlite` itself for the backup, which left that query out of the trace.

### Drizzle ORM

- **What it is:** a TypeScript ORM: table definitions, a query builder and a migrator.
- **What we use:** `drizzle-orm`: `sqlite-core` (`sqliteTable`, `text`, `integer`, `references`, `getTableConfig`) for
  the table models in `infrastructure/database/models/`; the query builder (`select`, `innerJoin`,
  `insert … onConflictDoUpdate … returning`, `update`, `max`, `sql`) in `infrastructure/repositories/base/`; the Effect
  4 driver `drizzle-orm/effect-sqlite-node` on the same `SqliteClient`; and its migrator, which records applied
  migrations in `__drizzle_migrations`.
- **Why:** each table is declared once, in TypeScript, drizzle-kit derives its migrations, and queries still run through
  Effect's client.
- **Alternatives:** "Drizzle on Effect defines the tables, builds the queries and generates the migrations":
  hand-written `CREATE TABLE`s with a `PRAGMA user_version` rebuild; Effect's `Model.Class` with
  `SqlModel.makeRepository`; `@effect/sql-drizzle` and `@effect/sql-kysely`, which need Effect 3; an `effect-orm`
  project, not evaluated. "Drizzle updates only to its releases": its `-‹hash›` branch builds.

### jsonc-parser

- **What it is:** Microsoft's parser and editor for JSON with comments, the one VS Code uses.
- **What we use:** `parse`, `modify` and `applyEdits` in `infrastructure/services/vscode/workspace.infraService.ts`, to
  sync the shown project's `.vscode/settings.json` with `Aggregor.code-workspace` and to rewrite the workspace file's
  `folders` on a project switch.
- **Why:** it keeps each file's comments and indentation, and it is the parser VS Code uses.
- **Alternatives:** "The shown project's own settings sync with Aggregor's workspace file": VS Code's settings API, one
  key at a time, which refuses the keys of extensions that aren't installed.

### @octokit/core

- **What it is:** GitHub's minimal JavaScript client for its REST and GraphQL APIs.
- **What we use:** `new Octokit({auth, baseUrl, request: {fetch}})` per request and its `request` with a route, its
  parameters, the `X-GitHub-Api-Version` header and an abort signal for the 15-second timeout, with a failure that can
  pass tried twice more; its `RequestError`'s `status`, `message` and `response` tell signed out, not found and a
  network failure apart (`infrastructure/services/gitHub/gitHub.infraService.ts`, `gitHub.transformer.ts`).
- **Why:** "Pull requests come from GitHub's REST API, signed in through VS Code": it builds the URLs and reads GitHub's
  errors for the three calls Aggregor makes, and takes any `fetch`, so the folder's proxy plugs in.
- **Alternatives:** `@octokit/rest`, a method for every endpoint for three calls; plain `fetch` with our own URL and
  error handling; the GitHub CLI.

### undici

- **What it is:** Node.js's HTTP client, the one its built-in `fetch` runs on, as its own package.
- **What we use:** `ProxyAgent` for an `http://` or `https://` git proxy, `Socks5ProxyAgent` for a `socks5://`,
  `socks5h://` or `socks://` one, and its own `fetch` with that dispatcher, one per proxy URL, closed with the window
  (`infrastructure/services/gitHub/gitHub.infraService.ts`). Without a git proxy the extension host's global `fetch` is
  used.
- **Why:** "GitHub's API goes through the folder's git proxy" in `decisions/sessions/pullRequests.md`: it reaches GitHub
  the way git does in that folder, SOCKS5 included, which Node's own `fetch` takes no proxy for. Its SOCKS5 agent is
  experimental and prints a warning once.
- **Alternatives:** `fetch-socks`, a package for SOCKS on undici that undici 8 now covers; `HTTPS_PROXY` for gh (the
  earlier decision).

## Inside the webview

`apps/webview`, which draws the Sessions view inside VS Code's page, and `packages/ui` (`@pkg/ui`), its design system:
the theme and the base components.

### React

- **What it is:** a library for user interfaces built from components.
- **What we use:** `react` and `react-dom`: function components and hooks, `createRoot` in `src/main.tsx`, and
  `useSyncExternalStore` for `sessions.store.ts`, which keeps what the view sends. The React Compiler memoizes it.
- **Why:** "The webview is React with shadcn on Base UI": shadcn's components are React, and so are the user's other
  front ends.
- **Alternatives:** Not weighed in `decisions/`.
  - Other options: Preact, Solid, or Lit.

### Base UI

- **What it is:** unstyled, accessible React primitives from the makers of Radix and Material UI.
- **What we use:** `@base-ui/react`, under shadcn's button, collapsible, menus, dialog, input, combobox, tabs and
  popover.
- **Why:** "The webview is React with shadcn on Base UI": maintained, where Radix isn't anymore.
- **Alternatives:** that decision: Radix primitives under shadcn.

### shadcn/ui

- **What it is:** components copied into the app by a CLI, styled with Tailwind, over a headless library.
- **What we use:** the CLI (`npx shadcn add`, run on `packages/ui`) with `packages/ui/components.json`: the `base-nova`
  style on Base UI, its components in `packages/ui/src/components/base` (button, collapsible, dropdown menu, context
  menu, dialog, input, tabs, skeleton, popover, and the combobox with the input group and textarea it brings), which
  lint checks only for arrow components, so the CLI can update them and its `function`s are rewritten as arrows; the CLI
  writes its imports without the `.tsx` the webview's typecheck needs, so they are added by hand;
  `class-variance-authority` for the button's variants, with Renovate's abandoned-package warning off for it, and `cn`,
  shadcn's class-name merge, which the webview's own components use too. The theme's tokens read VS Code's theme
  variables (`packages/ui/src/theme.css`).
- **Why:** "The webview is React with shadcn on Base UI".
- **Alternatives:** that decision.

### Tailwind CSS

- **What it is:** a CSS framework of utility classes, compiled from the classes the code uses.
- **What we use:** `tailwindcss` and `@tailwindcss/vite`: `@pkg/ui`'s `src/theme.css` maps shadcn's tokens and each
  session status's colour to VS Code's theme variables, its `dark` variant follows VS Code's theme kind, and its
  `@source` adds the package's components to the classes the webview's build scans.
- **Why:** shadcn's components are styled with it.
- **Alternatives:** Not weighed in `decisions/`.
  - Other options: CSS modules, or VS Code's Webview UI Toolkit, which is deprecated.

### lucide-react

- **What it is:** an icon set as React components.
- **What we use:** the status icons, the chevron, the missing-agent warning and the menus' icons; shadcn's icon library,
  which `@pkg/ui`'s menus use too.
- **Why:** "The webview is React with shadcn on Base UI".
- **Alternatives:** Not weighed in `decisions/`.
  - Other options: VS Code's codicons font.

### Embla Carousel

- **What it is:** a small carousel library for React (`embla-carousel-react`).
- **What we use:** under shadcn's `carousel.tsx` in `@pkg/ui`, for the What's New dialog's slides: swiping, the arrow
  keys and moving to a slide by its dot.
- **Why:** "Each update opens a What's New dialog…" in `decisions/whatsNew.md`: shadcn's carousel, which wraps it.
- **Alternatives:** a slide component of our own.

## Building and checking

### Node.js

- **What it is:** the JavaScript runtime for the tooling.
- **What we use:** the version `devEngines` pins in the root `package.json`, with `onFail: error`; CI's `pnpm/setup`
  installs it. The extension runs on the Node in VS Code's Electron, so Vite targets `node24`.
- **Why:** not recorded; "pnpm workspace with pinned Node and pnpm" records the pin.
- **Alternatives:** Not weighed in `decisions/`.
  - Other options: nvm with an `.nvmrc`, Volta, or mise.

### pnpm

- **What it is:** the package manager and workspace runner.
- **What we use:** the version `packageManager` and `devEngines` pin in the root `package.json`: the workspace
  (`apps/*`, `packages/*`), `--filter` scripts, scripts run in parallel by a pattern (`pnpm watch`, `pnpm quality`), and
  one `catalog:` in `pnpm-workspace.yaml` for every version, with `catalogMode: strict` and `cleanupUnusedCatalogs`.
- **Why:** "Every dependency version lives once, in the pnpm catalog": one source of truth, which lint keeps.
- **Alternatives:** "Every dependency version lives once, in the pnpm catalog": named catalogs. "pnpm runs scripts in
  parallel itself": npm-run-all2.
  - Other options for the package manager, not weighed in `decisions/`: npm workspaces, Yarn, or Bun.

### TypeScript

- **What it is:** the language and its type checker.
- **What we use:** `tsc` is TypeScript 7's native compiler (`@typescript/native`, an alias of `typescript`), run as
  `tsc --noEmit` by `pnpm typecheck`. The `typescript` name resolves to TypeScript 6 (`@typescript/typescript6`), a
  dependency of `@pkg/lint`. Options live in `packages/tsconfigs/tsconfig.base.json`, aliases in
  `apps/extension/tsconfig.json`.
- **Why:** "`@effect/tsgo` on TypeScript 7 native" records the native compiler; no reason for TypeScript 6 is recorded.
- **Alternatives:** Not weighed in `decisions/`.
  - Other options: TypeScript 5 or 6's `tsc` alone.

### @effect/tsgo

- **What it is:** Effect's language service for the TypeScript 7 native compiler.
- **What we use:** `effect-tsgo patch --typescript` in the root `prepare` script patches `tsc`; the editor uses it
  through `js/ts.experimental.useTsgo` in `.vscode/settings.json`. `tsconfig.base.json` makes every rule an error in
  `apps/extension/src` and lists the allowed unstable modules.
- **Why:** Effect's rules run in `pnpm typecheck` and in the editor.
- **Alternatives:** Not weighed in `decisions/`.
  - Other options: `@effect/language-service` on TypeScript's JavaScript server.

### Vite

- **What it is:** a build tool; its library mode bundles with Rolldown.
- **What we use:** `apps/extension/vite.config.ts`: `src/extension.ts` into one ES module, `dist/extension.js`, for
  `node24`, with `vscode` and Node's built-in modules external; minified in production, source maps in development. Its
  output banner defines `require` from `node:module`'s `createRequire`, since undici is CommonJS and requires Node's
  built-ins, which an ES module has no `require` for. `watch:vite` rebuilds for F5, and `vscode:prepublish` runs
  `vite build --mode production`, then the webview's build. `apps/webview/vite.config.ts` builds `src/main.tsx` into
  `apps/extension/dist/webview` (`webview.js`, `webview.css`) with `@vitejs/plugin-react` and Tailwind's plugin, and
  serves it on port 5179 for F5, to `vscode-webview:` pages.
- **Why:** not recorded; "Vite bundles, vsce packages" records that the extension ships as one bundle, which vsce
  packages with `--no-dependencies`.
- **Alternatives:** Not weighed in `decisions/`.
  - Other options: esbuild (VS Code's extension template), webpack, or tsup.

### React Compiler

- **What it is:** a compiler that memoizes React components and hooks at build time.
- **What we use:** `babel-plugin-react-compiler` through `@vitejs/plugin-react`'s `reactCompilerPreset`, run by
  `@rolldown/plugin-babel` with `@babel/core`; oxlint's React hooks and compiler rules check the code it compiles.
- **Why:** "The webview is React with shadcn on Base UI": no `useMemo` or `useCallback` by hand.
- **Alternatives:** that decision: `@vitejs/plugin-react`'s Rust port of the compiler, which is experimental.

### drizzle-kit

- **What it is:** Drizzle's migration generator.
- **What we use:** it is configured in `apps/extension/drizzle.config.ts`. `pnpm db:generate --name ‹change›` writes
  `assets/migrations/‹timestamp›_‹change›/`; `.vscodeignore` leaves its `snapshot.json` out of the VSIX. `pnpm db:check`
  generates into a temporary copy and fails when that writes a new migration.
- **Why:** each schema change is a migration derived from the table models, run on the user's database.
- **Alternatives:** "Every schema change is a migration on the user's database": `drizzle-kit check`, which checks the
  migrations folder, not that the models match it.

### oxlint

- **What it is:** a JavaScript and TypeScript linter written in Rust, with type-aware rules through `oxlint-tsgolint`
  and ESLint-compatible JS plugins.
- **What we use:** oxlint and `oxlint-tsgolint` (type-aware rules on TypeScript 7). `pnpm lint:check` is `oxlint`, which
  reads the root `oxlint.config.ts`, a re-export of `packages/lint/src/lint.config.ts`: the overrides in `base/`,
  `layers/`, `folderStructure/` and `rules/`, `maxWarnings: 0`, unused disable directives as errors, and type-aware
  rules on. It takes about 3 seconds and 1 GB. `base/typescriptPresetRules.ts` and `folderStructure/reactRules.ts` hold
  the preset rule sets the repo has always run (ESLint's and typescript-eslint's `all`, perfectionist's alphabetical,
  e18e's recommended, React's hooks and compiler rules), in oxlint's names. JS plugins, for what oxlint has no rule for:
  the aggregor plugin (`rules/`), perfectionist, e18e, `oxlint-plugin-eslint` (ESLint's own `no-restricted-syntax`,
  `newline-before-return` and others, as `eslint-js/…`), unicorn's `name-replacements` (`unicorn-js/…`), and
  typescript-eslint's `naming-convention`, `member-ordering` and `no-restricted-imports` (`typescript-js/…`, through
  `base/typescriptEslintRules.plugin.ts`, which hands them the parser services they ask for without needing types). The
  aggregor rules are typed with `@oxlint/plugins` and tested with oxlint's `RuleTester`. The `eslint` package is still
  installed, as a peer that perfectionist, e18e and typescript-eslint's plugin name, but nothing runs ESLint and no
  `package.json` lists it.
- **Why:** "Oxlint and oxfmt check everything".
- **Alternatives:** "Oxlint and oxfmt check everything": ESLint, at about 8 GB per uncached run; Biome.

### oxfmt

- **What it is:** a Prettier-compatible formatter written in Rust.
- **What we use:** `oxfmt.config.ts`: Prettier's old settings (120 columns, `proseWrap: always`, no bracket spacing, no
  trailing commas) and its built-in sorting: `sortImports` with the repo's groups (values before types, each by where it
  comes from, a blank line between groups, `@/` and `@pkg/` counted as internal), `sortPackageJson` (on by default) and
  `sortTailwindcss` against `packages/ui/src/theme.css`, also inside `cn(…)` and `cva(…)`. It formats TypeScript, JSON,
  YAML, Markdown and CSS natively. `pnpm format:check`, and staged files before each commit.
- **Why:** "Oxlint and oxfmt check everything".
- **Alternatives:** Prettier, which it replaced; Biome or dprint.

### vitest

- **What it is:** a test runner built on Vite.
- **What we use:** `pnpm test`: `apps/extension/tests/migrations.test.ts`, which builds a database at each migration,
  fills it, migrates it to the newest and checks nothing was lost. `vitest.config.ts` resolves the tsconfig aliases;
  each test runs its effect with `Effect.runPromise`. `packages/lint/tests` runs the folder-structure lint rules on a
  small app it writes to a temporary folder.
- **Why:** it resolves the extension's aliases, so the test runs the extension's own migration code.
- **Alternatives:** "Every schema change is a migration on the user's database": Node's own test runner, which can't
  resolve the aliases; `@effect/vitest`, whose every export `@effect/tsgo` reports as unstable.

### husky and lint-staged

- **What it is:** a git hooks installer, and a runner for checks on staged files.
- **What we use:** husky, installed by `prepare`, runs `pnpm lint-staged` from `.husky/pre-commit`. lint-staged (root
  `package.json`) runs `oxfmt --check` and `oxlint` on every staged file, and `rustfmt --check --edition 2024` on `.rs`
  files. It checks the index, so a moved file edited after must be staged again. Renovate's abandoned-package warning is
  off for husky.
- **Why:** not recorded; "Lint and format on commit" records the setup.
- **Alternatives:** Not weighed in `decisions/`.
  - Other options: lefthook, simple-git-hooks, or pre-commit.

### Rust toolchain

- **What it is:** rustup, cargo, rustfmt and clippy.
- **What we use:** the version pinned in `apps/pty/rust-toolchain.toml`; edition 2024; release builds with LTO and
  stripped symbols. `pnpm pty:check` runs `cargo fmt --check` and `cargo clippy --all-targets -- -D warnings`;
  `pnpm pty:test` runs `cargo test`, whose `tests/end_to_end.rs` runs the binary against a database built from the
  extension's migrations.
- **Why:** "Rust for `aggregor-pty`, checked like the TypeScript": one command checks the whole repo.
- **Alternatives:** Not weighed in `decisions/` as the language for the binary.
  - Other options: Go, C, Zig, or a Node.js script.

### mutter (headless verification)

- **What it is:** GNOME's Wayland compositor, run headless for the `verify-in-vscode` skill.
- **What we use:** `.claude/skills/verify-in-vscode/vscode.ts` runs `mutter --headless --no-x11` and
  `code --ozone-platform=wayland --remote-debugging-port=9447` inside `dbus-run-session`, with its own profile and
  Aggregor folder under `~/.cache/aggregor-verify`. `cdp.ts` drives the window over the Chrome DevTools Protocol, and
  hooks in `.claude/settings.json` stop it when a turn or session ends.
- **Why:** a check never opens a window on the user's screen, and nothing it starts outlives the turn.
- **Alternatives:** "Verify changes in a headless VS Code": a visible window, and Xvfb, turned down to stay on Wayland.
  The `whats-new` skill's `record.ts` records the What's New clips from the same window: Chromium's screencast over CDP,
  each frame encoded as a still WebP by the window's own canvas, joined into an animated WebP, with no ffmpeg.

### Small packages

- `@types/node`; `@types/vscode`, about 3 VS Code versions behind the latest and the minimum VS Code, a plain version in
  `apps/extension` and `packages/vscode` because vsce reads it to check `engines.vscode`; `@types/react` and
  `@types/react-dom`; `@types/vscode-webview`, for the webview's `acquireVsCodeApi`.

## Releasing

### GitHub Actions

- **What it is:** GitHub's CI runner.
- **What we use:** `checks.yaml` (one job per script: lint, format, typecheck, test, `db:check`, `pty:check`,
  `pty:test`, `vsix`), `auto-pr.yaml` (opens and stacks PRs), `pr-title.yaml`, `release-pr.yaml` (dev → main once a bump
  merges) and `release.yaml` (binaries, VSIXs, publish, GitHub release), in `.github/workflows/`. Actions are named by
  exact tag, with each tag's commit in `.github/workflows/actions.lock`.
- **Why:** not recorded in `decisions/`.
- **Alternatives:** "Releases start from merged PRs": a release from a pushed git tag. "Actions pinned to exact tags,
  with a lock file": commit digests in the workflows.
  - Other options for the CI service, not weighed in `decisions/`: GitLab CI or Buildkite.

### vsce

- **What it is:** `@vscode/vsce`, the tool that packages and publishes VS Code extensions.
- **What we use:** `vsce package --no-dependencies --skip-license` (`pnpm vsix`, Checks' `vsix` job), with `--target` in
  `release.yaml` for `linux-x64`, `linux-arm64`, `alpine-x64`, `alpine-arm64`, `darwin-x64` and `darwin-arm64` with
  their binary, and `win32-x64` and `win32-arm64` without one. `vsce publish --skip-duplicate --oidc` publishes through
  the `marketplace` environment's Trusted Publishing policy.
- **Why:** "Publish to the Marketplace with OIDC": no secrets and no Azure resources.
- **Alternatives:** "Publish to the Marketplace with OIDC": an Azure managed identity with `azure/login`. "A VSIX per
  platform, built in CI, and no universal one": a universal VSIX without the binary.

### cargo-zigbuild

- **What it is:** a cargo subcommand that links through Zig, for cross-compiling.
- **What we use:** it and Zig, from pip (versions in `release.yaml`) into a venv on one Linux runner:
  `cargo zigbuild --release` for `x86_64-unknown-linux-musl` and `aarch64-unknown-linux-musl`, static binaries for any
  Linux, Alpine included. Both macOS targets build with `cargo build` on one Apple silicon runner.
- **Why:** two runners cover the six targets that carry a binary.
- **Alternatives:** "A VSIX per platform, built in CI, and no universal one": each target on its own native runner;
  cross-compiling macOS from Linux with Zig, which needs Apple's SDK.

### bumpp

- **What it is:** a version bump tool.
- **What we use:** `pnpm bump` (`bump.config.ts`): sets one version in `apps/extension/package.json`, the root
  `package.json` and the agent skill's `skills/aggregor/SKILL.md` (its `metadata.version`), refuses to start without
  What's New notes in `apps/extension/assets/whats-new/unreleased.md` and renames them to `‹version›.md` in its commit,
  commits `chore(release): bump version to ‹version›` and opens a `chore/bump-v‹version›` PR into dev, with no tag.
- **Why:** not recorded; "`bumpp` for version bumps" records what `pnpm bump` does.
- **Alternatives:** Not weighed in `decisions/`.
  - Other options: changesets, release-please, or `pnpm version`.

### Renovate

- **What it is:** a dependency update bot.
- **What we use:** `.github/renovate.json5`: weekly, minor and patch bumps in one `build(deps):` PR, Actions in a
  `ci(deps):` PR, a 1-day minimum release age, OSV alerts, `vscode` and `@types/vscode` moved together, Drizzle's
  `-‹hash›` builds skipped, and no abandoned-package warning for husky, portable-pty and class-variance-authority.
- **Why:** it installs the Node that `devEngines` names.
- **Alternatives:** "Renovate instead of Dependabot": Dependabot, whose container runs Node 24, so pnpm refuses to
  install. "Updates wait 1 day after a release": 7 days, then 3 days.

### GitHub CLI

- **What it is:** `gh`, GitHub's command line client.
- **What we use:** the workflows open and retitle PRs and run `gh release create v‹version› *.vsix --generate-notes`;
  the `stack` and `issue` skills open stacked PRs and file issues with `gh issue develop` branches; `gh actions-lock`
  writes `actions.lock`.
- **Why:** "Stacked PRs" and "Problems for later are GitHub issues, each with its branch" run through it.
- **Alternatives:** Not weighed in `decisions/`.
  - Other options: the GitHub REST API through `actions/github-script` or `curl`.
