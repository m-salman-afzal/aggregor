export const AGENT_API = {
  // The read routes' bad input: a query that doesn't decode, or a value its controller's request DTO rejects.
  INVALID_ARGUMENT_ERROR_TAGS: ["InvalidVsCodeArgumentError", "SchemaError"],
  // Set in every agent's and folder shell's tmux session, so an agent of the F5 build reaches its own socket.
  SOCKET_ENVIRONMENT_VARIABLE: "AGGREGOR_API_SOCKET",
  SOCKET_FILE_MODE: 0o600,
  SOCKET_FILE_NAME: "api.sock"
} as const;

export const AGENT_API_ROUTES = {
  AGENTS: "/agents",
  ARCHIVE: "/archive",
  COMMAND: "/commands/:commandId",
  COMMANDS: "/commands",
  PROJECT_BRANCHES: "/projects/branches",
  PROJECT_IMPORTABLE_SESSIONS: "/projects/importable-sessions",
  PROJECT_LEFTOVERS: "/projects/leftovers",
  PROJECT_SESSIONS: "/projects/sessions",
  PROJECTS: "/projects",
  REVIEW_COMMENTS: "/review-comments",
  SESSION_PROCESSES: "/sessions/processes",
  SESSION_PULL_REQUESTS: "/sessions/pull-requests",
  SETTINGS: "/settings",
  SKILLS: "/skills"
} as const;

export const AGENT_API_STATUSES = {
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  UNPROCESSABLE_CONTENT: 422
} as const;

export const AGENT_API_ERRORS = {
  COMMAND_FAILED: "CommandFailed",
  COMMAND_NOT_FOUND: "CommandNotFound",
  INVALID_ARGUMENTS: "InvalidArguments",
  NO_SUCH_COMMAND: (commandId: string) => `No command ${commandId} is registered.`,
  READ_FAILED: "ReadFailed"
} as const;
