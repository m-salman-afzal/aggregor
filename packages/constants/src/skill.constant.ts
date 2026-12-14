export const SKILL_COMMANDS = {
  OPEN: "aggregorApp.openSkill"
} as const;

export const SKILL_LABELS = {
  CLI_UPDATED_TOOLTIP: (updatedDateText: string) =>
    `Its SKILL.md names no version: the skills CLI last installed or updated it on ${updatedDateText}.`,
  EMPTY: "No agent skills found in the agents' global folders or in the listed projects.",
  GLOBAL_GROUP: "Global",
  LOADING: "Looking through each agent's skill folders…",
  TITLE: "Skills",
  VERSION: (skillVersion: string) => `v${skillVersion}`,
  VERSION_TOOLTIP: (skillVersion: string) => `Version ${skillVersion}, from its SKILL.md.`
} as const;

export const SKILL_ERRORS = {
  OPEN_FAILED: (skillFilePath: string) => `Could not open ${skillFilePath}.`
} as const;

export const SKILL_FILE = {
  FILE_ENTRY_TYPE: "File",
  FILE_NAME: "SKILL.md",
  FOLDER_ENTRY_TYPE: "Directory",
  FRONTMATTER_END: "\n---",
  HOME_FOLDER_PREFIX: "~/",
  // The skills CLI keeps no dates in a project's skills-lock.json, only in its global lock.
  LOCK_FILE_PATH: ".agents/.skill-lock.json",
  SKIPPED_FOLDER_NAMES: [".git", "node_modules"],
  UNREADABLE_ENTRY_TYPE: "Unreadable",
  // A top-level `version` or one under `metadata`, read from the frontmatter only.
  VERSION_LINE: /^\s*version:\s*["']?(?<version>\d+(?:\.\d+)*)["']?\s*$/mu
} as const;

export const AGENT_SKILL_COMMANDS = {
  INSTALL: "aggregorApp.installAgentSkill",
  UPDATE: "aggregorApp.updateAgentSkill"
} as const;

export const AGENT_SKILL_LABELS = {
  INSTALL: "Install",
  INSTALL_MENU: "Install Agent Skill",
  INSTALL_OFFER_CONSEQUENCE:
    "Your agents can then manage sessions, projects and Aggregor's settings for you. Runs `npx skills add` in a terminal, which adds the aggregor skill for the agents it finds.",
  INSTALL_OFFER_TITLE: "Let your agents manage Aggregor?",
  NOT_NOW: "Not now",
  UPDATE: "Update"
} as const;

export const AGENT_SKILL_NOTICES = {
  OUTDATED: (appVersion: string) =>
    `The aggregor skill your agents use is older than Aggregor ${appVersion}. Update runs \`npx skills update\` in a terminal.`
} as const;

export const AGENT_SKILL_ERRORS = {
  NPX_UNAVAILABLE: "The agent skill is installed with npx, which comes with Node.js: install Node.js, then try again."
} as const;

// The skills CLI reads the skill from the repo's default branch, which only moves on a release.
export const AGENT_SKILL = {
  INSTALL_COMMAND_LINE: "npx skills add m-salman-afzal/aggregor --skill aggregor --global --yes",
  NAME: "aggregor",
  NPX_COMMAND: "npx",
  UPDATE_COMMAND_LINE: "npx skills update aggregor --global --yes"
} as const;
