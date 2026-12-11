# Review comments

Commenting on code lines, and sending the comments to a session's agent.

## A comment is a VS Code comment thread

- **Problem:** telling an agent what to change in its work meant copying a path, its line numbers and a remark into the
  agent's prompt, once per remark. Orca, Conductor and Warp let the user comment on a diff's lines and send the batch.
- **Decision:** VS Code's Comments API (`comments.createCommentController`), with no UI of our own: the `+` beside a
  line, in an editor and on both sides of a diff, a range by dragging it, the thread's box, the Comments panel that
  lists every thread and, in an editor, Add Comment on Current Selection (Ctrl+K Ctrl+Alt+C) are VS Code's. A `file:`
  document takes comments, which covers a file and the changed side of its diff, and so does a `git:` document, the
  other side (see "A comment on another version of a file names the version and quotes its lines").
- **Solution:** `ReviewCommentsView` (`presentation/views/reviewComments/`) owns the comment controller and draws one
  thread per `ReviewCommentDto`: every pending comment when the window starts, then each change
  `ReviewCommentService.watchReviewCommentChanges` streams, so a comment added, edited, deleted or sent in any window
  shows in all of them. The buttons are the manifest's `comments/*` menus: Add Comment on a draft, Edit and Delete on a
  comment, Save and Cancel while editing, and Send Comments to Session on a thread's title bar. Save, Delete and Send
  run `ReviewCommentController`'s commands with what VS Code hands them: a comment carries its `reviewCommentId`, and
  Send needs nothing. The view registers the commands that need VS Code's own objects and runs the controller's with a
  complete request, as the Sessions view does for its webview: Add Comment, which reads the draft's file and lines and
  then disposes VS Code's draft thread; and Edit and Cancel, which only switch a comment between reading and editing.
- **Alternatives considered:**
  - A list in the Sessions webview, or decorations of our own: both rebuild what the Comments API ships.
  - Comments on the agent's reply: the reply is a terminal's text, and no stable API reads a terminal's selection or
    puts a comment there. T3 Code turned the same feature down as "copy and paste already covers this". Opening the
    reply from the agent's transcript as a read-only document, where the same thread works, is the way if it is wanted.
  - The controller taking every button's command: nothing below the view may touch VS Code's draft thread or a comment's
    editing mode, and a controller only decodes its input and calls one service.

## A comment on another version of a file names the version and quotes its lines

- **Problem:** a diff's left side shows the file as it was, in HEAD or the index, and a remark about a line that was
  removed or changed belongs there, but only the right side took comments. The left side's line numbers are the old
  version's, so `cite:` with a path and lines alone would point the agent at other code in the file it reads.
- **Decision:** a `git:` document, the Git extension's document for a file as in HEAD, the index or a commit, takes
  comments as a `file:` one does. Such a comment is sent with its version named after the lines and the commented lines
  quoted under them, so the agent reads the code the remark is about without opening the old version, and knows the line
  numbers are that version's:

  ```text
  cite: apps/extension/src/application/services/session.service.ts:374-375 (as in the index)
  > if (session.lifecycle === SESSION_LIFECYCLES.ARCHIVED) return;
  > yield* stopSessionAgent(session);
  why did this guard go?
  ```

  The version is named, not the side: the same document is the left side of a file's changes and the right side of its
  staged changes. The view works the name out when the comment is added, since it alone sees VS Code's documents, and
  hands it over with the request, as it does a thread's moved lines; nothing below the view knows the form of the Git
  extension's URI.

- **Solution:** three nullable columns on `reviewComments`, set together and only for such a comment, in the
  `add_review_comment_file_version` migration: `fileVersionDocumentUri`, the document's URI as VS Code gave it,
  `fileVersionName` and `fileVersionLinesText`. `ReviewCommentsView` offers the `+` on `file:` and `git:` documents; on
  Add Comment for a `git:` one it reads the name from the URI's query (`HEAD`; "the index" for the Git extension's `~`
  and empty reference; a commit's or branch's own reference; "another version" when the query doesn't decode) and the
  lines' text from the document, and draws the saved comment's thread on the stored URI.
  `ReviewCommentDomainService.formatReviewPromptBlock` adds the name and the quoted lines. `filePath` is still the
  file's path, so the comment counts and is sent with its session's folder. Its limits: the thread shows only on that
  document, so one made on a file's changes shows whenever those changes are open, and one made on a commit's diff only
  in that commit's diff; the document can't be edited, so the thread's lines are never moved, and once HEAD or the index
  moves the thread sits on the same line numbers of the new text, while the quoted lines keep what the comment was
  about; and a diff shown inline has no editor for its left side, so the `+` there needs the side-by-side view, which VS
  Code leaves for the inline one while the editor is narrow (`diffEditor.useInlineViewWhenSpaceIsLimited`).
- **Alternatives considered:**
  - No comments on a diff's original side, the first choice, since its lines number a version the agent can't open: with
    the lines quoted the agent doesn't have to open it.
  - The old lines mapped to the working file's through the diff: a removed line has no line there.
  - The lines quoted under every comment: still too long a prompt for a `file:` comment, whose lines the agent can open.
  - The name worked out from the stored URI when the comments are sent, which saves a column: a send runs below the
    view, so the domain or a port would have to know the Git extension's URI.
  - The URI built again from the path and the reference rather than stored: VS Code shows a thread only on the exact
    URI, which the Git extension builds and can add to, and a thread on any other URI is silently not shown.
  - Documents other extensions show a file's version in, such as GitLens' or GitHub Pull Requests': none asked for.

## VS Code's comment defaults that Aggregor changes

- **Problem:** the first comment opened VS Code's Comments panel over the Terminal; the highlight on the commented lines
  was a tenth of the theme's focus colour, hard to see, and left the last line out; Add Comment only appeared once the
  box held text; and adding a comment left the focus nowhere, since the draft box that held it is disposed.
- **Decision:** the manifest's `configurationDefaults` set `comments.openView` to `never` and the two highlight colours,
  `editorCommentsWidget.rangeBackground` and `editorCommentsWidget.rangeActiveBackground`, to a translucent amber. Add
  Comment is always in the box, and its command's `enablement` (`!commentIsEmpty`) greys it out while the box is empty.
  The view hands the focus back to the editor once a comment is added, and gives each thread a range that ends past its
  last line's end, so the highlight covers that line too: VS Code draws none for a range that ends at a line's start.
  The Comments API has no option for any of these. They are defaults, so the user's own settings win, and they hold for
  every extension's comments, GitHub Pull Requests' included.
- **Alternatives considered:**
  - `editorGutter.commentRangeForeground` brighter, so a drag of the `+` over several lines stands out: the same colour
    draws the bar VS Code keeps beside every line that takes a comment, so every file got a bright bar down its gutter.
    VS Code gives an extension no other hold on the drag. Selecting the lines as text and clicking the `+` inside the
    selection comments on the selection, which shows as any selection does.
  - A smaller or floating comment box: the box's size and place are VS Code's, with no setting and no API.
  - Colours that follow the theme: `workbench.colorCustomizations` takes fixed colours only.

## Pending comments are rows in the database

- **Problem:** a comment thread lives in the extension host's memory, and the first project switch reloads the window,
  which would drop every comment not sent yet.
- **Decision:** a `reviewComments` table: the file's absolute path, the lines and the text. The database is the one copy
  of the data, as for sessions and projects, so a reload, a restart and a second window all show the same comments.
- **Solution:** `ReviewCommentEntity`, `IReviewCommentRepository` and `ReviewCommentRepository` on the base pieces, and
  the `add_review_comments` migration, which only adds the table. `storage.md` lists the columns.
- **Alternatives considered:** threads in memory only, the least code, lost on a reload; `workspaceState`, which an
  untitled workspace drops when it is saved.

## Comments go to the session last in view that works in their folder

- **Problem:** a send needs a session, and while the user is in a code file no session's tab is in front, so
  `ITerminalInfraService.viewedSessionId`, the session in view, holds none.
- **Decision:** the target is the ongoing session that was last in view, by `viewedAt`, among those whose working folder
  holds a pending comment. Only the comments under that folder are sent; the rest stay pending for their own session. A
  comment on a file can only mean something to an agent that works in the file's folder, and `viewedAt` is written as a
  session's tab comes into and leaves view, so the latest one is the session the user just left for the file.
- **Solution:** `ReviewCommentService.sendReviewComments`. It fails with `NoReviewCommentsError` when nothing is
  pending, `NoSessionForReviewCommentsError` when no session that was ever in view works in a commented file's folder,
  and `SessionAgentNotRunningError` when the target's agent isn't running; `ReviewCommentErrorMessage` holds each one's
  text.
- **Alternatives considered:**
  - The session in view: never set while a file is in front.
  - The session last in view, whatever its folder: with two windows, the other window's session can be the later one,
    and the send would find none of its comments there.
  - A picker, as Orca's "Send notes to" menu: one more step on every send, for a choice the folder already makes.

## The comments reach the agent as one paste, not sent

- **Problem:** nothing typed into a session's agent before, and the text has several lines, which an agent's prompt box
  takes as one message only from a bracketed paste.
- **Decision:** tmux pastes it into the agent's tmux session with `paste-buffer -p`, as the middle click in `tmux.conf`
  does. It reaches an agent whose tab is closed and the right one behind a shared tab, since tmux names each agent's
  session by its session's id. Nothing presses Enter: the text lands in the prompt box, the session comes into view, and
  the user adds what they want and sends it.
- **Solution:** `TmuxServerUtils.pasteTextIntoTmuxSession` runs three commands: `send-keys -X cancel`, since tmux leaves
  the brackets out for a pane in copy mode, where the mouse wheel leaves it, and each newline would then arrive as
  Enter; `load-buffer -` with the text on stdin, since tmux reads a `;` at the end of an argument as a command
  separator; and `paste-buffer -p -d`. `ITmuxInfraService.pasteTextIntoSessionAgent` is the port, and the use case then
  opens the session as its row's click does.
- **Alternatives considered:**
  - `Terminal.sendText`: needs the session's tab open, and a shared tab shows one session at a time.
  - Sending the prompt at once: the user can't add a sentence, and a wrong target would start a turn.

## A comment is sent as `cite:`, its file and lines, then its text

- **Decision:** plain text every agent reads, the path relative to the session's folder, comments in file and line order
  with a blank line between them, framed by a `-----Answer/Fix the following` line above and a `-----` line below, each
  with an empty line outside it, so the comments stand apart from what the user types around them and the agent reads
  them as its task:

  ```text

  -----Answer/Fix the following
  cite: apps/extension/src/application/services/session.service.ts:374-376
  guard the archived case here

  cite: packages/ui/src/button.tsx:12
  why not the shared variant?

  -----

  ```

  The lines are the ones each thread sits on when the comments are sent (see "A comment's thread follows its file's
  edits, and so do its stored lines"). Sent comments are deleted, since the agent's conversation now holds them.

- **Solution:** `ReviewCommentDomainService.formatReviewPrompt`.
- **Alternatives considered:** Claude Code's `@file#374-376`, which the other agents don't read; XML blocks, as T3
  Code's closed pull request built; the comments unframed, which ran into the text typed before and after the paste;
  sent comments kept as resolved threads, a history nothing reads.

## A comment's thread follows its file's edits, and so do its stored lines

- **Problem:** VS Code moves a thread's mark in the gutter as lines are added or removed above it, but leaves the
  thread's range, which the Comments panel shows, on the old lines, and the stored lines know nothing of the edit. A
  comment would cite lines its code has left.
- **Decision:** the view moves each shown thread itself, and saves the lines it moved to. On every change of a `file:`
  document it shifts the document's threads by the lines added or removed above them, and stretches or shrinks one by
  the lines added or removed inside it. Half a second after the edits stop it saves each moved thread's lines through
  `ReviewCommentController`'s Move command. The database then holds where each comment is, so every Send is a plain
  controller command that reads the rows, from a thread's button, the keybinding or a session's row alike.
- **Solution:** `ReviewCommentsView.moveShownThreadsWithDocumentChange`, on `workspace.onDidChangeTextDocument`, and the
  save after `REVIEW_COMMENTS_VIEW.MOVED_LINES_SAVE_DELAY`, both untraced, since they run on every keystroke and the
  trace log is a document too; each `aggregorApp.moveReviewComment` is traced as its own command. A file changed on disk
  reaches its open document the same way. A thread drawn again keeps its own range, and a redraw that changes only a
  comment's lines leaves the comment alone, so an edit in progress stays open. Each window saves the lines it worked out
  itself and never takes another window's for a thread it shows: two windows with the file open arrive at the same
  lines, where taking the other's and then shifting again on the file's reload would count one edit twice. Its limits:
  an edit that replaces a block reaching past a thread's lines on either side, such as Delete Duplicate Lines or a file
  rewritten on disk above and below a comment at once, can't say where the lines went, so the thread keeps its line
  numbers; a file that changes while no document of it is open keeps the stored lines; and lines moved by an edit not
  saved to disk yet are the editor's, a step ahead of the file the agent reads.
- **Alternatives considered:**
  - The lines sent along with Send, read from the threads at that moment (the first build's `currentLineRanges`): only
    the comment view could then run a Send, and the Sessions webview reaches every action through a controller.
  - Saving each move as it happens: a write for every Enter typed above a comment.
  - The stored lines only: wrong after any edit above a comment, while the mark in the gutter shows the new line.
  - The commented code quoted under each `cite:`, for the agent to find by its text: it makes the prompt long.

## A session's row shows its pending comments and sends them

- **Problem:** nothing outside the editor said that comments were waiting, or for which session, and a send picked its
  session by a rule the user could not see.
- **Decision:** a session's row shows the number of pending comments under its working folder, after its agent's icon,
  and a click on the number sends them to that session: the same paste, not sent, and the session comes into view. The
  row names the target, so this send skips the last-in-view rule. Every ongoing session in a folder shows the folder's
  count, since any of them can take the comments; an archived session shows none. The count pulses in the accent's
  colour while it shows, the ring and waves of the update button, so comments waiting to go catch the eye; with less
  motion its ring holds still.
- **Solution:** the length of `SessionListItemDto.pendingReviewComments`, which `SessionService` works out with
  `ReviewCommentDomainService.findReviewCommentsInFolder`, the rule Send uses. A comment added, edited, moved or removed
  redraws the rows of the sessions in its folder, through one more source of `watchSessionListChanges`. The webview's
  chip runs `aggregorApp.sendSessionReviewComments` with the row's session id, a command of `ReviewCommentController`
  that `SESSIONS_WEBVIEW_COMMANDS` lists, and `ReviewCommentService.sendSessionReviewComments` sends. A session whose
  agent isn't running answers with `SessionAgentNotRunningError`, as the other sends do. `ATTENTION_PULSE` in
  `sessions.constant.ts` draws the pulse for both the count and the update button.
- **Alternatives considered:**
  - The count in muted text like the rest of the second line: it read as information, not as something to send.
  - The whole row pulsing, or an amber ring set apart from the update's.
  - A button among the row's hover actions: hidden until the pointer is on the row.
  - The click opening the first commented file, with Send in the row's menu: a step more for the one thing the number is
    there for.
  - Starting a stopped agent and pasting once it is up: the paste has to wait for the agent's prompt box, a piece of
    work of its own.

## A session's row lists its pending comments and opens each

- **Problem:** the row's count said how many comments were waiting, but not where they were, so finding one again meant
  searching the files of the folder for its mark in the gutter.
- **Decision:** a right-click on the count opens a menu of the comments it counts, in the order they are sent: each item
  is its file, relative to the session's folder, and its lines (`src/app.ts:12-14`), with the first line of its text
  under it. Picking one opens its file with the cursor on the comment's last line and its thread expanded under it. A
  click on the count still sends them. The right-click stops at the count, so the row's own menu doesn't open with it.
  Sent comments are deleted, so the menu lists only those still waiting.
- **Solution:** `SessionListItemDto.pendingReviewComments` holds a `SessionReviewCommentDto` per comment (its id, path
  relative to the folder from `ReviewCommentDomainService.findRelativeFilePath`, start and end lines and the first line
  of its text), in place of the count it replaced; `findReviewCommentsInFolder` sorts them by file and line. The
  webview's chip is a Base UI context menu's trigger, whose item runs `aggregorApp.revealReviewComment` with the
  comment's id, a command of `ReviewCommentController` that `SESSIONS_WEBVIEW_COMMANDS` lists.
  `ReviewCommentService.revealReviewComment` reads the comment's row and hands its place to
  `IEditorInfraService.showCommentThread`, which opens the file, or the version of it the comment is on, with the cursor
  on the comment's last line, then runs VS Code's `workbench.action.focusCommentOnCurrentLine`, which expands the thread
  there, since the comments API can't expand a thread itself. VS Code anchors a thread, and that command, to its last
  line: on the first line of a longer comment it finds none. A comment gone by the time it is picked does nothing; a
  file that can't be opened says so. The menu is a portal, and React still passes its clicks up to the row's button, so
  `useSessionOpenButton` leaves a click inside `[data-review-comment-locations]` alone.
- **Alternatives considered:**
  - The comments' places in the count's tooltip: it can't be clicked.
  - The list on a click and Send in the menu: a step more for the one thing the number is there for.
  - The Comments panel, opened on the folder's comments: it lists every comment of the window, not the session's.
  - `ReviewCommentsView` expanding the thread itself, as it holds the threads: a view taking orders from a service, for
    what VS Code's own command already does.

## A session's row discards its pending comments

- **Problem:** comments the user no longer wanted to send could only be deleted one thread at a time, in each file they
  sat in, and until then the row kept counting them and a click on the count still sent them.
- **Decision:** Discard Comments in a session's menu, only while its row counts comments. It deletes the comments under
  the session's working folder at once, with no question: the set the row counts and its click sends. The row names the
  folder, as it names the target of a send, and the item is red, as Remove is.
- **Solution:** `ROW_ACTIONS.DISCARD_REVIEW_COMMENTS` in the webview runs `aggregorApp.discardSessionReviewComments`
  with the row's session id; `SESSIONS_WEBVIEW_COMMANDS` lists the command, `ReviewCommentController` registers it and
  `ReviewCommentService.discardSessionReviewComments` removes each comment as Delete does, so every window's threads go
  through `watchReviewCommentChanges`. With nothing to discard it ends quietly. Every session in the folder loses the
  comments, since they share them.
- **Alternatives considered:**
  - A question first, naming how many comments and the session, as it was first built: a second click for an action
    already picked by name from the menu.
  - An Undo after: the rows are only marked deleted, so it could be built, but nothing else restores one.
  - A second button on the row's number: a small target beside the one that sends.
  - A command in the Command Palette or on a thread's title bar: neither names a session, so it would discard every
    folder's comments or need a picker.
