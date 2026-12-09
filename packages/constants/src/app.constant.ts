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

export const APP_ERRORS = {
  INVALID_COMMAND_ARGUMENTS: (commandId: string) => `${commandId} got unexpected arguments.`
} as const;
