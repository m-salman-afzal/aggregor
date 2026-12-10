---
name: whats-new
description:
  Write the What's New notes for Aggregor's next release and record a clip for each new thing, in a headless VS Code.
  Use when the user asks to write, add or update What's New, the release notes the update dialog shows, or to record a
  clip or video of a feature for them.
---

# What's New

The next release's notes are `apps/extension/assets/whats-new/unreleased.md`; `pnpm bump` refuses to run without them
and renames them to `<version>.md`, packaged with the extension. When a window starts on a version the user hasn't seen,
the Sessions view's What's New dialog shows the notes of every version since the last one they saw, newest first, one
slide per item.

## The notes

```markdown
# The next release

## A short title, what the user can now do

One or two sentences, in the README's voice: what it is and where to find it.

![What the clip shows](clips/feature-name.webp)
```

- Write into `unreleased.md`, adding to what is already there; `pnpm bump` gives it the release's version. **What's
  New** in the Sessions list's … menu shows it first, as the next release, so an F5 build previews it.
- Each `## Title` is one slide; the text under it, joined into one paragraph, is its description. Anything above the
  first `##` (the `#` title) is for people reading the file, and the dialog leaves it out.
- A `![alt](clips/<name>.webp)` line is the slide's clip, an animated WebP in `assets/whats-new/clips/`, linked from the
  notes file so its Markdown preview shows the clip too. A slide without one is fine. VS Code's webviews can't play WebM
  or MP4 video, so a clip is an image that loops.
- Only user-facing changes get a slide, a handful per release; fixes and refactors stay out.
- Keep the last 5 releases' notes and delete older ones with their clips, so the extension stays small.
- The release workflow puts the notes, without the `#` title and the clip lines, at the top of the GitHub release.

## Recording a clip

1. Start the headless VS Code with the verify skill (`node .claude/skills/verify-in-vscode/vscode.ts start`), set it up
   to show the feature, and find the area to record, for most features the side bar that holds the Sessions view:
   `node .claude/skills/verify-in-vscode/vscode.ts eval '(() => { const box = document.querySelector(".part.sidebar").getBoundingClientRect(); return [box.left, box.top, box.width, box.height].map(Math.round).join(","); })()'`
2. Start the recording in the background, then drive the feature with the verify skill's `eval` and `webview-eval` while
   it runs, with short pauses so each step can be followed:
   `node .claude/skills/whats-new/record.ts <absolute path>/<name>.webp <seconds> <left,top,width,height>`
3. `record.ts` takes the window's frames over CDP, has the window's own Chromium encode each as a still WebP (at most
   about 12 a second), and joins them into an animated WebP that loops, so it needs no ffmpeg.
4. Move the clip into `apps/extension/assets/whats-new/clips/`, keep it short (5 to 15 seconds) and under 1 MB, and
   check it by opening the dialog with **Aggregor: What's New** in the headless window and taking a screenshot.
5. Stop the headless VS Code.
