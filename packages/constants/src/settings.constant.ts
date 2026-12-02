export const SETTINGS_COMMANDS = {
  UPDATE_SETTING: "aggregorApp.updateSetting"
} as const;

// The other Aggregor settings' keys sit with their features' constants.
export const SETTING_KEYS = {
  AUTO_COMMIT: "autoCommit",
  AUTO_PUSH: "autoPush",
  COMMIT_COMMAND: "commitCommand",
  NOTIFY_ON: "notifyOn",
  OPEN_PULL_REQUEST_IN: "openPullRequestIn",
  OPEN_SESSION_IN: "openSessionIn",
  PIN_SESSION_TABS: "pinSessionTabs",
  SESSION_MEMORY_LIMIT: "sessionMemoryLimit"
} as const;

export const SETTINGS_ERRORS = {
  SAVE_FAILED: (settingsSection: string, settingKey: string) =>
    `Could not save ${settingsSection}.${settingKey} in your user settings.`
} as const;

export const VSCODE_LOOK_COMMANDS = {
  APPLY: "aggregorApp.applyVsCodeLook"
} as const;

export const VSCODE_LOOK_LABELS = {
  APPLY: "Apply",
  APPLY_MENU: "Apply Aggregor's Look…",
  NOT_NOW: "Not now",
  OFFER_CONSEQUENCE:
    "Changes these settings in your VS Code user settings, and aligns the panel to the right. VS Code applies them without a reload.",
  OFFER_TITLE: "Set VS Code up the way Aggregor looks?",
  VALUE_CHANGE: (currentValue: string, lookValue: string) => `${currentValue} → ${lookValue}`
} as const;

// Aggregor offers its look while either layout setting differs; applying it changes every setting below.
export const VSCODE_LOOK = {
  LAYOUT_SETTING_IDS: ["workbench.sideBar.location", "workbench.activityBar.location"],
  SETTINGS: [
    {settingKey: "sideBar.location", settingsSection: "workbench", settingValue: "right"},
    {settingKey: "activityBar.location", settingsSection: "workbench", settingValue: "top"},
    {settingKey: "layoutControl.enabled", settingsSection: "workbench", settingValue: false},
    {settingKey: "view.alwaysShowHeaderActions", settingsSection: "workbench", settingValue: true},
    {settingKey: "menuBarVisibility", settingsSection: "window", settingValue: "compact"},
    {settingKey: "toolBarLocation", settingsSection: "debug", settingValue: "commandCenter"},
    {settingKey: "experimental.modernUI", settingsSection: "workbench", settingValue: true},
    {settingKey: "modernUIFrostedGlass", settingsSection: "workbench", settingValue: false},
    {settingKey: "reduceTransparency", settingsSection: "workbench", settingValue: "on"},
    {settingKey: "sizeCustomizations", settingsSection: "workbench", settingValue: {"panels.spacing": 8}},
    {settingKey: "startupEditor", settingsSection: "workbench", settingValue: "none"},
    {settingKey: "editor.empty.hint", settingsSection: "workbench", settingValue: "hidden"},
    {settingKey: "editor.enablePreview", settingsSection: "workbench", settingValue: false},
    {settingKey: "editor.highlightModifiedTabs", settingsSection: "workbench", settingValue: true},
    {settingKey: "editor.tabSizingFixedMaxWidth", settingsSection: "workbench", settingValue: 50},
    {settingKey: "minimap.enabled", settingsSection: "editor", settingValue: false},
    {settingKey: "stickyScroll.enabled", settingsSection: "editor", settingValue: false},
    {settingKey: "integrated.stickyScroll.enabled", settingsSection: "terminal", settingValue: false},
    {settingKey: "tree.indent", settingsSection: "workbench", settingValue: 15},
    {settingKey: "tree.renderIndentGuides", settingsSection: "workbench", settingValue: "none"},
    {settingKey: "tree.enableStickyScroll", settingsSection: "workbench", settingValue: false},
    {settingKey: "compactFolders", settingsSection: "explorer", settingValue: false}
  ]
} as const;
