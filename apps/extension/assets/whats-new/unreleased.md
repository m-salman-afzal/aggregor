# The next release

## Each branch counts from where it was cut

In a session's branch list, a branch without a pull request now counts its files and lines from the branch it was cut
from, not from the session's base, so the top of a stack shows only its own work. The row's counts still cover the
session's whole work.

## Line counts in the project's root

A session in the project's own folder now shows its changed lines too: from the branch the checked-out one was cut from,
or, on a branch like dev, from origin's copy of it, so you see what isn't pushed yet.
