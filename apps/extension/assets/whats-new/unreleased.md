# The next release

## Session and project menus, regrouped

A session's … menu now opens on Rename and Session ID side by side and ends on one row of buttons: Move Up, Move Down,
Stop Agent and Remove. A project's menu ends on the same row.

![A session's menu and a project's menu, each ending on a row of icon buttons](clips/row-menus.webp)

## New Session and Add Project moved into the list's menu

The Sessions list's header now holds only the Settings gear. New Session… and Add Project lead its … menu, and each
project's row keeps its own + button.

![The Sessions list's menu, led by New Session and Add Project](clips/list-menu.webp)

## Clean up worktrees from any git project

Every git project's row now shows the broom button, not only when a red dot marked leftovers. Its dialog lists the
leftovers at once, then checks origin for merged branches.

![The broom button on a project's row opening the cleanup dialog, which checks origin and adds a merged branch](clips/clean-up-worktrees.webp)

## Comments waiting to be sent pulse

The review comments count on a session's row now pulses in the accent colour while comments wait. Click it to send them
to that session's agent.

![The review comments count pulsing on a session's row](clips/review-comments-pulse.webp)

## New worktrees start from origin's latest

A new worktree started from a branch now fetches that branch from origin first, so work begins on its latest commits.
Unpushed local commits are kept, and a fetch that fails starts from this machine's copy with a warning.

## Click a desktop notification to open its session

Desktop notifications now come from VS Code itself, and clicking one opens its session and brings its window forward. A
window whose Sessions view was never shown shows the alert inside VS Code instead.
