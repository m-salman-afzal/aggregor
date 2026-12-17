# Pull requests

A session's branches and their pull requests on its row, and opening them.

## A session's row shows its checked-out branch's pull request, from GitHub's REST API

- **Problem:** a session's branch was on its row, but its pull request lived only on GitHub, so seeing whether it was
  open, a draft or merged, or opening it, meant leaving VS Code to look it up.
- **Decision:** a session's row shows the pull request whose head is the branch checked out in its folder, unless one is
  linked (see below), after the agent's icon and before the branch name: a pull request icon and `#123`, coloured by its
  state (open green, draft grey, merged purple, closed red, from the theme's terminal palette). It comes from GitHub's
  REST API (see "Pull requests come from GitHub's REST API, signed in through VS Code" below), asked for the pull
  requests whose head is `‹origin's owner›:‹branch›`: the open one, else the newest. A root session's folder is its
  project's, so it shows the pull request of the branch checked out there, as every root session of that project does:
  one on `dev` shows a release pull request from `dev` while it is open. A pull request opens where
  `aggregorApp.openPullRequestIn` says: `browser` (the default), or `vscode`, the GitHub Pull Requests extension's own
  link (`vscode://GitHub.vscode-pull-request-github/open-pull-request-webview?uri=‹url›`, since its 0.122.0), which
  falls back to the browser without the extension. Open Pull Request in the row's … menu opens the row's own from the
  keyboard.
- **Solution:**
  - `IGitHubInfraService` (`infrastructure/services/gitHub/`) keeps each folder and branch's last answer in memory,
    never in the database, like the diff stats. Reading the list never waits on the network: a branch not looked up yet
    reads as having none and is queued, and a queue in the layer's own fiber looks four up at a time, each given up
    after 15 seconds, since a stuck network or proxy would hold it without end. A changed answer, its stack included,
    redraws the rows of the sessions in that worktree through `pullRequestChangedFolderPaths`.
  - Every branch is looked up again when the window regains focus, at most once in 30 seconds, and each of a session's
    branches when its turn ends, which `PullRequestService` reads as a new status change to finished or idle.
  - No GitHub session in VS Code, or a 401, is signed out; an empty list for the branch, or a 404 for a linked number,
    is a pull request that doesn't exist; any other failure is a lookup that got no answer (see "A lookup that got no
    answer says so" below).
  - `aggregorApp.openSessionPullRequest` takes the session and, for a branch other than the checked-out one, the
    branch's name (`OpenSessionPullRequestRequestDto.branchName`). It asks for the folder and reference the row's draw
    looked up, since the cache never waits for GitHub.
- **Alternatives considered:** the GitHub CLI, `gh pr view ‹branch› --json …` in the session's folder (the earlier
  decision, as Orca, Crystal, Superset and Vibe Kanban do), which let gh's sign-in, hosts and remotes pick the
  repository but was one more tool to install and sign in to (see the next entries); storing the pull request's state on
  the session's row, which would make GitHub a second writer of what the list shows; linking a worktree to a session
  from the agent's own working folder (`/proc/‹pid›/cwd`, which Claude's EnterWorktree moves), dropped for New Session's
  own choice of an existing worktree and Change Working Tree; CI checks and review state on the row; a timer that looks
  every branch up every few minutes (Superset, Vibe Kanban); the number as its own button over the row, which would have
  meant drawing the row's button as an overlay; a root session showing only a linked pull request (the earlier
  decision), since its project's checked-out branch is every root session's, which hid the pull request of the branch a
  root session works on; leaving the project's default branch out for root sessions, which hides a release pull request.

## A lookup that got no answer says so, in place of "No pull request"

- **Problem:** every failed lookup read as a branch without a pull request, so the branch card said "No pull request"
  under a branch whose pull request was open: GitHub had refused gh's call from an address outside the organization's IP
  allow list, and the reason sat only on the lookup's span.
- **Decision:** only GitHub's own answer that there is none (an empty list for the branch, a 404 for a linked number) is
  a branch without a pull request. Any other failure (another status, signed out, a project without a git remote on
  github.com, a repository GitHub won't show, a proxy it can't use, a network error, a folder that is gone, 15 seconds
  without an answer) is a failed lookup, and its branch reads "Couldn't check pull request" in the card, with the
  failure's own words as the line's tooltip. The card says what is known: a pull request, none, or that nobody could
  ask.
- **Solution:** `IGitHubInfraServiceErrors.PullRequestLookupFailedError` carries the `reason`: GitHub's status and
  message (`GitHub answered 403: …`), the network error's message, or one of `GITHUB_LOOKUP_PROBLEMS`.
  `GitHubTransformer.decodeRequestFailure` reads Octokit's error: 401 is signed out, one without a response is a network
  failure, 404 is not found, and the cache keeps either answer, so a changed reason redraws the folder's rows.
  `SessionService.findPullRequestField` puts the reason on the row and on each branch as `pullRequestLookupProblem`, and
  a session whose only branch has one gets its card too. Open Pull Request on such a branch shows the reason in its
  error message. The row itself shows nothing for it, so a root session with one branch, whose row has no branch name to
  point at, has no card to open.
- **Alternatives considered:** every failure as no pull request (the earlier decision), which was silent on the row but
  read as GitHub's answer once the card spelled it out; no GitHub remote and no repository counted as no pull request
  too, which hides why a folder can't have one, where "Couldn't check" with the reason is still true; a notification per
  failed lookup, which a dropped VPN would raise for every branch at once.

## GitHub's API goes through the folder's git proxy

- **Problem:** a project behind a proxy, such as an organization with an IP allow list reached through a VPN's SOCKS
  proxy, sets it for git in a git config, often scoped to a folder with `includeIf` and to the organization's URL
  (`http.https://github.com/‹org›/.proxy`). The extension host's `fetch` knows only VS Code's own proxy settings, which
  are the window's and not the folder's, so its lookups would leave on the direct connection and be refused, while git
  worked in the same folder.
- **Decision:** each request to GitHub goes through the proxy git would use for the repository's URL in that folder, so
  it reaches GitHub the way git already does there, with nothing to set in Aggregor. A folder without one uses the
  extension host's `fetch`, which VS Code's proxy settings apply to.
- **Solution:** `GitHubInfraService.readGitProxyUrl` runs
  `git -C ‹folder› config --get-urlmatch http.proxy https://github.com/‹owner›/‹repository›` before each request, which
  finds a URL-scoped `http.‹url›.proxy` as well as `http.proxy`, and never fails: no setting, no git or no folder is no
  proxy. An `http://` or `https://` proxy (or one without a scheme, which git reads as HTTP) goes through undici's
  `ProxyAgent`; `socks5://`, `socks5h://` and `socks://` through undici's `Socks5ProxyAgent`, with `socks5h:` written as
  `socks5:` since undici takes only the latter, and it sends the hostname to the proxy, so names still resolve there.
  Requests then use undici's own `fetch` with that dispatcher, not the global `fetch`, whose bundled undici can differ.
  One dispatcher is kept per proxy URL, in a `ScopedCache`, so lookups that start together share one and each closes its
  connections with the window; the setting itself is read at every lookup, so a changed config counts at the next one.
  Any other scheme (`socks4`) fails the lookup with a reason that says so. The span says only whether a proxy was set
  (`hasGitProxy`) and its scheme, since its URL can hold a password. undici prints an `ExperimentalWarning` for SOCKS5
  once per window.
- **Alternatives considered:** `HTTPS_PROXY` for a `gh` run (the earlier decision), which read only `http.proxy` and
  missed a URL-scoped one; a setting that holds the proxy, one more thing to keep in step with the git config; VS Code's
  `http.proxy` setting, which is the window's and not the folder's; `fetch-socks`, a package for what undici now does
  itself; reading the proxy once per folder, a second cache to refresh for 3 ms a lookup.

## A session's branches are the ones its folder had checked out since it started

- **Problem:** a stack's work goes through several branches in one worktree, each with its own pull request, and a row
  showed only the one checked out, so the others were a trip to GitHub. Every pull request of the folder was too many:
  the project's own folder had been through 57 merged ones in five weeks.
- **Decision:** a session's branches are the branches its folder has had checked out since the session started and that
  still exist, with the one checked out now. Nothing is stored and nothing is linked by hand. Each has its pull request,
  looked up as the row's own is, and the lines it changed: since its pull request's base, as GitHub counts them (see
  below), or since the branch it was cut from while it has none (see below). A merged branch leaves the list when it is
  deleted: of the 109 branches the project's folder went through in 40 days, one still existed. A root session follows
  the same rule in its project's folder.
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
    pull request and its changed lines), oldest first. The checked-out one carries the row's own pull request. Every
    other branch is one more cached lookup by branch in the session's folder and, but for an archived root session, one
    `git diff --numstat ‹base›...‹branch›` at each draw.
  - A turn's end looks up every one of them again, through `SessionService.findSessionPullRequestLookups`.
- **Alternatives considered:** every pull request of the folder, across its sessions (above); the branches checked out
  since the session started without the check that they still exist, which only grows (6, 30 and 109 branches for a
  session 7, 14 and 40 days old in the project's folder); branches linked to a session by hand, or written down as the
  folder moves through them, a table and its upkeep for what git already records; GitHub's stacks endpoint, which knows
  only pushed stacks (a pull request's own `stack` now comes with each lookup, see below); git commands behind a cache
  refreshed in the background, which outlives a change of ref storage at the cost of a second cache and its job; one
  list of the repository's pull requests in place of a lookup per branch, a second cache beside the one the rows read; a
  `createdAt` column for the session's start, which its id already holds.

## Link Pull Request ties a pull request to a session, and Unlink Pull Request lets it go

- **Problem:** a session's row showed only its worktree branch's pull request, so a session in the project root, or one
  whose work went into a pull request on another branch, showed none, and there was no way to say which it was.
- **Decision:** Link Pull Request…, in a session's … menu in a git project, opens a dialog that lists the repository's
  100 newest pull requests in any state, from `GET /repos/‹owner›/‹repository›/pulls?state=all&per_page=100`, in a
  dropdown with a search box: `#123 title`, its branch and state under it, the session's own marked Current. Link stores
  the number on the session's row, and the row shows that pull request in place of the checked-out branch's. With one
  linked, the item reads Change Pull Request…, and Unlink Pull Request clears it, so the row goes back to the
  checked-out branch's pull request. One linked pull request per session: its other branches bring their own (see
  above). The dialog opens at once and fills in when GitHub answers; signed out, or with no GitHub repository to ask or
  no answer, it says which in place of the list.
- **Solution:** `sessions.pullRequestNumber`, a nullable integer column (migration `add_session_pull_request_number`);
  only the number is stored, its state and title still come from GitHub. `SessionService.findSessionPullRequestLookup`
  gives the linked number, else the branch checked out in the session's folder, as a `PullRequestLookup` whose
  `pullRequestReference` is tagged `BranchName` or `PullRequestNumber` (`GET …/pulls/‹number›` for a number, the list
  filtered by `head` for a branch), which the row, Open Pull Request and the turn-end refresh all read, so the cache,
  the queue and the redraw stay as they were. A changed answer redraws every session working in that folder, root
  sessions included. The webview asks with `LIST_PULL_REQUESTS {sessionId}` and fills the dialog when
  `PULL_REQUESTS_DRAWN` comes back, its `listProblem` saying why a list is empty. `PullRequestService` writes the link
  with `linkSessionPullRequest` and `unlinkSessionPullRequest`.
- **Alternatives considered:** no stored pull request at all, only the branch's (the earlier decision), which left root
  sessions without one; a stored list of linked pull requests per session (T3 Code, Orca), which the session's branches
  give without storing any; "Link Pull Request" checking the pull request's branch out into a new worktree, which is a
  separate feature (review a pull request in a session); a "Follow branch" choice in the dialog in place of Unlink Pull
  Request; only open pull requests, which can't link a session to one already merged.

## Signed out of GitHub asks once to sign in, through VS Code

- **Problem:** signed out, no pull request ever shows, and nothing would say why.
- **Decision:** the first lookup that finds no GitHub session in VS Code, or meets a 401, raises an information
  notification, once per window: Aggregor reads each session's pull request from GitHub and isn't signed in. Its **Sign
  In** (and `aggregorApp.signInToGitHub`) asks VS Code to sign in to GitHub, then looks every branch up again. A sign-in
  the user cancels ends quietly; a lookup that fails for another reason raises no notice: its branch reads "Couldn't
  check pull request" (see above).
- **Solution:** any change to VS Code's GitHub sessions (`authentication.onDidChangeSessions` for provider `github`),
  from Sign In or from the Accounts menu, looks every branch up again and lets the notice show once more, so a sign-in
  still missing asks again. `GitHubNoticesView` shows it.
- **Alternatives considered:** Sign In running `gh auth login` in the setup terminal, whose close looked every branch up
  again (the earlier decision, with gh); each lookup that can't start gh raising its own "gh is missing" notice: a
  lookup whose worktree folder had just been deleted failed the same way, and said gh was missing while it was
  installed.

## Pull requests come from GitHub's REST API, signed in through VS Code

- **Problem:** every pull request came from the GitHub CLI, so a user had to install gh and sign in to it apart from VS
  Code before a row showed one, gh's JSON fields were whatever the installed gh offered, and GitHub's stacks, which only
  its REST API exposes, could not be read.
- **Decision:** Aggregor calls GitHub's REST API itself through `@octokit/core`, signed in with VS Code's built-in
  GitHub authentication, on github.com only. There is one tool fewer to install and sign in to, VS Code's own sign-in
  (the one the Accounts menu and the GitHub Pull Requests extension use) is the one asked, and the API is pinned to the
  version Aggregor ships with (`X-GitHub-Api-Version: 2026-03-10`) rather than to the user's gh.
- **Solution:**
  - `GitHubInfraService.readGitHubAccessToken` calls `authentication.getSession("github", ["repo"], {silent: true})`
    before each request, so it never prompts; none is `GitHubSignedOutError`. A new `Octokit` per request carries the
    token, `https://api.github.com` and the folder's `fetch` (see the proxy entry above).
  - The repository is read from the folder's remotes with one
    `git config --get-regexp '^remote\.(upstream|origin)\.url$'`: `upstream`'s when it exists, else `origin`'s, and a
    branch's head owner is `origin`'s, so a fork's branch finds its pull request on the upstream repository.
    `https://github.com/o/r(.git)`, `git@github.com:o/r(.git)` and `ssh://git@github.com/o/r(.git)` are read; any other
    host fails the lookup with "the project has no git remote on github.com".
  - State: `merged_at` set is merged, `closed` is closed, an open `draft` is draft, else open.
  - `GitHubTransformer` (`gitHub.transformer.ts`) decodes GitHub's JSON with `Schema` and Octokit's errors.
  - A request that gets no answer or a 5xx is sent up to twice more, about 0.5 s and then 1 s later (`GITHUB_API`), so a
    dropped connection or a bad moment at GitHub doesn't show as "Couldn't check" until the next focus. A refusal (401,
    403, 404, 429) is never sent again, and one lookup's 15 seconds cover all its tries.
  - The calls are three: `GET /repos/{owner}/{repo}/pulls?head=…&state=all&per_page=100` for a branch,
    `GET /repos/{owner}/{repo}/pulls/{number}` for a linked number, and the same list without `head` for Link Pull
    Request's dialog.
- **Alternatives considered:** the GitHub CLI (the earlier decision), which already held the user's sign-in, hosts and
  remotes, but was one more install and sign-in, and showed no stacks; `@octokit/rest`, which adds every endpoint's
  method for the three calls we make; plain `fetch` with our own error and URL handling, which Octokit's request and
  `RequestError` already give; GitHub Enterprise hosts, which VS Code's `github-enterprise` provider would need, left
  out until someone needs them.

## A pull request in a GitHub stack carries its stack

- **Problem:** a stack's pull requests showed as unrelated rows of branches, with nothing saying which stack each
  belongs to or where in it.
- **Decision:** each pull request a lookup returns carries GitHub's `stack` when it is in one: the stack's number, the
  pull request's position counted from 1 at the bottom, and the stack's size, as GitHub's REST API returns it (`#280` →
  `{number: 279, position: 3, size: 4}`). The session's branch list groups a stack's branches under a header, the layers
  icon and "#279 · 4 of 4", that names the stack's number on GitHub, the session's highest layer and the stack's size.
  The header expands and collapses the stack, starting collapsed; expanded, its branches follow from the bottom layer
  up, all indented one level under it. Branches in no stack keep their own lines.
- **Solution:** `BranchPullRequest.stack` and `SessionPullRequestDto.stack`, optional, filled wherever `SessionService`
  makes a pull request's DTO. The cache compares the stack with the rest of the answer, so a changed stack redraws the
  folder's rows. The webview's `groupSessionBranchesByStack` puts each stack where its first branch stood in the list,
  and `SessionBranchStack` indents its lines one level by padding, as the Sessions view nests everything without guide
  lines, inside a `Collapsible` whose trigger is the header.
- **Alternatives considered:** GitHub's stacks endpoint, which knows only pushed stacks, one more call per repository; a
  link to the stack itself, which GitHub doesn't have (`/stacks/<number>` answers 404); a header that opens the pull
  request of the session's highest layer instead of expanding the stack; showing only the session's own position on each
  pull request chip, which says where a branch sits but not what is above or below it; indenting each layer one step
  further than the one below it, a staircase that grows with the stack and squeezes the titles of its top layers.

## A branch with a pull request counts its lines from that pull request's base, as GitHub does

- **Problem:** every branch of a session counted its lines from the session's base branch, so in a stack each pull
  request counted every one below it too: #4779 showed 31 files, +720 −87 where GitHub shows 13, +517 −0, and the top of
  a ten-layer stack showed 108 files, +5699 −102 for GitHub's 17, +298 −33.
- **Decision:** a branch with a pull request counts what it changed since that pull request's base branch, as GitHub
  does, so a stack's layer counts only its own work. The count comes from git on this machine, with no request beyond
  the lookup that finds the pull request, and follows the agent's commits at each draw. A branch without a pull request
  counts from the branch it was cut from (see below). The row's own counts stay the session's whole work, and its
  tooltip says so.
- **Solution:** `BranchPullRequest.baseBranchName` is GitHub's `base.ref`, which both the list by `head` and the
  numbered lookup return; the cache compares it with the rest of the answer, so a retargeted pull request redraws.
  `SessionService.readPullRequestDiffStats` runs `git diff --numstat origin/‹base›...‹branch›`, origin's copy being the
  one GitHub compares against, which a push of the base moves, and the local `‹base›` when origin has none. A linked
  pull request on another branch than the checked-out one is still counted on the checked-out branch.
- **Alternatives considered:** GitHub's own `changed_files`, `additions` and `deletions`, equal to the site by
  construction, but missing from the list by `head`, so one more `GET /pulls/‹number›` per branch at each refresh, and
  behind the agent's commits until it pushes; every branch from the session's base branch, which made a stack's layers
  add up; the local base first, which in a worktree started from `origin/dev` counts every commit `dev` here is behind.

## A branch without a pull request counts its lines from the branch it was cut from

- **Problem:** a stack's top layer has no pull request until it is pushed, and counted its lines from the session's base
  branch, so it showed the whole stack: 208 files, +8890 −527 for a branch cut from the fifteenth layer that had changed
  56, +1316 −364.
- **Decision:** until a branch has a pull request it counts from its parent, the branch it was cut from, and the
  checked-out one counts its uncommitted edits too. When the session's base is nearer, as once the parent is merged into
  it or the branch has merged it in, the count starts there, so work that came from the base is never the branch's. A
  branch git has no parent for, or whose parent is gone, counts from the session's base. A root session has no base, so
  its branches count from their parent alone, else from origin's copy of the branch. Git already records the parent, so
  nothing is stored, and since it never changes it is read once per branch and window, not at each draw.
- **Solution:** `IWorktreeInfraService.findParentBranchName` reads the first line of the branch's own log
  (`logs/refs/heads/‹branch›`, `branch: Created from ‹start point›`), and when that says `HEAD`, the
  `checkout: moving from ‹parent› to ‹branch›` line of the same time in the folder's `logs/HEAD`. A renamed branch is
  looked for under the name it was created as. Only a branch that exists counts as a parent: `HEAD~2` means another
  commit by the time it is read, and `origin/‹branch›` is the branch's own copy. An Effect `Cache` keyed by folder and
  branch keeps the answer, a missing parent included, until the window reloads, so a branch deleted and made again under
  its name keeps its first parent until then. `findNearestMergeBase` gives `git merge-base` both the parent and the
  session's base, which answers with the commit nearest the branch. What git says of two commits never changes, so the
  nearest commit and the lines between two commits are each kept by commit id in a `Cache` until the window closes, up
  to 1,000 of each. Each draw reads the branches' commit ids with one `git for-each-ref`, which branches read at the
  same time share and which is kept for no time after, so a new commit counts at the next draw; uncommitted edits are
  never kept. In a test project whose sessions hold four to nine branches, a row's draw went from about 11 git processes
  to 5. A parent squash-merged and deleted leaves its changes in the count until the branch is rebased.
- **Alternatives considered:** the session's base branch for every branch without a pull request (the earlier choice),
  which made a stack's top layer show the stack; reading git's logs at every draw, for an answer that never changes;
  keeping counts by branch name for a while, which shows old numbers after a commit; the parent in a table, with a
  migration and a cleanup to save one small read per branch; a watcher on git's logs, a job per folder for the same; VS
  Code's own `branch.‹name›.vscode-merge-base`, missing on the branches it never showed and `origin/main` on one cut
  from another layer; the parent alone, which counts everything a branch merged in from `dev` once its parent, such as
  the worktree's first branch, stays behind; the row following the checked-out branch too, which would leave the
  session's whole work shown nowhere.
