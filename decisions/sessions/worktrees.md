# Worktrees

Where a session works: its project's root, or a git worktree of its own.

## New Session asks for the agent and the working tree in one dialog

- **Problem:** a session can work in its project's root, in a new worktree, or in a worktree that already exists, and
  New Session already asked for the project and the agent one dialog at a time.
- **Decision:** one dialog shows every choice left to make at once, each with its default chosen, and Start sends one
  `createSession {projectPath, agentId, workingTree}` request. The project shows when New Session came from the list's
  button and there is more than one; the agent when more than one is installed, unless `aggregorApp.skipAgentPicker`
  skips it for a default; the working tree in a git project: Project root, New worktree, and each of the repository's
  worktrees no session works in; and with New worktree chosen, the branch it starts from (see "A new worktree is named
  after its session"). The project, the agent and the branch are each a dropdown showing the one chosen, with a search
  box over its list, so the dialog stays short; the working tree stays a list of rows. With nothing to choose, as in a
  folder outside git with one agent, the session starts at once. The project's `newSessionWorkingTree` setting picks the
  default.
- **Solution:** `ProjectSessionsDto.worktrees` carries a git project's linked worktrees, read on each draw of the
  Sessions list; a project outside git has none. A worktree made outside Aggregor shows from the next full draw (a
  project change, or the view shown again). The dropdowns are shadcn's Combobox on Base UI (`OptionPicker`). The star on
  an agent in the agent dropdown saves the default and picks that agent, without closing the list. Starting unfolds the
  Sessions list and the session's project in it (`revealSessionsProject`), so the new row shows.
- **Alternatives considered:** a step per choice with Back; New Session in Worktree as its own menu item; a third step
  after the agent; every choice as a list of rows (the first version), which grew taller than the view with five agents;
  shadcn's Select for the agents beside the Combobox for branches, two components for one job; the menu dropdown already
  in `@pkg/ui`, which has no search.

## Change Working Tree and Unlink Worktree move a session to another working tree, and restart its agent there

- **Problem:** a session's working tree was fixed when it started, so a session started in the project root couldn't be
  linked to the worktree it or its agent went on to work in, and one in a worktree couldn't move to another or back.
- **Decision:** Change Working Tree…, in an ongoing session's … menu in a git project, opens New Session's working tree
  choices (Project root, New worktree with its From, and each worktree no other session works in), with the session's
  own marked Current and chosen. Move sends `changeSessionWorkingTree {sessionId, workingTree}`, the same working tree
  choice New Session sends. A running agent is stopped and started again in the new folder with its resume arguments, so
  its conversation carries on there (Claude Code's `--resume <id>` finds a conversation from any folder, and Codex's
  `resume -C .` stays in the new one, see [terminals.md](terminals.md)); the dialog asks first only when that cuts a
  turn short, as Stop does. A stopped agent only has its row changed, unless a new worktree's setup script has to run,
  which starts the agent after it, as New Session does. The worktree left behind is kept: one Aggregor made becomes a
  leftover for the project's cleanup. Unlink Worktree, in a worktree session's menu, is the same move to the project
  root in one click, asking first only mid-turn.
- **Solution:** `SessionService.changeSessionWorkingTree` reuses `prepareSessionWorkingTree`, so a new worktree is named
  after the session, from `SessionWorktreeDraft` (the project, its name and the session's name), which New Session's
  draft extends. It writes `worktreePath` and `baseBranchName` (none for an existing worktree or the root), and choosing
  the working tree the session already has changes nothing. It touches the project's row, so the change feed redraws the
  project and its leftovers dot. The terminal service drops a closed session tab from its map when it disposes it, not
  when VS Code reports it closed, since the restart opens the session's next tab at once. The working tree choice is
  `WorkingTreeChoiceDto`, tagged with `WORKING_TREE_CHOICE_TAGS`. The webview's `WorkingTreeInput` draws New Session's
  `makeOptionGroups` with no project or agent group, given the `movedSession`; `unlinkSessionWorktree` is
  `changeSessionWorkingTree` to the project root.
- **Alternatives considered:** changing the row and leaving a running agent where it is, which would show the window,
  Source Control and the row's counts on a folder the agent isn't working in; linking from the agent's own working
  folder (`/proc/‹pid›/cwd`), turned down for the pull request row too; removing the worktree left behind, which can
  hold work.

## A new worktree is named after its session, made from the project's current commit or a chosen branch's latest

- **Problem:** a worktree needs a folder, a branch and a commit to start from, and the project its own place for them.
- **Decision:** the worktree is created when the session is, from the project's `HEAD` unless New Session's **From**
  names a branch. From's dropdown has a **Local** tab (Current commit, with the project's checked-out branch shown under
  it, then each local branch) and a **Remote** tab (origin's branches, labelled `origin/<name>`), so which side a branch
  is on shows at a glance, and the chosen one keeps its `origin/` in the closed dropdown; search filters the open tab,
  and the dropdown opens on the tab holding the chosen branch. The branches show at once as of the last fetch, so the
  dialog never waits on the network; `git fetch --prune origin` runs behind them, the Remote tab's label shimmers
  meanwhile, and the list is drawn again when it ends. A fetch that fails or passes 30 s (offline, signed out, a slow
  origin) only leaves the list as it was; git is never left waiting on a credential prompt. Creating the session fetches
  the chosen branch from origin first (at most 10 s), so work starts on everything the base branch has: a remote branch
  starts from its fetched copy, and a local one from origin's copy when the local branch has nothing origin lacks, else
  from the local branch, so unpushed commits are never dropped; a local branch origin doesn't have starts as it is.
  Local branches are never written. A fetch that fails starts from what the machine has and says so in a warning naming
  the branch. Current commit starts from `HEAD` as it is. The worktree gets its own branch either way, starting at that
  point, with no upstream, so a pull or push in it never reaches the base branch; its diff stats count from that point
  (`baseBranchName`). From always opens on Current commit. It is named after the session's default name: "jsTester #3"
  works in `jstester-3`, on `aggregor/jstester-3`; a name taken as a branch or a folder gets `-2`, `-3` and so on. It
  goes in `~/.aggregor/worktrees/<project>-<6 characters of its id>/`, or the project's worktree folder setting. The
  project's files to copy (its `.worktreeinclude`, else its settings' patterns, `.env*` by default) are copied in,
  matched as .gitignore matches them, and its setup script runs in the session's tab before the agent, on the first
  start only; the agent starts whether or not the script succeeds. The session stores `worktreePath`; its tab, tmux
  session and agent work there (`SessionEntity.workingFolderPath`), and the window shows the worktree while the session
  is in front, so Explorer, search and Source Control show the session's own changes. A worktree shown is not listed as
  a project.
- **Solution:** `IWorktreeInfraService` (`infrastructure/services/git/`) runs `git worktree` on the command line, with
  `GIT_TERMINAL_PROMPT=0`; `createWorktree` takes the start point, `listBranchNames` reads `refs/heads` and
  `refs/remotes/origin` with `git for-each-ref` into `localBranchNames` and `remoteBranchNames`, leaving out
  `origin/HEAD`, and `fetchRemote` runs the fetch. The webview asks for the branches with `LIST_BRANCHES` when New
  worktree is picked, and again when the project changes under it; `WorktreeService.listProjectBranches` returns a
  stream of two `ProjectBranchesDto`s, the refs as they are with `isFetchingRemote` and the refs after the fetch without
  it, and the view posts each as `BRANCHES_DRAWN`. Until the first comes back only Current commit is offered. The tabs
  are shadcn's on Base UI (`@pkg/ui`'s `tabs.tsx`), above the combobox's list in `OptionPickerPopup`.
  `WorktreeService.findLatestStartPoint` checks `refs/remotes/origin/<branch>` (`hasRemoteBranch`), fetches the one
  branch (`fetchBranch`, `git fetch origin <branch>`), and asks `isBranchMergedIntoReference` whether the local branch
  is in origin's; a failed fetch goes to `unfetchedBaseBranchNames`, which `WorktreeNoticesView` shows. The files to
  copy are listed while it runs. `createWorktree` passes `--no-track`.

- **Alternatives considered:** the Git extension's `createWorktree` and `state.worktrees`, agreed first: its API reaches
  only repositories open in Source Control, so every project would have to be opened there to list or create its
  worktrees. Worktrees beside the repository or inside it (`.worktrees/`, which needs a `.gitignore` entry). The
  repository's default branch as the base. Fetching before listing the branches, which waits on the network; fetching
  only when a remote branch is chosen, which still starts from stale lists. Starting from the local branch as it is, the
  decision before this one, which started work on a base branch days behind origin. Fast-forwarding the local branch
  itself, a literal pull, which writes a branch the user may have checked out and fails on one with changes. One list
  with local and remote branches mixed, agreed first: `dev` and `origin/dev` read alike at a glance. Remote names
  without `origin/`, which hides the side once the dropdown closes. Two plain buttons instead of a tab component. No
  fetching indicator, the list just changing under the user. The prune's 10 s timeout, which a big fetch outlasts and is
  then killed every time. Reading the branches on every project draw, a git process each time. A project setting for the
  default start point.

## A new worktree's files to copy are listed while git makes it, and the view shows progress meanwhile

- **Problem:** a new worktree session's tab opened 0.8 to 2.7 s after Start, with nothing on screen meanwhile: the
  dialog had closed, and `git worktree add` and then the listing of the files to copy ran one after the other before the
  tab. The listing is the slower one in a big repository, since `git ls-files --others --ignored` matches the patterns
  against every untracked file, `node_modules` included: 1.0 to 1.6 s in a project with 157,000 ignored files, 3 s with
  a cold disk cache.
- **Decision:** the listing runs while git makes the worktree, since it reads only the project, and the copy follows
  once both are done, so the tab waits for the slower of the two, not for both. The Sessions view shows VS Code's
  progress bar from Start until the session's tab is open, for a session at the project's root too. Which files are
  copied stays as it was.
- **Solution:** `IWorktreeInfraService.listIncludedFiles` lists the project's files to copy, and `copyIncludedFiles`
  copies the listed ones into the worktree; `SessionService.createSessionWorktree` runs `createWorktree` and the listing
  together. A project with no patterns lists no files, which is its answer and no failure. A listing that fails does so
  with `IncludedFilesListFailedError`, and the use case takes its outcome as a `Result`, so the failure can't end
  `git worktree add` midway: `copyListedFiles` logs it and copies nothing, since whether a session starts without its
  files is the use case's call. A worktree that fails ends the listing.
  `IProgressInfraService.runWithSessionsViewProgress` runs `createSession` inside `window.withProgress` on the view's
  id, which ends the bar however the use case ends.
- **Alternatives considered:** leaving out the folders git ignores whole, which ends the walk through `node_modules` and
  the copies it brings (33 of the 38 files matched in one project were from `node_modules` and `.next`), but also leaves
  out a `.vscode/` or `.claude/` that is ignored whole, which is what the copy is for. Opening the tab before the copy
  ends, which lets the setup script or the agent start without its `.env`. A pending row in the webview, which can't
  tell when the command failed and would stay. A notification's progress, which is louder than a one-second wait. The
  adapter logging a failed listing and returning no files, as first built: the use case couldn't tell a failure from
  nothing matched, and the adapter decided what a session may start without. A failure for a project with no patterns,
  which gives every caller a branch for a project that is missing nothing.

## A worktree's branch takes the session's first title, and its menu renames it

- **Problem:** a new worktree's branch is named after the session's default name (`aggregor/jstester-8`), which says
  nothing about the work, and the user wants to rename it or have it follow the title.
- **Decision:** when the agent gives the session its first title, the title sync renames the branch to
  `aggregor/<title>` (lowercase, words joined by `-`, at most 50 characters cut at a word, numbered when taken), but
  only while it still has its first name (`aggregor/<its worktree folder>`) and was never pushed (no upstream), so it
  happens once and never to a linked worktree's branch or one renamed by hand. The folder keeps its name, since the
  agent works in it. Rename Branch, in a worktree session's menu, renames whatever branch the worktree has checked out
  to the name typed; git refuses a bad or taken name and its message is shown; a pushed branch may be renamed too. The
  row's second line ends with the branch, under a git-branch icon, or a short commit hash when the worktree is detached.
  Rename Session leaves the branch alone.
- **Solution:** the branch name is never stored: each draw of a row reads the worktree's `.git` file and the `HEAD` it
  points to, two small reads and no git process, so a branch the agent switches to shows on its next redraw. The title
  sync renames the branch before it saves the name, so one write redraws both. Rename Branch writes nothing of the
  session's, so it touches the row (`updatedAt`), and the change feed redraws it. `IWorktreeInfraService` gained
  `readBranchName`, `hasUpstream`, `findFreeBranchName` and `renameBranch` (`git branch -m`). Explainer:
  [Aggregor Titles and Branches](https://claude.ai/artifact/25cQsgG1j3EHJRmCAW2qpZ), a 30-second film of a title's way
  from the agent's tab through `aggregor-pty`, SQLite and the change feed to the title sync, the branch and the row, and
  of a rename by hand.
- **Alternatives considered:** storing the branch on the session's row, which can disagree with git once the agent or
  the user changes it (T3 Code's known bug); a stream of renamed branches from the worktree service in place of the
  touch, more machinery for the same redraw; renaming the folder too, which moves the agent's working folder from under
  it; a temporary hashed name renamed by an LLM in the background (T3 Code); telling the agent to rename its branch
  (Conductor).

## Remove deletes a session's worktree, and each project's cleanup lists what is left over

- **Problem:** worktrees and branches pile up once their work is done, Aggregor's `aggregor/*` ones and the user's own
  (stack branches, release bumps), and the user wants to clear the merged ones without losing work.
- **Decision:** Archive keeps the worktree, since the agent may still be finishing its turn. Remove deletes it first,
  then forgets the session and stops its agent; git refuses a worktree with changes ("commit or discard them in Source
  Control, then remove it"), nothing is removed and nothing is forced. The branch is kept. Only a worktree Aggregor made
  (under its worktrees folder or the project's worktree folder setting) that no other session works in is deleted; a
  linked worktree is only forgotten. Leftovers are the worktrees Aggregor made that no ongoing session works in and no
  archived session's agent still runs in; the `aggregor/*` branches with no worktree or a leftover one; and any other
  local branch with no worktree whose upstream is gone, pushed and then deleted on origin after it merged. The project's
  Clean Up base branch is never one. Every git project's row in the Sessions list shows its broom button, beside New
  Session, whatever it holds, so the user checks or cleans when they choose, and no project's draw reads its leftovers.
  The button opens a dialog that lists them at once from the local refs, then prunes origin (`gdrb`'s step, at most 10
  seconds) and lists them again, its note's text shimmering meanwhile; ticks start over with the pruned list. It counts
  a branch as merged when its upstream is gone or its last commit is in the project's Clean Up base branch, a project
  setting that is `dev` until changed: origin's copy of it first, else the local one. Merged rows start ticked,
  never-pushed and unmerged ones are listed but not ticked, and a worktree with changes, with its branch, can't be
  ticked. Delete removes the ticked worktrees first, git removing them side by side and the window then switching away
  from each one at a time, forgetting their archived sessions, then deletes the ticked branches with `git branch -D`,
  since a squash-merged branch never looks merged to git; anything kept is named in one message. Deleting a worktree
  leaves nothing of it behind: its project's folder under Aggregor's worktrees folder goes with the project's last
  worktree, and a window showing the worktree shows its project instead.
- **Solution:** `worktree.service.ts` holds the leftover rules; `IWorktreeInfraService` gained `hasChanges`,
  `removeWorktree`, `isMadeByAggregor`, `listLocalBranches` (`git for-each-ref` over every local branch, with its
  upstream track and worktree), `pruneRemote`, `isBranchMerged` and `deleteBranch`; `WorktreeService.isLeftoverBranch`
  picks the leftovers, with `WorktreeDomainService.isWorktreeBranchName` telling Aggregor's branches apart. The broom
  shows on a project row that has `worktrees`, which only a git project's draw sets. The dialog asks the host with a
  `LIST_LEFTOVERS` message; `WorktreeService.listProjectLeftovers` returns a stream of two `ProjectLeftoversDto`s, the
  local one with `isPruningRemote` and the pruned one without, each read with its rows' checks run side by side, and the
  view posts each as `LEFTOVERS_DRAWN`; the agent API answers with the pruned one. The checklist mounts again when
  `isPruningRemote` changes. `removeLeftoverWorktrees` runs `removeWorktree` for every ticked worktree at once, then
  `forgetRemovedWorktree` for each one removed, in turn, since a workspace folder switch can wedge the extension host
  when another runs. Cleanup changes no session row when it only deletes branches, so it touches the project row and the
  change feed redraws the list. `removeWorktree` deletes the project's folder once it is empty, and only under
  Aggregor's own worktrees folder: a project's worktree folder setting names the user's folder, which stays. Effect's
  `FileSystem` has no `rmdir`, so it reads the folder and then removes it, and a worktree added between the two would go
  too; of worktrees removed side by side, the last one to finish finds the folder empty. `showProjectInPlaceOfWorktree`
  runs after git has deleted the worktree and before its session is forgotten: while the session is stored its worktree
  is no project, and once it is forgotten the window's folder would be listed as a project of its own (`listProjects`),
  which the next switch saves (`keepWorkspaceFoldersListed`). The settings sync skips a folder that is gone (see
  `projects/workspace.md`), so the switch away writes nothing into it.
- **Alternatives considered:** removing the worktree on archive, which pulls the folder from under an agent still at
  work; forcing removal of a worktree with changes; deleting the branch on Remove; a merge check against the base branch
  only, which misses squash merges, and only `gdrb`'s gone-upstream check, which misses local merges; pruning on every
  draw, which waits on the network; a red dot on a project's row while it had leftovers, with the broom shown only then,
  the decision before this one: every project draw ran git for it (about 50 ms each), an archived agent's start or stop
  redrew its whole project to keep it right, and the user couldn't check on their own; a cleanup item in the project's …
  menu, one click further; pruning origin before listing anything, which kept the dialog empty for 5 to 6 seconds;
  removing the worktrees one after another, about 2.7 s each. Only `aggregor/*` branches, the first build: the user's
  own merged branches never showed. Every merged local branch, whatever its upstream: it would offer branches never
  pushed and kept on purpose, and only an upstream that origin deleted says the user is done with one. Origin's default
  branch as the base (`origin/HEAD`), the first build: a repository that releases from `main` merges its work into
  `dev`, so nothing merged showed as merged until a release. Leaving the project's empty folder behind, which piled up
  one per project. Showing the project before deleting the worktree, agreed first: the switch away writes the
  workspace's settings edits into the worktree, which git then refuses to delete as changed, and a refusal leaves the
  window away from the worktree whose changes it asks the user to commit or discard. Taking the folder out of the window
  and showing no project.

## New Session points to trusting the worktrees folder once

- **Problem:** VS Code asks to trust each new worktree: the window shows it as a workspace folder, and it sits outside
  every folder the user trusted, while a project sits inside one. The dialog trusts only that worktree, so the next one
  asks again. VS Code trusts a folder with everything under it, but gives extensions no way to trust one.
- **Decision:** worktrees stay in `~/.aggregor/worktrees` (or the project's worktree folder setting), and the user
  trusts that folder once. While New worktree is chosen in New Session and VS Code's workspace trust is on, a hint names
  the folder; **Trust Worktrees Folder…** copies its path and opens Manage Workspace Trust, where Add Folder takes it,
  and **Don't show again** hides the hint.
- **Solution:** `IWorktreeInfraService.findWorktreesRootPath` gives the folder: the project's setting, home-expanded,
  else `<Aggregor folder>/worktrees`, which holds every project's worktrees. `ProjectSessionsDto.worktreesRootPath`
  carries it on a git project's row, and `AGENTS_DRAWN` carries `security.workspace.trust.enabled` beside
  `skipAgentPicker`, the dialog's other setting. The webview copies the path itself, before running
  `workbench.trust.manage` through `RUN_COMMAND`, since the copy fails once the page loses focus; the hidden hint is
  kept in the webview's saved state.
- **Alternatives considered:** worktrees inside the project (`<project>/.aggregor/worktrees`, Claude Code's layout),
  trusted with it, which puts extra checkouts in front of every tool that walks the project folder; worktrees inside the
  anchor folder, trusted in every anchored window, which fails in a window without an anchor; writing VS Code's trust
  store, which VS Code owns and keeps in memory; a banner after the session starts, by when the dialog has asked.

## A session's row counts what its folder changed

- **Problem:** a session's row says nothing about how much its agent has changed, and the diff with per-hunk staging the
  roadmap planned is more than the row needs.
- **Decision:** the row's second line shows a diff icon, the number of files changed, and the lines added in green
  stacked over those deleted in red, at 10px, before the branch, so large counts take little of the line's width. They
  count everything the branch checked out in the session's folder changed since it split from its base branch: its
  commits, its uncommitted edits and its new files. A worktree session's base is the point the worktree started from:
  the branch chosen in New Session's From (`origin/<branch>` when it started from origin's copy), or, with Current
  commit, the branch the project had checked out when Aggregor made the worktree, since the worktree starts from that
  HEAD; it is stored on the session as `baseBranchName` (a detached HEAD stores its short hash). A session without one,
  from before the column or in a worktree Aggregor didn't make, counts from the branch the project has checked out now.
  A new file's lines count as added; a binary one, or one over 1 MB, counts as a file only. Nothing shows while nothing
  changed. A session in the project's root has no stored base, so it counts from the branch the checked-out one was cut
  from, else, as on the default branch, from origin's copy of it: the commits not pushed and the edits. A branch origin
  doesn't have counts its edits alone. The root's sessions share one working tree, so they show the same counts; an
  archived one shows none, since the folder has moved on to other sessions' work. No file list and no diff open from it.
- **Solution:** `IWorktreeInfraService.readDiffStats` runs `git merge-base HEAD <base>`, `git diff --numstat` against
  that commit, and `git ls-files --others --exclude-standard`, reading each new file to count its lines; the tracked
  files and the new files are read at the same time. `SessionListItemDto.diffStats` carries the counts, read on each
  draw of the row, so they follow the agent's turns. `createSessionWorktree` reads the project's branch before
  `git worktree add`; a base branch deleted later leaves the row without counts. `SessionService.findRootBranchBase`
  finds a root session's base at each draw (see `pullRequests.md` for the parent).
- **Alternatives considered:** the added and deleted counts side by side, which took the width the branch needs; the
  cleanup's base, origin's default branch, which counted every unreleased commit on `dev` in a fresh worktree made from
  `dev` (79 files on a session that had changed none); the branch the project has checked out now, with no column, which
  goes wrong once the project switches branch; a list of the changed files with their status (M/A/D/R/U) under the row,
  opening git's diff with per-hunk staging; uncommitted changes only, as Source Control shows them, which drop to
  nothing once the agent commits; a file watcher, when each turn's end already redraws the row; counts on worktree
  sessions only (the earlier choice), since the root's sessions share them, which left a session in the root with none;
  counts on archived root sessions, the same number on each and git's diff once per row, 0.2 s each on a large project
  with 41 of them.
