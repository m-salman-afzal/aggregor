export const WHATS_NEW_COMMANDS = {
  MARK_SEEN: "aggregorApp.markWhatsNewSeen",
  OPEN_APP_UPDATE: "aggregorApp.openAppUpdate",
  SHOW: "aggregorApp.showWhatsNew"
} as const;

export const WHATS_NEW_LABELS = {
  CLOSE: "Got it",
  MENU: "What's New",
  NEXT: "Next",
  PREVIOUS: "Previous",
  TITLE: "What's New in Aggregor",
  UNRELEASED: "Coming in the next release",
  UPDATE_AVAILABLE: "A new version of Aggregor is available",
  VERSION: (version: string) => `New in ${version}`
} as const;

export const WHATS_NEW_ERRORS = {
  SEEN_VERSION_NOT_SAVED: "Could not record that What's New was seen, so it may show again when a window starts."
} as const;

// The release notes ship in the extension: <version>.md each, the next release's in unreleased.md, and clips/.
export const WHATS_NEW_FILES = {
  CLIPS_FOLDER: "clips",
  NOTES_EXTENSION: ".md",
  NOTES_FOLDER: ["assets", "whats-new"],
  RELEASED_NOTES_FILE_NAME: /^\d+(?:\.\d+)*\.md$/u,
  SEEN_VERSION_FILE_NAME: "whats-new-seen-version",
  UNRELEASED_NOTES_FILE_NAME: "unreleased.md"
} as const;

// A note's `## Title` starts an item, its text is the description, and a `![alt](clip.webp)` line its clip.
export const WHATS_NEW_MARKDOWN = {
  CLIP_LINE: /^!\[[^\]]*\]\((?<clipFileName>[^)\s]+)\)$/u,
  ITEM_HEADING: /^##[ \t]+/mu,
  LINE_BREAK: /\r?\n/u
} as const;

// The Marketplace's public extension query, the source VS Code installs updates from.
export const APP_RELEASES = {
  CHECK_INTERVAL: "1 hour",
  OPEN_EXTENSION_COMMAND: "extension.open",
  QUERY_ACCEPT_HEADER: "application/json;api-version=3.0-preview.1",
  // Filter type 7 is the extension's id; flags 513 ask for its versions, the latest of each platform.
  QUERY_BODY: (extensionId: string) =>
    `{"filters":[{"criteria":[{"filterType":7,"value":"${extensionId}"}],"pageSize":1}],"flags":513}`,
  QUERY_URL: "https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery"
} as const;
