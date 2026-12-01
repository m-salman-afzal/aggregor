# Pull requests

A session's branches and their pull requests on its row, and opening them.

## A session's row shows its checked-out branch's pull request, found with gh

- **Problem:** a session's branch was on its row, but its pull request lived only on GitHub, so seeing whether it was
  open, a draft or merged, or opening it, meant leaving VS Code to look it up.
- **Decision:** a session's row shows the pull request whose head is the branch checked out in its folder, unless one is
  linked (see below), after the agent's icon and before the branch name: a pull request icon and `#123`, coloured by its
  state (open green, draft grey, merged purple, closed red, from the theme's terminal palette). It comes from the GitHub
  CLI, run in the session's folder as `gh pr view ‹branch› --json number,url,state,isDraft,title`, so gh's own sign-in,
  hosts and remotes decide which repository it asks, as Orca, Crystal, Superset and Vibe Kanban do. A root session's
  folder is its project's, so it shows the pull request of the branch checked out there, as every root session of that
  project does: one on `dev` shows a release pull request from `dev` while it is open. A pull request opens where
  `aggregorApp.openPullRequestIn` says: `browser` (the default), or `vscode`, the GitHub Pull Requests extension's own
  link (`vscode://GitHub.vscode-pull-request-github/open-pull-request-webview?uri=‹url›`, since its 0.122.0), which
  falls back to the browser without the extension. Open Pull Request in the row's … menu opens the row's own from the
  keyboard.
- **Solution:**
  - `IGitHubCliInfraService` (`infrastructure/services/gitHubCli/`) keeps each folder and branch's last answer in
    memory, never in the database, like the diff stats. Reading the list never waits on the network: a branch not looked
    up yet reads as having none and is queued, and a queue in the layer's own fiber looks four up at a time, each given
    up after 15 seconds, since gh can hang on a locked keyring. A changed answer redraws the rows of the sessions in
    that worktree through `pullRequestChangedFolderPaths`.
  - Every branch is looked up again when the window regains focus, at most once in 30 seconds, and each of a session's
    branches when its turn ends, which `PullRequestService` reads as a new status change to finished or idle.
  - gh's exit code 4 is signed out, a failed start is gh missing, and anything else (no pull request, no GitHub remote,
    no repository) shows nothing, with gh's stderr on the lookup's span.
  - `aggregorApp.openSessionPullRequest` takes the session and, for a branch other than the checked-out one, the
    branch's name (`OpenSessionPullRequestRequestDto.branchName`). It asks for the folder and reference the row's draw
    looked up, since the cache never waits for gh.
- **Alternatives considered:** VS Code's GitHub sign-in with REST or GraphQL calls of our own (T3 Code's way), which
  needs no gh but asks for the `repo` scope and parses remotes itself; storing the pull request's state on the session's
  row, which would make GitHub a second writer of what the list shows; linking a worktree to a session from the agent's
  own working folder (`/proc/‹pid›/cwd`, which Claude's EnterWorktree moves), dropped for New Session's own choice of an
  existing worktree and Change Working Tree; CI checks and review state on the row; a timer that looks every branch up
  every few minutes (Superset, Vibe Kanban); the number as its own button over the row, which would have meant drawing
  the row's button as an overlay; a root session showing only a linked pull request (the earlier decision), since its
  project's checked-out branch is every root session's, which hid the pull request of the branch a root session works
  on; leaving the project's default branch out for root sessions, which hides a release pull request.

## A session's branches are the ones its folder had checked out since it started

- **Problem:** a stack's work goes through several branches in one worktree, each with its own pull request, and a row
  showed only the one checked out, so the others were a trip to GitHub. Every pull request of the folder was too many:
  the project's own folder had been through 57 merged ones in five weeks.
- **Decision:** a session's branches are the branches its folder has had checked out since the session started and that
  still exist, with the one checked out now. Nothing is stored and nothing is linked by hand. Each has its pull request,
  looked up as the row's own is, and the lines it changed since the session's base branch. A merged branch leaves the
  list when it is deleted: of the 109 branches the project's folder went through in 40 days, one still existed. A root
  session follows the same rule in its project's folder, without changed lines, since it has no base branch.
- **Solution:**
  - The session's start is read from its id, a UUID v7 (`EntityIdDomainService.getEntityIdCreatedAt`), so no column was
    added.
  - `IWorktreeInfraService.listVisitedBranchNames` reads git's own files and starts no process, since a row reads it at
    every draw, as it reads its branch's name. Each folder has its own `logs/HEAD`, whose `checkout: moving from A to B`
    and `Branch: renamed … to …` lines carry their time; the names kept are a file under the repository's `refs/heads/`
    or a line of its `packed-refs`, and a worktree finds the repository's git folder through its `commondir` file. It
    takes about 2 ms a row; a prototype took 1 ms on the project folder's 96 KB log. It reads git's files ref storage,
    as the branch name's read does: under reftable a session lists only its checked-out branch.
  - `SessionService` puts them on the row as `branches` (`SessionBranchDto`: its name, whether it is checked out, its
    pull request and its changed lines), oldest first. The checked-out one carries the row's own pull request and
    counts. Every other branch is one more cached `gh pr view ‹branch›` lookup in the session's folder and, for a
    worktree session, one `git diff --numstat ‹base›...‹branch›` at each draw.
  - A turn's end looks up every one of them again, through `SessionService.findSessionPullRequestLookups`.
- **Alternatives considered:** every pull request of the folder, across its sessions (above); the branches checked out
  since the session started without the check that they still exist, which only grows (6, 30 and 109 branches for a
  session 7, 14 and 40 days old in the project's folder); branches linked to a session by hand, or written down as the
  folder moves through them, a table and its upkeep for what git already records; GitHub's stacks endpoint, which knows
  only pushed stacks; git commands behind a cache refreshed in the background, which outlives a change of ref storage at
  the cost of a second cache and its job; one `gh pr list` per repository in place of a lookup per branch, a second
  cache beside the one the rows read; a branch's changed lines from its pull request (`additions` and `deletions`),
  which costs no process but leaves a branch without one empty and counts against another base than the row's; a
  `createdAt` column for the session's start, which its id already holds.

## Link Pull Request ties a pull request to a session, and Unlink Pull Request lets it go

- **Problem:** a session's row showed only its worktree branch's pull request, so a session in the project root, or one
  whose work went into a pull request on another branch, showed none, and there was no way to say which it was.
- **Decision:** Link Pull Request…, in a session's … menu in a git project, opens a dialog that lists the repository's
  100 newest pull requests in any state, from `gh pr list --state all` run in the session's folder, in a dropdown with a
  search box: `#123 title`, its branch and state under it, the session's own marked Current. Link stores the number on
  the session's row, and the row shows that pull request in place of the checked-out branch's. With one linked, the item
  reads Change Pull Request…, and Unlink Pull Request clears it, so the row goes back to the checked-out branch's pull
  request. One linked pull request per session: its other branches bring their own (see above). The dialog opens at once
  and fills in when gh answers; gh signed out, missing, or with no GitHub repository to ask, it says which in place of
  the list.
- **Solution:** `sessions.pullRequestNumber`, a nullable integer column (migration `add_session_pull_request_number`);
  only the number is stored, its state and title still come from gh. `SessionService.findSessionPullRequestLookup` gives
  the linked number, else the branch checked out in the session's folder, as a `PullRequestLookup`
  (`pullRequestReference`, since `gh pr view` takes a number or a branch alike), which the row, Open Pull Request and
  the turn-end refresh all read, so the cache, the queue and the redraw stay as they were. A changed answer redraws
  every session working in that folder, root sessions included. The webview asks with `LIST_PULL_REQUESTS {sessionId}`
  and fills the dialog when `PULL_REQUESTS_DRAWN` comes back, its `listProblem` saying why a list is empty.
  `PullRequestService` writes the link with `linkSessionPullRequest` and `unlinkSessionPullRequest`.
- **Alternatives considered:** no stored pull request at all, only the branch's (the earlier decision), which left root
  sessions without one; a stored list of linked pull requests per session (T3 Code, Orca), which the session's branches
  give without storing any; "Link Pull Request" checking the pull request's branch out into a new worktree, which is a
  separate feature (review a pull request in a session); a "Follow branch" choice in the dialog in place of Unlink Pull
  Request; only open pull requests, which can't link a session to one already merged.

## A signed-out gh asks once to sign in

- **Problem:** with gh signed out, no pull request ever shows, and nothing would say why.
- **Decision:** the first lookup that meets exit code 4 raises an information notification, once per window, whose
  **Sign In** runs `gh auth login` in the setup terminal. A gh missing from `PATH` is the startup check's to report (see
  [requiredTools.md](requiredTools.md)); a lookup that can't run gh, or runs in a folder deleted since, is only no pull
  request.
- **Solution:** the setup terminal's close looks every branch up again and lets the notice show once more, so a sign-in
  still missing asks again. `GitHubCliNoticesView` shows it.
- **Alternatives considered:** each lookup that can't start gh raising its own "gh is missing" notice, as before the
  startup check: a lookup whose worktree folder had just been deleted failed the same way, and said gh was missing while
  it was installed.
