export const GITHUB_COMMANDS = {
  LINK_SESSION_PULL_REQUEST: "aggregorApp.linkSessionPullRequest",
  OPEN_SESSION_PULL_REQUEST: "aggregorApp.openSessionPullRequest",
  SIGN_IN: "aggregorApp.signInToGitHub",
  UNLINK_SESSION_PULL_REQUEST: "aggregorApp.unlinkSessionPullRequest"
} as const;

export const GITHUB_API = {
  ALL_STATES: "all",
  API_VERSION: "2026-03-10",
  API_VERSION_HEADER: "X-GitHub-Api-Version",
  AUTHENTICATION_PROVIDER_ID: "github",
  AUTHENTICATION_SCOPES: ["repo"],
  BASE_URL: "https://api.github.com",
  CLOSED_STATE: "closed",
  FIRST_RETRY_DELAY: "500 millis",
  GIT_PROXY_SETTING: "http.proxy",
  HTTP_PROXY_PROTOCOLS: ["http:", "https:"],
  LIST_PULL_REQUESTS_ROUTE: "GET /repos/{owner}/{repo}/pulls",
  LISTED_PULL_REQUEST_LIMIT: 100,
  LOOKUP_CONCURRENCY: 4,
  // A stuck network or proxy would hold a lookup without end; it gives up and frees its slot.
  LOOKUP_TIMEOUT: "15 seconds",
  NOT_FOUND_STATUS: 404,
  OPEN_STATE: "open",
  ORIGIN_REMOTE_NAME: "origin",
  // One per git proxy the projects use.
  PROXY_DISPATCHER_CACHE_CAPACITY: 100,
  PULL_REQUEST_ROUTE: "GET /repos/{owner}/{repo}/pulls/{pull_number}",
  REFRESH_INTERVAL_MS: 30_000,
  REMOTE_URL_SETTINGS: "^remote\\.(upstream|origin)\\.url$",
  REPOSITORY_REMOTE_URL:
    /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)(?<owner>[^/]+)\/(?<repository>[^/]+?)(?:\.git)?\/?$/u,
  REPOSITORY_URL: (owner: string, repository: string) => `https://github.com/${owner}/${repository}`,
  RETRY_COUNT: 2,
  SERVER_ERROR_STATUS: 500,
  SOCKS_PROXY_PROTOCOL: "socks5:",
  SOCKS_PROXY_PROTOCOLS: ["socks:", "socks5:", "socks5h:"],
  UNAUTHORIZED_STATUS: 401,
  UNNAMED_PROXY_PROTOCOL: "http://",
  UPSTREAM_REMOTE_NAME: "upstream"
} as const;

export const GITHUB_LOOKUP_PROBLEMS = {
  NO_GITHUB_REMOTE: "the project has no git remote on github.com",
  REPOSITORY_NOT_FOUND: "GitHub shows the signed-in account no repository at the project's git remote",
  REQUEST_FAILED: (responseStatus: number, gitHubMessage: string) =>
    `GitHub answered ${responseStatus}: ${gitHubMessage}`,
  SIGNED_OUT: "Aggregor isn't signed in to GitHub",
  UNSUPPORTED_PROXY: (proxyUrl: string) => `git's http.proxy ${proxyUrl} is neither an HTTP nor a SOCKS5 proxy`
} as const;

export const PULL_REQUEST_REFERENCE_TAGS = {
  BRANCH_NAME: "BranchName",
  PULL_REQUEST_NUMBER: "PullRequestNumber"
} as const;

export const PULL_REQUEST_LIST_PROBLEMS = {
  FAILED: "failed",
  SIGNED_OUT: "signedOut"
} as const;

export const PULL_REQUEST_OPEN_PLACES = {
  BROWSER: "browser",
  VS_CODE: "vscode"
} as const;

// The GitHub Pull Requests extension's own link, since 0.122.0; it takes only github.com pull requests.
export const GITHUB_PULL_REQUESTS_EXTENSION = {
  ID: "GitHub.vscode-pull-request-github",
  OPEN_PULL_REQUEST_PATH: "/open-pull-request-webview",
  PULL_REQUEST_URL_PARAMETER: "uri"
} as const;

export const GITHUB_LABELS = {
  LINK: "Link",
  LINK_PULL_REQUEST: (displayName: string) => `Link a pull request to "${displayName}"`,
  LISTING: "Listing the repository's pull requests…",
  NONE_LISTED: "GitHub has no pull requests in this repository.",
  OPEN: "Open",
  OPEN_PULL_REQUEST: (displayName: string) => `Open a pull request of "${displayName}"`,
  PULL_REQUEST_OPTION: (pullRequestNumber: number, pullRequestTitle: string) =>
    `#${pullRequestNumber} ${pullRequestTitle}`,
  PULL_REQUEST_SECTION: "Pull request",
  SIGN_IN: "Sign In"
} as const;

export const PULL_REQUEST_LIST_NOTICES = {
  failed:
    "Aggregor couldn't list this repository's pull requests: the project has no git remote on github.com, or GitHub didn't answer.",
  signedOut: "Aggregor isn't signed in to GitHub. Sign in from the Accounts menu, then try again."
} as const;

export const GITHUB_NOTICES = {
  SIGNED_OUT:
    "Aggregor reads each session's pull request from GitHub, and isn't signed in. Sign In asks VS Code to sign in to GitHub."
} as const;

export const GITHUB_ERRORS = {
  PULL_REQUEST_LOOKUP_FAILED: (lookupProblem: string) =>
    `Aggregor couldn't check for this branch's pull request: ${lookupProblem}`,
  PULL_REQUEST_NOT_FOUND: "This session's branch has no pull request."
} as const;
