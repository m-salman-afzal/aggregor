# What's New

## Each update opens a What's New dialog from release notes shipped in the extension

- **Problem:** an update changes what Aggregor does without telling the user, so new features go unnoticed; GitHub's
  release notes, made from PR titles, are written for the repo, not for someone using the view.
- **Decision:** when the Sessions view loads on a version other than the one the user last saw, it opens a What's New
  dialog: a carousel with one slide per new thing (a title, a sentence or two, and a looping clip when there is one),
  the notes of every version since the last one seen, newest first. Closing it in any way records the version as seen,
  so it shows once; a first install shows nothing and only records the version. **What's New** in the Sessions list's …
  menu and **Aggregor: What's New** in the Command Palette show every release's notes again, and the command opens the
  view first when it is hidden. A dialog already open, such as the agent skill's offer, goes first, and What's New
  follows it. Each release's notes are a Markdown file in the extension, so they need no network and are reviewed with
  the code; only the last 5 releases' notes and clips are kept, so the extension stays small.
- **Solution:** the next release's notes are `apps/extension/assets/whats-new/unreleased.md`, and `pnpm bump` refuses to
  start without one that has an item, before it picks a version or changes a file, then renames it to `<version>.md` in
  the bump commit, so every release has notes under its own version. In a notes file each `## Title` is a slide, the
  text under it its description, and a `![alt](clips/<name>.webp)` line its clip, linked from the notes file so a
  Markdown preview of it shows the clip too. `WhatsNewInfraService` reads the notes with a reader for that one format,
  and the seen version from `~/.aggregor/whats-new-seen-version`; `WhatsNewService.listUnseenWhatsNewReleases` keeps the
  notes after the seen version up to the installed one, with `AppVersionDomainService.isVersionOlder` and
  `sortVersionsNewestFirst`, and `markWhatsNewSeen` writes the installed version. The Sessions view's first draw
  (`drawWhatsNewOnLoad`) sends `WhatsNewShown` with the clips as webview URIs; `aggregorApp.showWhatsNew` sends every
  release's notes, or, with the view hidden, focuses it and its first draw sends them; the dialog's closing runs
  `aggregorApp.markWhatsNewSeen`. The carousel is shadcn's (`embla-carousel-react`) in `@pkg/ui`; its dots wrap onto a
  second line, since 5 releases' slides are more than one line holds at the side bar's default width. A clip is an
  animated WebP shown in an `<img>`, since VS Code 1.148's webviews fail to open WebM, VP8 or VP9, even one they record
  themselves, and have no H.264. **What's New** lists `unreleased.md` first, as the next release, so an F5 build
  previews it, while a released version's dialog never shows it. The release workflow fails without the version's notes,
  and puts them, without their title and clip lines, above GitHub's generated ones. The `whats-new` skill
  (`.claude/skills/whats-new`) writes the notes and records clips from the headless VS Code: its `record.ts` takes the
  window's frames over CDP, has the window's Chromium encode each as a still WebP, and joins them into one animated
  WebP.
- **Alternatives considered:** an editor tab, which has room for the clips but opens a second webview and takes the user
  away from the view; VS Code's walkthroughs, made for onboarding with no per-version control; the seen version in a
  database table, a migration for one value, or in VS Code's per-profile storage, which would show it again in each
  profile; the notes as typed constants, where Markdown is easier to write and review; notes fetched from GitHub, which
  needs the network; notes written under the version they would ship in, which had to be renamed whenever the bump
  picked another, and a bump that only warned without them; WebM clips, which VS Code's webviews can't play, and GIFs,
  several times larger than WebP and needing an encoder of our own; recording with ffmpeg, which isn't installed here,
  where the window's Chromium already encodes WebP; a slide component of our own, where shadcn's carousel already
  handles swiping and keys; keeping only the last 3 releases' notes, which showed someone updating from further back
  nothing of the releases before those.

## A pulsing button in the Sessions list's header says a newer Aggregor is published

- **Problem:** VS Code updates extensions on its own schedule, or not at all when the user turned that off, so a
  published release can sit unused while the dialog only speaks once it is installed.
- **Decision:** at the window's start and every hour, the extension asks the Marketplace, the source VS Code installs
  updates from, for Aggregor's published versions; while the newest is newer than the installed one, the Sessions list's
  header leads with a button in the accent's colour whose ring fades in and out while a wave leaves it every 2 seconds,
  spreading as it fades, like a ping (a still ring when the user asked for less motion). Clicking it opens Aggregor's
  page in the Extensions view, where VS Code's own Update installs it, and after the reload the What's New dialog shows
  what it brought. A failed read keeps what the last one found and is retried the next hour.
- **Solution:** `AppVersionInfraService.listPublishedVersions` posts the Marketplace's public `extensionquery` with
  Effect's `HttpClient` and reads every platform VSIX's version; `WhatsNewService.startAvailableVersionCheck`, a
  background job, repeats `checkAvailableVersion` hourly into a `SubscriptionRef`, which the Sessions view draws as
  `AppUpdateDrawn`. The button is `ROW_ACTIONS.OPEN_APP_UPDATE` with `isPulsing`, added by `listListInlineActions`, and
  runs `aggregorApp.openAppUpdate`, which runs VS Code's `extension.open`. `ATTENTION_PULSE` draws the ring and the wave
  as the button's `::before` and `::after`, with `@pkg/ui`'s `animate-ring-fade` and `animate-ring-wave`.
- **Alternatives considered:** GitHub's latest release, which can be ahead of the Marketplace by the 5 to 15 minutes the
  Marketplace takes, so the button would point at an update VS Code can't find yet; installing the update from the
  button with `workbench.extensions.installExtension`, which skips VS Code's own page and its changelog; the whole
  button pulsing (built first), which dimmed its icon and drew too little notice.
