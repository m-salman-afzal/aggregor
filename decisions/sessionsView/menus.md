# Menus and buttons

The Sessions view's buttons and menus, on its lists and its rows, and the questions commands ask.

## The view's title bar is empty; its buttons sit on the Sessions list's header

- **Problem:** VS Code's title bar held New Session…, Add Project, Open Settings and a … menu whose items were text with
  glyphs, apart from the webview's lists and their icons.
- **Decision:** the manifest gives the view no title actions; the Sessions list's header in the webview holds Open
  Settings as a button, always shown, then its … menu: New Session… and Add Project, then Stop All Agents and Archive
  All Sessions, then What's New. VS Code still draws the view's name above. One place for a list's actions, drawn like
  every row, and a header that holds one button: a session is mostly started from its project's own New Session button,
  and a project is added rarely.
- **Solution:** `LIST_INLINE_ACTIONS` and `LIST_ACTION_GROUPS` in the webview's `sessions.constant.ts`. Open Settings
  (`aggregorApp.openSettings`) opens the Settings editor at `@ext:<extension id>`; `AppController` registers it and
  calls `VscodeUtils`'s `openAggregorSettingsInSettingsEditor` in `@pkg/vscode`, with `AppErrorMessage`, since it reads
  and writes no data.
- **Alternatives considered:** New Session… and Add Project as header buttons beside Open Settings, the decision before
  this one; a toolbar of its own at the webview's top, a row that holds nothing else; keeping VS Code's title actions,
  with their glyphs and apart from the lists; a controller and a settings service for Open Settings, so every command
  takes the same path.

## The webview asks the user, and the extension takes complete requests

- **Problem:** a question, a rename or a pick asked in VS Code's quick pick, at the window's top centre, while the
  action that needed it started in the side bar; the eye has to jump there and back, which tires.
- **Decision:** the webview asks before it sends a request, as a web app's front end does before it calls its API, and
  the request it sends carries every answer, so no use case waits on a person. Every question, text and pick (a
  confirmation, Rename, the project and agent pickers) shows as a dialog in the Sessions view, over its lists, which
  blur behind it. Each opens with an icon for what it asks. A pick lists its choices as rows to click, each with its
  icon, its name over its description, a badge where it has one (the default agent's), and a second action where it has
  one, drawn as an icon button (an agent's star, Set as Default). A question says what its answer does, then offers
  Cancel and the answer as buttons; an answer that destroys something or cuts it short is red under a warning icon, and
  Cancel takes the focus, so Enter is the safe key. A text opens with its input focused and its text selected. Cancel,
  Escape and a click outside cancel. A dialog that closes hands the focus back to the button that asked only while the
  view still has it, so the tab a new session opens keeps the keyboard. The folder picker for Add Project stays VS
  Code's, the system's own dialog, which a webview can't open, so `addProject` still asks for the folders through
  `IUserInputPromptInfraService`, its one method.
- **Solution:**
  - The view sends the webview what it decides from: each session row's `isAgentRunning` and its status (working or
    blocked is a turn in progress, `TURN_RUNNING_STATUSES`), and the installed agents (`AgentsDrawn`: each
    `AgentListItemDto` with its icon's webview URI, and `aggregorApp.skipAgentPicker`, which the view reads itself),
    again whenever an agent setting changes.
  - `rowActions.utils.ts` runs a row action: New Session opens one dialog with the choices left to make (Add Project
    first when there is none; see `sessions/worktrees.md`); Rename asks for the name; Remove asks while the agent runs;
    a stop asks only when it cuts a turn short. Each sends a complete request:
    `createSession {projectPath, agentId, workingTree}` (no agent: the default, or the only one installed),
    `renameSession {sessionId, customName}`, `setDefaultAgent {agentId}` for the star.
  - Each user input carries what its answer does; the store keeps the one that is open, and the dialog closes before
    running the answer, so an answer may open the next one. The webview draws it with shadcn's dialog and input on Base
    UI (`userInputDialog/`).
  - Every action still re-reads what it acts on and ends quietly when it no longer applies.
  - Base UI returns the focus once the dialog has faded out, 200ms after the answer, by when a new session's tab has
    taken it: the focus went back to the row's New Session button and the keys typed for the agent pressed it. The
    dialog's `finalFocus` is `shouldReturnFocus`, which asks `document.hasFocus()` at that moment.
- **Alternatives considered:** VS Code's quick pick and input box, as before; modal warnings, a system dialog outside
  the window; a notification with buttons, which can be missed. The use case asking mid-task through
  `IUserInputPromptInfraService`, built first: its infrastructure ran a command the view registered, which kept the one
  prompt waiting and resolved with the webview's answer, so the command span waited on the user, a new prompt cancelled
  the last, and five cancel errors ran through the use cases; a prompt desk in infrastructure that the view watched, or
  the view implementing the port, which kept the waiting and only moved it. Infrastructure posting to the webview
  itself, which would make it import the view; a question's answers as rows like a pick's, built first, which read as a
  list rather than a confirmation; Set as Default as a text button, which cut an agent's name short in a narrow view.
  Never returning the focus after an answer, agreed first, which loses a keyboard user's place after Rename and every
  other answer that opens no tab.

## Menu items have icons

- **Problem:** menu items that are text only are hard to tell apart at a glance.
- **Decision:** every item in the webview's menus draws a lucide icon before its label (`ROW_ACTIONS`), muted until the
  item is highlighted; Remove and Remove Project are red.
- **Alternatives considered:** a Unicode glyph and an em space at the start of each manifest title (∧ Move Up, ⤓
  Archive), which VS Code's text-only menus needed while the rows were a tree; codicons, which VS Code drops from menu
  items; emoji, drawn in colour and wider than the rest.

## A row has buttons, a … menu, and the same menu on right-click

- **Problem:** the webview's rows had no actions after the tree's menus went, so Archive, Move Up and Down, Stop Agent,
  Rename, Remove and New Session in a project could be reached from no row; the menu that came back was a long column of
  items, the everyday ones mixed in with the git ones.
- **Decision:** a session's and a project's row shows its buttons and a … button over its end while it is hovered or
  focused, or while its menu is open; a session's sit over its first line's end, so its second line stays in view.
  Right-clicking a row opens the same menu. A session's button is Archive, or Unarchive in the Archive; a project in the
  Sessions list has + for New Session. A list's header shows its buttons always. A session's menu opens on one row of
  Rename and Session ID (which copies it) side by side, each with its label, short so the menu stays narrow; then, each
  set apart by a separator, its pull request items, its branch and worktree items (Rename Branch…, Change Working Tree…,
  Unlink Worktree) and Discard Comments; and ends on one row of icon buttons: Move Up, Move Down, Stop Agent and Remove.
  A project's menu in the Sessions list holds Project Settings… and Import Sessions…, then Archive Sessions, and ends on
  the same row: Move Up, Move Down, Stop Agents and Remove Project. An icon button names itself in the tooltip VS Code's
  webview draws for its `title`. A button in that row that doesn't apply (no way to move, no agent running, sessions
  still loading, a project from the workspace's folders) shows disabled rather than gone, so each keeps its place and
  Remove is always in the corner; a disabled one shows no tooltip. Remove and Remove Project stay red. A menu keeps no
  room for a scrollbar until it scrolls, so its separators reach both edges and its sides match. Each runs its command
  on the row's session id or project path. The buttons sit over the row's end on the hover colour, so showing them
  changes no row's size, and a right-click is what the tree offered.
- **Solution:** shadcn's dropdown and context menus on Base UI, in `@pkg/ui`; Base UI builds its context menu from its
  menu's parts, so `actionMenuItems.tsx` draws the items for both, each through `actionMenuItem.tsx`. The webview picks
  the items from the row's DTO (`sessionRow.utils.ts`, `projectGroup.utils.ts`); every item is a `ROW_ACTIONS` constant
  with its command, label and lucide icon, and the items made for a row of buttons name it (`menuLayout`): a group whose
  items all name the same one draws as that row (`MENU_GROUP_LAYOUTS`), any other as a list. `markActionAvailability`
  marks a button that doesn't apply as `isDisabled`. `rowActions.constant.ts` holds the three ways the buttons sit
  (always shown, over the row's end, over a session's first line's end, which `RowActions` takes as
  `isActionBarOnTitleLine`) and each layout's classes. Keyboard access beyond Tab and the menus' own keys comes with
  drag and drop.
- **Alternatives considered:** the menu as the tree's groups, a column of up to ten items with Move as one row of two
  arrows, the decision before this one; a labelled row for the icon buttons too, which doesn't fit four labels; hiding a
  button that doesn't apply, as the menu did, which moves the rest under the pointer; shadcn's Tooltip on Base UI,
  styled and immediate, a component more for what `title` already shows; the icon row on the session's menu only;
  Discard Comments in the icon row, a destructive action without its label; Move Up and Move Down as two menu items,
  which took two rows for one idea; the buttons in line after the row's text, which grew the row while hovered; buttons
  always shown, which crowd every row; a session's buttons over both its lines, which hid its second line's end; Archive
  inside the … menu, a click more for the commonest action; the menus' items sent by the host, which would move the
  view's drawing into the extension.

## Copy Session ID copies the agent's own id for the conversation, in the webview

- **Problem:** resuming a session outside Aggregor, or finding it in the agent's history, needs the id the agent knows
  it by, which no row showed.
- **Decision:** a session's … menu has Session ID, which copies it (Copy Session ID to a screen reader), and its row's
  tooltip ends with `Session ID: ‹id›`. The id is the agent's resume argument that names the conversation, filled in:
  Aggregor's id for Claude Code and Copilot, `ses_‹id›` for OpenCode, and Codex's own id once it has shown one. The
  webview copies it itself, since copying asks nothing of the extension, and shows the id in a text field to copy by
  hand when the clipboard refuses.
- **Solution:** `getAgentConversationId` in `session.domainService.ts` fills in the first resume argument holding
  `${sessionId}` or `${agentSessionId}`; the session list item carries it as `agentConversationId`, absent while Codex
  hasn't shown its id or for an agent that resumes without one (Antigravity's `-c`), which also hides the item.
  `WEBVIEW_ACTIONS` names the actions the webview runs without the host, beside the host commands in `ROW_ACTIONS`.
- **Alternatives considered:** Aggregor's own session id, which means nothing to Codex or OpenCode; a host command that
  writes VS Code's clipboard, a round trip for what the page can do.

## Only Send Comments to Session is in the Command Palette

- **Problem:** the Command Palette listed New Session..., Add Project, New Terminal in Project..., Open Settings and the
  commit message's command, each needing its own way to ask for a project once the webview took over the questions.
- **Decision:** the webview is how Aggregor is used, so the manifest contributes only the commands VS Code's own menus
  need, hidden from the Command Palette: Generate Commit Message, for its Source Control button, and the review
  comments' buttons (see `decisions/review.md`). Send Comments to Session alone is listed there, with a keybinding
  (Ctrl+K Ctrl+Alt+Enter): it is run from a code file, where no row of the webview is at hand, and it asks nothing.
  Every other command is registered without a contribution and runs only from the webview or a notification. New
  Terminal in Project moved from the terminal panel's title to the project's row, which knows its project (see "A
  project has one terminal, opened from its row" in `decisions/projects/workspace.md`). The commands come back to the
  palette when they are missed.
- **Alternatives considered:** no command in the palette at all, which held until a command had to run from a code file;
  the palette commands opening the webview's dialogs by a message; VS Code's quick pick for them, a second UI for one
  flow; the terminal panel's project button back with Aggregor's icon, turned down again once the row's terminal button
  opened each project's terminal.
