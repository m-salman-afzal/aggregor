export const APP_NAME = "Aggregor App";

export const AGGREGOR_FOLDER = {
  DEFAULT_NAME: ".aggregor",
  ENVIRONMENT_VARIABLE: "AGGREGOR_HOME",
  MODE: 0o700
} as const;

export const SETTINGS_SECTION = "aggregorApp";

export const APP_COMMANDS = {
  OPEN_SETTINGS: "aggregorApp.openSettings"
} as const;

export const APP_LABELS = {
  CANCEL: "Cancel",
  OPEN_SETTINGS: "Open Settings"
} as const;

// Fatal has no VS Code log call of its own.
export const OUTPUT_CHANNEL_LOG_METHODS = {
  Debug: "debug",
  Error: "error",
  Fatal: "error",
  Info: "info",
  Trace: "trace",
  Warn: "warn"
} as const;

export const TRACE_GROUPS = {
  BACKGROUND_JOBS: "backgroundJobs",
  COMMANDS: "commands",
  SESSIONS_VIEW_DRAWING: "sessionsViewDrawing"
} as const;

export const TRACE_LOGGING = {
  FORCED_LINE: (logMethod: string, logLine: string) => `[${logMethod}] ${logLine}`,
  GROUP_ATTRIBUTE: "traceGroup",
  LINE_BREAK_PATTERN: /\s*\n\s*/gu,
  SETTING: "traceLogging",
  TYPE_MARKER_PREFIX: "~",
  VALUE_DEPTH: 3
} as const;

// A span with no group of its own takes its nearest ancestor's, and one with none at all is a background job.
export const TRACE_SPAN_OPTIONS = {
  COMMAND: {attributes: {[TRACE_LOGGING.GROUP_ATTRIBUTE]: TRACE_GROUPS.COMMANDS}, root: true},
  SESSIONS_VIEW_DRAWING: {attributes: {[TRACE_LOGGING.GROUP_ATTRIBUTE]: TRACE_GROUPS.SESSIONS_VIEW_DRAWING}}
} as const;

export const TRACE_LOGGING_SETTING_ID = `${SETTINGS_SECTION}.${TRACE_LOGGING.SETTING}`;

export const APP_ERRORS = {
  INVALID_COMMAND_ARGUMENTS: (commandId: string) => `${commandId} got unexpected arguments.`
} as const;
