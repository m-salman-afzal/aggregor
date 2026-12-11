# Required tools

## Missing tmux installs with one command, through the system's package manager

- **Problem:** a session needs tmux 3.2 or newer. A user without it had to find its install page and install it by hand.
- **Decision:** when the window starts, Aggregor checks tmux. If it is missing, or too old, one information notification
  says so and what it is for, with the command that installs it from the first package manager on `PATH`
  (`brew install tmux`, `sudo apt-get install -y tmux`, `dnf`, `pacman`, `zypper`, `apk`); its **Install** runs that
  command in a terminal, where sudo asks for the password. A start that fails for want of tmux offers the same
  **Install**. With no known package manager, the notice has a button for tmux's install page. Aggregor never ships or
  downloads it: tmux comes from `PATH`, installed the way the user installs everything else, and updated with it. M6
  still bundles tmux in the release VSIXs; until then, and for a local build after, this is how tmux arrives. The GitHub
  CLI is no longer required: pull requests come from GitHub's REST API, signed in through VS Code (see
  [pullRequests.md](pullRequests.md)).
- **Solution:** `RequiredToolsService` checks tmux with `ITmuxInfraService.checkTmuxVersion`, and picks the package
  manager with `IShellCommandInfraService.listInstalledCommands`; `TOOL_INSTALL_COMMANDS` in `requiredTools.constant.ts`
  holds each one's install prefix and package name. The command runs in the **Aggregor Setup** terminal
  (`ITerminalInfraService.openSetupTerminal`) through `sh -c` and waits for Enter so its output stays readable. Its
  close checks again, and notifies again while tmux is still missing. `RequiredToolsNoticesView` shows the notice. A
  distribution whose tmux package is older than 3.2, such as Debian 11's 3.1c, still leaves tmux too old after the
  install.
- **Alternatives considered:**
  - tmux and gh checked and installed together, one command and one sudo password for both (the earlier decision, while
    pull requests came from gh): gh is no longer needed.
  - Downloading a tool's release for the platform into the Aggregor folder, checked against its checksums: a tool
    Aggregor ships is one the user never installed or updates.
  - Only the install page: it leaves the user to find the command.
  - Installing through `pkexec` without a terminal: it is missing in WSL and over SSH, while a terminal's sudo works in
    both.
  - A banner in the Sessions webview instead of a notification: the notification shows even while the view is closed.
