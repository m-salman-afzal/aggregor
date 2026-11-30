import {execFileSync} from "node:child_process";
import {existsSync, readFileSync} from "node:fs";

import {defineConfig} from "bumpp";

const WHATS_NEW_FOLDER = "apps/extension/assets/whats-new";
const UNRELEASED_NOTES_PATH = `${WHATS_NEW_FOLDER}/unreleased.md`;
const NOTES_ITEM_PATTERN = /^##[ \t]+\S/mu;

// Checked as the config loads, before a version is picked or a file changes, so a release always has its notes.
if (!existsSync(UNRELEASED_NOTES_PATH) || !NOTES_ITEM_PATTERN.test(readFileSync(UNRELEASED_NOTES_PATH, "utf8")))
  throw new Error(`Write the release's What's New notes in ${UNRELEASED_NOTES_PATH}, with a "## " item each, first.`);

export default defineConfig({
  commit: "chore(release): bump version to {version}",
  // The next release's notes take its version's name, and the bump commit carries the rename.
  execute: (bumpOperation) => {
    const versionNotesPath = `${WHATS_NEW_FOLDER}/${bumpOperation.state.newVersion}.md`;
    execFileSync("git", ["mv", UNRELEASED_NOTES_PATH, versionNotesPath]);
    bumpOperation.update({
      updatedFiles: [...bumpOperation.state.updatedFiles, UNRELEASED_NOTES_PATH, versionNotesPath]
    });
  },
  files: ["apps/extension/package.json", "package.json", "skills/aggregor/SKILL.md"],
  pr: {base: "dev", body: "Bumps the extension from {oldVersion} to {version}.", branch: "chore/bump-v{version}"},
  printCommits: false,
  tag: false
});
