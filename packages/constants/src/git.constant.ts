export const GIT_EXTENSION = {
  API_VERSION: 1,
  ID: "vscode.git"
} as const;

export const GIT_COMMAND = {
  BRANCH_LOG_CREATED_PREFIX: "branch: Created from ",
  BRANCH_LOGS_PATH: "logs/refs/heads",
  BRANCH_REF_PREFIX: "refs/heads/",
  COMMAND: "git",
  COMMIT_ID_PATTERN: /^[\da-f]{40,64}$/u,
  COMMIT_READING_CACHE_CAPACITY: 1000,
  // A linked worktree's git folder names the repository's own in this file; branches live in the repository's.
  COMMON_DIRECTORY_FILE_NAME: "commondir",
  // The extension host has no terminal to answer a credential prompt; git fails instead of waiting.
  ENVIRONMENT: {GIT_TERMINAL_PROMPT: "0"},
  // A new session waits on its base branch's fetch, so an unreachable origin holds it back this long at most.
  FETCH_BRANCH_TIMEOUT: "10 seconds",
  // A big fetch outlasts the prune timeout; killed midway, it keeps nothing and the next one starts over.
  FETCH_TIMEOUT: "30 seconds",
  GIT_PATH_NAME: ".git",
  // A linked worktree's .git is a file naming its folder in the repository's .git; that folder holds its HEAD.
  GITDIR_PREFIX: "gitdir: ",
  HEAD_FILE_NAME: "HEAD",
  HEAD_LOG_PATH: "logs/HEAD",
  HEAD_REF_PREFIX: "ref: refs/heads/",
  HEAD_START_POINT: "HEAD",
  LOG_BRANCH_SEPARATOR: " to ",
  LOG_CHECKOUT_PREFIX: "checkout: moving from ",
  LOG_RENAME_PREFIX: "Branch: renamed ",
  MAX_COUNTED_FILE_BYTES: 1_000_000,
  NEW_FILE_READ_CONCURRENCY: 8,
  ORIGIN_BRANCH_PREFIX: "origin/",
  PACKED_REFERENCES_FILE_NAME: "packed-refs",
  PARENT_BRANCH_CACHE_CAPACITY: 1000,
  PORCELAIN_BRANCH_PREFIX: "branch refs/heads/",
  PORCELAIN_WORKTREE_PREFIX: "worktree ",
  // An unreachable origin, or an ssh key waiting for its passphrase, would keep the cleanup dialog checking.
  PRUNE_TIMEOUT: "10 seconds",
  // A branch with no upstream is published here first, else to the repository's only remote.
  PUBLISH_REMOTE_NAME: "origin",
  REMOTE_BRANCH_REF_PREFIX: "refs/remotes/origin/",
  REMOTE_REF_PREFIX: "refs/remotes/",
  SHORT_HASH_LENGTH: 7
} as const;

export const WORKTREES = {
  FOLDER_NAME: "worktrees",
  // The convention Claude Code, Conductor and Orca read: gitignore patterns of untracked files a new worktree gets.
  INCLUDE_FILE: ".worktreeinclude",
  MAX_NAME_SUFFIX: 50
} as const;

export const WORKTREE_COMMANDS = {
  CLEAN_UP_LEFTOVERS: "aggregorApp.cleanUpProjectLeftovers"
} as const;

export const WORKTREE_NOTICES = {
  BASE_BRANCH_NOT_FETCHED: (branchName: string) =>
    `Could not fetch ${branchName} from origin, so the new session started from this machine's copy of it.`
} as const;

export const WORKTREE_ERRORS = {
  BRANCH_RENAME_FAILED: (gitError: string) => `Could not rename the session's branch: ${gitError}`,
  CREATE_FAILED: (gitError: string) => `Could not create the session's worktree: ${gitError}`,
  HAS_CHANGES: "The session's worktree has changes. Commit or discard them in Source Control, then remove it.",
  LEFTOVERS_KEPT: (keptNames: string) =>
    `Kept ${keptNames}: a worktree with changes, or a branch checked out in a kept worktree, stays.`,
  NOT_FOUND: "That worktree no longer exists.",
  NOT_GIT_REPOSITORY: "This project is no git repository.",
  NOT_IN_WORKTREE: "This session works in its project's root, which has no branch of its own.",
  REMOVE_FAILED: (gitError: string) => `Could not remove the session's worktree: ${gitError}`
} as const;

export const LEFTOVER_LABELS = {
  BRANCHES_SECTION: "Branches",
  CHECKING: "Checking for merged branches…",
  CHECKING_ORIGIN: "Checking origin for merged branches…",
  CLEAN_UP: "Clean Up Worktrees…",
  DELETE: "Delete",
  HAS_CHANGES: "has changes",
  IN_WORKTREE_WITH_CHANGES: "checked out in a worktree with changes",
  MERGED: (baseBranchName: string) => `merged into ${baseBranchName}`,
  NONE: "Nothing left over.",
  NOT_MERGED: "not merged",
  SELECT_ALL: "Select all",
  TITLE: (projectName: string) => `Clean up ${projectName}`,
  WORKTREES_SECTION: "Worktrees"
} as const;

export const WORKTREE_TRUST_LABELS = {
  EXPLANATION: "VS Code asks to trust each new worktree. Trust the folder they go in once:",
  HIDE: "Don't show again",
  PATH_COPIED: "Path copied. In Manage Workspace Trust, choose Add Folder and paste it.",
  TRUST_FOLDER: "Trust Worktrees Folder…"
} as const;
