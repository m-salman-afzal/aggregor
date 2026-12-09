# The next release

## Comment on either side of a diff

Review comments now go on the left side of a diff too, or on any older version of a file Git opens. The prompt a
session receives names that version and quotes its lines, since the agent can't read them from the working tree.

## Discard a session's pending comments

Discard Comments in a session's … menu deletes the review comments it hasn't sent yet. It shows while the row counts
any.

## Pull requests behind a proxy

Aggregor now looks up pull requests through the proxy set in the folder's git http.proxy, so organizations with an IP
allow list answer. A lookup that fails reads "Couldn't check pull request" in the branch card, with gh's message on
hover, instead of "No pull request".
