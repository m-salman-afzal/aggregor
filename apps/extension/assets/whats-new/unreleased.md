# The next release

## Pull requests in a stack, grouped

A session's branches that belong to one GitHub stack now sit under one header in its branch list, such as "#279 · 4 of
4", bottom layer first. Click the header to expand or collapse the stack.

![A session's branch list opening on click, then its stack of pull requests expanding](clips/pull-request-stacks.webp)

## The branch list opens on click

A session's branch list now opens when you click its pull request chip, not on hover. A row's buttons show over its
title line only, so its second line stays readable, with the line counts moved to its end.

## Open each comment waiting to be sent

Right-click the review comments count on a session's row to list the comments it hasn't sent yet. Pick one to open its
file at those lines, with the comment's thread expanded.

## Pull requests without the GitHub CLI

Aggregor now reads pull requests from GitHub's API itself, signed in with VS Code's own GitHub account, so the GitHub CLI
is no longer needed. Until it's signed in, a notice offers Sign In. The commit button now commits and pushes with the git
on your PATH.

## Motion in place of spinners

A working session's status circle now runs, and labels shimmer while they load. Buttons, menus and counts answer each
press, hover and change with a short motion, which stops when VS Code or your system asks for reduced motion.
