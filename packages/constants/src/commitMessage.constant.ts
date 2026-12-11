export const COMMIT_MESSAGE_COMMANDS = {
  GENERATE: "aggregorApp.generateCommitMessage"
} as const;

export const COMMIT_MESSAGE_CONTEXT_KEYS = {
  IS_GENERATING: "aggregorApp.isGeneratingCommitMessage"
} as const;

export const COMMIT_MESSAGE_LABELS = {
  GENERATING: "Generating commit message..."
} as const;

export const COMMIT_MESSAGE_ERRORS = {
  CLAUDE_CLI_FAILED: (reason: string) => `Could not run the Claude CLI: ${reason}`,
  COMMIT_CLI_FAILED: (exitCode: number, stderr: string) => `Commit command exited with code ${exitCode}. ${stderr}`,
  COMMIT_FAILED: (gitError: string) => `Commit failed: ${gitError}`,
  EMPTY_COMMIT_MESSAGE: "Commit command printed an empty message.",
  GIT_DIFF_FAILED: (gitError: string) => `Could not read the staged diff: ${gitError}`,
  GIT_EXTENSION_DISABLED: "The built-in Git extension is disabled. Enable it and try again.",
  GIT_EXTENSION_UNAVAILABLE: "The built-in Git extension was not found.",
  GIT_REPOSITORY_UNAVAILABLE: "No Git repository found for this source control.",
  INVALID_SETTINGS: (reason: string) => `Invalid settings: ${reason}`,
  NOTHING_STAGED: "Nothing is staged. Stage the changes to commit in Source Control, then generate the message.",
  PUSH_DETACHED_HEAD: "Committed, but not pushed: no branch is checked out.",
  PUSH_FAILED: (gitError: string) => `Committed, but the push failed: ${gitError}`,
  PUSH_REMOTE_AMBIGUOUS: (remoteNames: string) =>
    `Committed, but not pushed: the branch has no upstream and none of the remotes (${remoteNames}) is origin. Publish the branch from Source Control.`,
  SOURCE_CONTROL_ROOT_NOT_FOUND: "This source control has no root folder."
} as const;
