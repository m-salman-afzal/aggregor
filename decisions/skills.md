# Skills

## The Sessions view lists the agent skills on the machine, each once

- **Problem:** each agent CLI loads skills (folders holding a `SKILL.md`) from folders of its own, globally and in each
  project, and many of those folders are symlinks to one another (`~/.claude/skills/<skill>` into
  `~/.agents/skills/<skill>`), so the user can't see which skills exist and which agents load them.
- **Decision:** a third folding list, Skills, in the Sessions view, starting folded each time the view loads, unlike
  Sessions and Archive, which remember theirs, and stacked below the Archive: a Global group, then a group per listed
  project that has skills, each folding under its header and starting folded, as each skill's dropdown and its folders
  do. Each skill shows once, merged by its folder's real path, with its name and, in a project's group, the icons of the
  agents that load it, right-aligned (a global skill reaches nearly every agent, so its icons would only repeat);
  clicking it opens a dropdown of its folder's files as a tree, as a running session's dropdown shows its processes,
  where clicking a file, `SKILL.md` among them, opens it. One list beside Sessions and Archive keeps the skills where
  the user already looks, and merging by real path shows a symlinked skill as the one folder it is.
- **Solution:** each agent in the `aggregorApp.agents` setting says where it reads skills, in `skillFolders`: `global`
  folders (absolute, or under `~/`) and `project` folders (inside a project), so an agent the user adds can name its
  own. The built-in agents' defaults are taken from each agent's docs and source: Claude Code `~/.claude/skills` (and
  its `synced` folder) and `.claude/skills`; Codex `~/.agents/skills`, the older `~/.codex/skills`, `.agents/skills` and
  `.codex/skills`; OpenCode `~/.config/opencode/skills`, plus Claude's and `.agents`' folders, globally and in the
  project; Copilot `~/.copilot/skills`, `~/.agents/skills`, `.github/skills`, `.agents/skills` and `.claude/skills`;
  Antigravity `~/.gemini/config/skills`, `~/.gemini/antigravity-cli/skills`, `~/.gemini/skills`, `~/.agents/skills`,
  `.agents/skills` and `.agent/skills`. Limits: a folder moved by an environment variable (`CLAUDE_CONFIG_DIR`,
  `CODEX_HOME`, `COPILOT_HOME`, `XDG_CONFIG_HOME`) is only read once the setting names it, and project folders are read
  at the project's root only, while most agents also read the folders between the folder they start in and the repo
  root. `AgentRepository` reads `skillFolders` into the agent's `globalSkillFolders` and `projectSkillFolders`, and
  `SkillService.listSkills` hands the agents to `SkillInfraService`, which reads each folder once, however many agents
  read it, keeps each subfolder holding a `SKILL.md`, names the skill by its folder (the Agent Skills spec has a skill's
  `name` match its folder), and resolves the folder's real path and lists its files (leaving out `node_modules` and
  `.git` folders, and what can't be read) as paths relative to it; a missing folder holds nothing, and a skill that
  can't be read is left out with a debug log. `SkillService.listSkills` merges the folders by real path into
  `SkillListDto`. The webview asks for the list (`ListSkills`) each time the Skills list opens, and draws the
  `SkillsDrawn` answer; `aggregorApp.openSkill` opens a file the dropdown lists in an editor tab; the dropdown's tree is
  built in the webview from the relative paths, folders first. The agent API serves the same list at `GET /skills`.
  Showing a skill is all this list does: no delete, install or copy; Aggregor's own skill installs through the skills
  CLI (`decisions/agentApi.md`).
- **Alternatives considered:** reading a skill's files only when its dropdown opens, a message and an answer more for
  folders that hold a handful of files; one tree per agent, which shows a symlinked skill under every agent that reads
  it; a file watcher on the folders, a background job the user didn't ask for, when reading on open is enough; a table
  of skills in the database, when the files are the source of truth and a copy would only go stale; a row that opens its
  `SKILL.md` on click with a separate chevron for the files, and a second line with the skill's description, both
  dropped for a shorter, quieter row; the folder table as a constant (`SKILL_FOLDERS_BY_AGENT_ID`), which an agent the
  user adds couldn't join; reading each skill's frontmatter `name` and `description` with a hand-written parser, or the
  `yaml` package, when the list shows neither a name other than the folder's nor the description.

## A skill's row shows its version, or when the skills CLI last updated it

- **Problem:** the list shows which skills exist but not which version of each is installed, so the user can't tell an
  old copy from a new one, or whether an update took.
- **Decision:** a muted label after the skill's name, before the agent icons: `v1.2.0` when its `SKILL.md` names a
  version, or else the date the skills CLI last installed or updated it, with a tooltip saying which of the two it is.
  The skills CLI records no version, only a content hash and a date, and most skills name none in their frontmatter, so
  the version where the author gave one and the CLI's date otherwise is the most a row can say without a request.
- **Solution:** `SkillInfraService` reads each skill's version when it reads its folder: the first `version:` line in
  `SKILL.md`'s frontmatter (the text before its closing `---`), top-level or under `metadata`, digits and dots only, as
  the aggregor skill's own check already did; a version line in the body, such as a Compose file's, is never read.
  `readGlobalSkillUpdateDates` reads the CLI's global lock, `~/.agents/.skill-lock.json`, once per listing, and decodes
  each skill's `updatedAt`; a missing or unreadable lock gives no dates, with a debug log. `SkillService.listSkills`
  puts both on `SkillListItemDto` (`version`, `updatedAt`, "" when missing); a project's skills get no date, since the
  CLI's `skills-lock.json` in a project keeps none. The webview's `describeSkillVersion` picks the label and formats the
  date in the user's locale. The agent API's `GET /skills` carries the same two fields.
- **Alternatives considered:** the CLI's date only, the same for every skill, when a version the author wrote says more;
  the lock's `skillFolderHash` or `commit`, which tell copies apart but mean nothing to read; asking the skills CLI
  (`npx skills ls --json`), a process per listing that reports no version either; reading the whole frontmatter with a
  YAML parser, when one line is all the row needs; the version as a chip beside the agent icons, when it belongs to the
  name.
