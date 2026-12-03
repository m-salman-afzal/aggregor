# The next release

## Sessions start again after a worktree is deleted

Deleting a session's worktree no longer stops every new session with "aggregor-pty: No such file or directory" or
leaves the Aggregor terminal's shells without a folder. A session's tab now opens in the Aggregor folder, and its agent
still runs in the session's own folder.

## Sent comments stand apart in the prompt

Review comments sent to a session now arrive between an "-----Answer/Fix the following" line and a "-----" line, apart
from what you type around them.
