# Aggregor

Run Claude Code, Codex, Antigravity, OpenCode, GitHub Copilot, or any agent CLI, side by side in VS Code. Each session
is the agent's own terminal UI in an editor tab, kept alive in tmux, and one view beside Chat shows them all: what each
is doing, which worktree it works in and its pull request.

![The Sessions view: a finished session, one working, one with a merged pull request and one waiting on a question](https://github.com/m-salman-afzal/aggregor/raw/main/apps/extension/media/sessions.png)

## What it does today

- **One view for every session**, in the secondary side bar beside Chat. Projects with their sessions; click one to
  bring up its tab. Each row shows a live status: working, waiting on you, finished, error or exited.
- **Any agent.** Claude Code, Codex, Antigravity, OpenCode and GitHub Copilot are built in; add any other CLI with
  `aggregorApp.agents`.
- **Worktrees.** Start a session in the project's root or in a git worktree on a branch of its own. The window follows
  the session in front, so Explorer and Source Control show its changes, and its row counts the files and lines it
  changed. A broom on the project cleans up leftover worktrees and branches.
- **Pull requests.** A session's row shows its branch's pull request, coloured open, draft, merged or closed, and lists
  every branch the session has worked on, each with its pull request and changed lines; click one to open it, or link a
  pull request to a session by hand. Sign in to GitHub in VS Code's Accounts menu, or with the notice's Sign In.
- **Tasks and processes.** A dropdown under each session's row lists its agent's tasks, such as Claude Code's sub-agents
  and background shells, and the processes its terminal and its folder's shell started.
- **Review comments.** Comment on lines in an editor or on either side of a diff; the session's row counts the pending
  comments, and a click pastes them into its agent as one prompt.
- **Sessions survive.** Agents run in tmux, so closing a tab, reloading or quitting VS Code doesn't stop them. Clicking
  a stopped session resumes its conversation.
- **Alerts.** A notification when a session out of view needs you or finishes, led by what it needs
  (`Approval: shop-web #1 | Allow git push?`), a system one when VS Code is in the background, and a badge counting the
  sessions waiting on you.
- **Import.** Bring a project's earlier Claude Code, Codex, OpenCode and Copilot conversations in as sessions.
- **Skills.** A Skills list shows the agent skills on your machine, the global ones and each project's, each once with
  the agents that load it; open one to browse its files.
- **Agents can drive it.** An `aggregor` skill lets your agents do what the sidebar does: start and manage sessions, add
  and configure projects, change settings and set VS Code up the way Aggregor is meant to look, over a local socket only
  you can reach. Install it from the Sessions view, or with
  `npx skills add m-salman-afzal/aggregor --skill aggregor -g`; Aggregor offers each update.
- **Aggregor's look.** Aggregor offers once to set VS Code up its way: the side bar on the right, the activity bar on
  top and a calmer window, listing each setting before it changes any. **Apply Aggregor's Look…** in the Sessions list's
  … menu applies it later.
- **What's New.** Each update opens a short carousel of what it brought, with a clip for each new thing, and a pulsing
  button in the Sessions list's header says when a newer version is published.
- **Commit messages.** A Source Control button writes the commit message for the staged diff, then commits and pushes
  it; a setting turns each of the two off.

### A session in its own worktree

![Starting a Claude Code session in a new worktree; its row then counts the lines it changed](https://github.com/m-salman-afzal/aggregor/raw/main/apps/extension/media/worktree-session.gif)

### Switching sessions

![Clicking through sessions: the window switches to each one's branch, and answering a question sets the agent working again](https://github.com/m-salman-afzal/aggregor/raw/main/apps/extension/media/switch-sessions.gif)

### Pick an agent

![The New session dialog listing Claude Code, Codex, Antigravity, OpenCode and GitHub Copilot](https://github.com/m-salman-afzal/aggregor/raw/main/apps/extension/media/new-session.png)

## Planned

- Create a pull request from a session.
- SSH: sessions on remote hosts, with live status.
- tmux bundled with the extension, so there is nothing to install.
- A tray icon listing sessions and their status, even while VS Code is closed.

## Requirements

- Linux or macOS. On Windows, open VS Code in WSL.
- tmux 3.2 or newer. When it is missing, Aggregor offers to install it.
- At least one agent CLI on your `PATH`.

## Get started

Open **Aggregor** in the secondary side bar, beside Chat, press **+** on a project, pick an agent and where it works,
and start.

The full roadmap is in [ROADMAP.md](ROADMAP.md), and problems go in
[issues](https://github.com/m-salman-afzal/aggregor/issues). To work on Aggregor, read [AGENTS.md](AGENTS.md).
