# Settings

Aggregor's settings in VS Code's Settings editor, and the VS Code settings Aggregor offers to change.

## Settings are grouped by what they are about

- **Problem:** every setting sat in one flat list under Aggregor App, fourteen of them, with nothing in the Settings
  editor's sidebar to jump to one area.
- **Decision:** six groups, each named for what its settings are about: Sessions (`openSessionIn`, `pinSessionTabs`,
  `sessionMemoryLimit`), Agents (`agents`, `defaultAgent`, `skipAgentPicker`), Source Control (`commitCommand`,
  `autoCommit`, `autoPush`, `openPullRequestIn`), Notifications (`notifyOn`), Appearance (`fontSize`, `accentColor`) and
  Diagnostics (`traceLogging`). The keys stay as they are (`aggregorApp.autoCommit`): the groups come from the manifest
  alone, so nobody's `settings.json` changes.
- **Solution:** `contributes.configuration` in `apps/extension/package.json` is a list of categories, each with a
  `title` and its `properties`. VS Code lists the titles under Extensions › Aggregor App in the Settings editor's
  sidebar, in the order written, and draws each as a heading over its settings. Within a group VS Code sorts the
  settings by key. Open Settings searches `@ext:<extension id>`, and a search lists its results without headings, so
  there the groups show in the sidebar only, under Extensions.
- **Alternatives considered:** nested keys such as `aggregorApp.sourceControl.autoCommit`, which rename every key and
  add nothing to the sidebar; `openPullRequestIn` in a group of its own, one setting under a second git heading;
  `notifyOn` under Sessions, which hides the one setting that decides when Aggregor interrupts.

## Aggregor offers its VS Code look once, and applies it itself

- **Problem:** Aggregor reads best in VS Code set up a certain way (the side bar on the right, the activity bar on top,
  the panel aligned right, and a calmer chrome), and most users never learn that, since nothing in the window says so.
  Aggregor can't draw a hint inside an agent's TUI, which owns its terminal.
- **Decision:** the Sessions view offers the look once, in a dialog listing each setting it would change with its
  current and new value, with **Apply** and **Not now**, while the side bar or the activity bar sits elsewhere.
  Afterwards **Apply Aggregor's Look…** in the Sessions list's … menu opens the same dialog while the layout still
  differs. Apply runs `aggregorApp.applyVsCodeLook`, which writes each setting through VS Code and aligns the panel to
  the right, which no setting does; the agent skill runs the same command, so the list lives once, in code.
- **Solution:** `VSCODE_LOOK` in `@pkg/constants`' `settings.constant.ts` lists the settings, each by section, key and
  value, and names the two layout settings that decide the offer. `SettingsService.readVsCodeLook` reads each through
  `ISettingsConfig.readVsCodeSettingValue` and keeps those that differ (`Equal.equals`); a setting this VS Code doesn't
  register is left out, since VS Code refuses to save it. `SettingsService.applyVsCodeLook` saves each through
  `saveUserSetting`, then `IWorkspaceInfraService.alignPanelRight` runs `workbench.action.alignPanelRight`, best effort,
  and the command returns each change with its previous value. The Sessions view draws the look in `VsCodeLookDrawn` on
  every draw and again when one of its settings changes; the webview offers it after the agent skill's offer and keeps
  whether it offered in its saved state. Themes, icon themes and fonts stay out: they need extensions or fonts the user
  may not have.
- **Alternatives considered:**
  - The skill listing the settings for the agent to write into `settings.json` itself, after showing the user the
    current values, with the user running **Set Panel Alignment to Right**: a button can't count on an agent being
    installed or running, and the list lived in the skill's text with nothing to read it from code.
  - Apply starting a session that hands the agent "set up VS Code's look": it needs the skill, starts an agent to edit
    settings, and still asks the user again inside the TUI.
  - A notification at startup, easy to miss and a nag; a What's New entry, which reaches only users who update; a hint
    over the agent's terminal through tmux, which can't share the TUI's screen cleanly.
  - An undo: the dialog shows the old values before anything is written, and the command returns them.
