# Alerts

How a session out of view gets the user's attention: notifications and badge counts.

## Sessions out of view notify, and the view's badge counts those waiting on you

- **Problem:** an agent that waits for permission or finishes while the user looks elsewhere, in VS Code or in another
  app, goes unnoticed until they look at its row.
- **Decision:**
  - `SessionAlertService.watchSessionAlerts` watches the session rows: a write whose `statusChangedAt` moved since the
    window started, with a new state or kind of wait, is a change. Each session's changes pass once they have held for 3
    seconds (`SESSION_ALERT_HOLD_MS`), and only when the state differs from the one held before; idle held after working
    counts as done (`getAlertedStatus`). The session must be out of view when the state changed and once it held, and
    the state in `aggregorApp.notifyOn` (default: blocked, done, error, idle).
  - `SessionAlertsView` shows each alert: the focused window as its own notification with **Open**, which runs the open
    command; an unfocused one as a desktop notification, which the Sessions view's page raises.
  - The view posts the alert to the page (`SessionsDrawingUtils.drawSessionAlert`, `SessionAlertRaised`), and the page
    raises it with the web `Notification` API (`raiseSessionAlert` in the webview's `sessions.service.ts`): the
    session's project as its title, and the headline and the agent's message as its body. The page keeps each session's
    last notification and closes it (`close()`) before raising the next, so a session shows one at a time. VS Code
    grants its webviews the `notifications` permission, and Electron hands the notification to the system as VS Code's
    own: over D-Bus on Linux, under VS Code's desktop entry, and through the notification centres of macOS and Windows.
    One way for all three, with no process to start, wait on or stop. The page runs in the VS Code window even when the
    extension runs in WSL or on a remote, so the notification is raised on the machine the user sits at.
  - A click comes back as the notification's `click` event, to the page that raised it, so it reaches the window that
    sent it. The page runs `aggregorApp.bringAlertedSessionForward` with the session's id, a gesture the view registers
    (`SESSION_ALERTS_VIEW_GESTURES`): the view runs the open command, then opens the session's link
    (`vscode://salmanafzal.aggregor-app/openSession?sessionId=…`, from `env.asExternalUri`, which adds the window's id)
    with `env.openExternal`. VS Code hands a link to the window it names and brings that window forward, which no
    extension API does. VS Code asks once whether the extension may open links, so the session opens before the link and
    doesn't wait for the answer; the view's URI handler then opens it again, which changes nothing.
  - The page stays alive while the view is hidden (`retainContextWhenHidden`), so a window showing Chat in the view's
    place still raises its notifications.
  - With no live page (`postMessage` answers false, or the view was never shown in this window), the window shows its
    own notification instead. So it does when the page isn't allowed to notify, the notification's `error` event: the
    page hands the alert back with `aggregorApp.showRefusedSessionAlert`.
  - The Sessions view's badge, which VS Code also shows on the activity bar, counts the sessions blocked, errored or
    with a finished turn unseen (`isSessionWaitingOnUser`), and its tooltip lists them; it is read again on every
    session list change.

  A state that holds is news, quick sequences raise one notification, and Antigravity's 2-second sign-in check at every
  start raises none. The page is the one thing in a window that can reach the system's notifications on every platform
  and hear the click.

- **Solution:** VS Code can't close its own notification once shown, so one can outlive its state; Open still goes to
  the session. A desktop notification stays too, until it is clicked, dismissed or closed for the session's next one.
  Each window sends its own, so two windows notify twice (#101): two unfocused windows raise a desktop notification
  each, and a focused window shows its own while an unfocused one raises a desktop notification. Each desktop
  notification's click opens the session in the window that raised it. A session's newer alert interrupts the fiber
  showing its older one in the window (a `FiberMap` by session id in `SessionAlertsView`). The desktop notification
  shows VS Code's name and icon and no agent logo. A window whose Sessions view was never shown has no page, so its
  alerts show only as VS Code's own notification, unseen until the user is back in that window. The permission is VS
  Code's own allowance for webviews (`alwaysAllowedPermissions`, 1.120 to 1.149), not a documented API; were it
  withdrawn, every alert would show in the window. On a desktop with no notification service running the page hears
  nothing back, no `show` and no `error`, so that alert is lost, as it was with `notify-send`. VS Code handles the link
  itself, without the system's link opener. Checked in a headless VS Code, in mutter, against a stand-in notification
  service: a hidden page raises the notification, a session's older one closes for its newer one, a click opens the
  session and its link, and VS Code's window comes to the front of another window; with two windows, each notification's
  click does so in the window that raised it; the first link waits for VS Code's question. A real click on GNOME, and
  macOS and Windows, are untested.
- **Alternatives considered:**
  - Each system's own command, run by the extension host (built first): `notify-send --wait` on Linux, filed under VS
    Code's desktop entry, `osascript` on macOS and a PowerShell toast from WSL. Ubuntu's AppArmor profile for
    `notify-send` refuses GNOME's `NotificationClosed` and VS Code's signal, so its processes never returned, outlived
    their notification and every reload, and a click opened nothing (#117). GNOME told the sender only that a
    notification closed, so a click was read as focus arriving within 1.5 seconds, which dismissing with the X and then
    focusing the window matched too. A click brought the most recently used VS Code window forward, not the one that
    sent it. On macOS a click opened Script Editor, and neither macOS nor WSL was ever run.
  - `org.freedesktop.Notifications` over D-Bus from the extension host, on a connection held open: Linux only, which
    leaves macOS and Windows on commands of their own.
  - The terminal's notification sequence (OSC 99) from a session's tab: VS Code shows it only inside the window.
  - The agent's logo on the desktop notification: an `icon` given to `Notification` never reached the system from the
    webview, as a data PNG, a data SVG, or the webview's own URL for an SVG or a PNG.
  - The session's id as the notification's `tag`, which replaces the older one without a `close()` (built first):
    Electron closes the replaced notification after the new one is registered under the same id, so the new one gets the
    `close` event and its click reaches no page. The page has the same origin in every window, so two windows'
    notifications for one session replaced each other the same way, and a click on the one left opened nothing.
  - Asking the page once whether it may notify, and remembering the answer in the view: state to keep in step with a
    page that comes and goes, where a page that hands each refused alert back needs none.
  - New webview messages for the click and the refusal: the Sessions view would have to reach into the alerts view to
    answer them, while a command the alerts view registers takes the path every other request from the page takes.
  - Bringing the window forward from an OS notification by running `code ‹workspace›`: an untitled workspace, which
    Aggregor's window becomes, has no path to pass.
  - An **Open** button on the desktop notification whose click opened the window's link through `xdg-open` (built and
    tried): GNOME on Wayland lets a window come forward only with an activation token, which a click hands to the
    program that sent the notification, then `notify-send`. VS Code can't take one from outside: its code never reads
    `XDG_ACTIVATION_TOKEN`, and it doesn't use Electron's `requestSingleInstanceLock`, the way Chromium passes a token
    to a running instance. So the link opened the session, and GNOME kept VS Code in the background. Now VS Code itself
    sends the notification, so the click's token is its own.
  - Removing `notifyOn` until it is wanted: kept, so the states can be picked.

## A notification leads with what the session needs

- **Problem:** each notification read as a sentence (`shop-web #1 needs approval: Allow git push?`), so what it asks of
  the user sat in its middle, after the session's name, and a session's name alone doesn't say which project it works
  in.
- **Decision:** its headline starts with one word for what the session needs, then the session's name: `Approval:`,
  `Question:` and `Sign in:` for the waits whose kind the agent reports, `Waiting:` for a wait of no reported kind, and
  `Done:`, `Error:`, `Exited:`, `Idle:`, `Working:` and `No status:` for the other states. Every alert names the
  session's project on the line above the headline, and the agent's message follows on the line below: in VS Code's
  notification as three lines, which VS Code joins with spaces (it drops a message's newlines), and in the desktop one
  as its title, then its body.
- **Solution:** `SESSION_ALERT_HEADLINES` and `SESSION_ALERT_BLOCKED_HEADLINES` in `sessionAlert.constant.ts` hold the
  texts. `SessionAlertService` puts the project folder's name (`path.basename` of the session's project path, as the
  session rows' `projectName` does) on `SessionAlertDto.projectName`; `SessionAlertsView.showInWindow` joins the lines
  with a newline, and `raiseSessionAlert` makes the project the title.
- **Alternatives considered:** the word and the message alone (`Approval: Allow git push?`), which drops which session
  asks; fewer words, such as one `Needs you:` for every wait, which hides whether to approve, answer or sign in; a dash
  or an arrow (`->`) before the message (built first and second), which looked out of place in the notification; the
  message after a bar on the headline's line (`Approval: shop-web #1 | Allow git push?`, built third), replaced by a
  line of its own once the project led the notification; the project only on approvals, where the other states raise the
  same question of which project; the project header's name (`ProjectService.findProjectListItem`), which follows a
  workspace folder's own name but adds a dependency and a failure that would drop the alert.

## Each list's header counts its sessions waiting on you

- **Problem:** the activity-bar badge counts the sessions waiting on the user in both lists, so with archived agents
  left running, a finished one in the Archive raises the count without saying where it is.
- **Decision:** each list's header in the webview shows the number of its sessions waiting on the user (a finished turn
  unseen, a question, a failure) as a small badge in the waiting colour while there are any. The activity bar's badge
  counts both lists, and shows from any other tab.
- **Solution:** the view reads `listSessionsWaitingOnUser` on every change of the session list, untraced, since it reads
  every stored session's status. It returns a `SessionWaitingOnUserDto` per waiting session, its name, status and list,
  and no row: a row reads its worktree's diff from git, which a count has no use for; `countViewSessionsWaitingOnUser`
  in `sessionsDrawing.utils.ts` picks a list's sessions by `isArchived`, and the view sends both counts in
  `WaitingCountsDrawn`.
- **Alternatives considered:** the count in the view's name, `Sessions (2)`, which VS Code's header repeated beside the
  container's name; the view's description, too faint to read and hidden while the view is collapsed.

## An agent exiting doesn't alert by default

- **Problem:** an agent exits mostly because the user stopped it, and Stop Agents, Stop All Agents and archiving with
  Stop Agents raised one exited alert per agent (m3 2's "Agents stop from the session, project and view menus").
- **Decision:** `aggregorApp.notifyOn` defaults to blocked, done, error and idle; `exited` stays a choice in the
  setting. A user who set the setting keeps their own list. The user asked for it, and an exit the user caused is no
  news.
