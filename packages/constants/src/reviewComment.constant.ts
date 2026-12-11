export const REVIEW_COMMENT_COMMANDS = {
  ADD: "aggregorApp.addReviewComment",
  DISCARD_SESSION_COMMENTS: "aggregorApp.discardSessionReviewComments",
  EDIT: "aggregorApp.editReviewComment",
  MOVE: "aggregorApp.moveReviewComment",
  REMOVE: "aggregorApp.removeReviewComment",
  REVEAL: "aggregorApp.revealReviewComment",
  SEND: "aggregorApp.sendReviewComments",
  SEND_TO_SESSION: "aggregorApp.sendSessionReviewComments"
} as const;

export const SESSION_REVIEW_COMMENT_PREVIEW = {
  BODY_LINE_BREAK: /\r?\n/u
} as const;

export const REVIEW_COMMENTS_VIEW_GESTURES = {
  CANCEL_EDIT: "aggregorApp.cancelReviewCommentEdit",
  START_EDIT: "aggregorApp.startReviewCommentEdit",
  SUBMIT_DRAFT: "aggregorApp.submitReviewCommentDraft"
} as const;

export const REVIEW_COMMENTS_VIEW = {
  AUTHOR_NAME: "You",
  CONTROLLER_ID: "aggregorApp.reviewComments",
  CONTROLLER_LABEL: "Aggregor",
  DRAFT_PLACEHOLDER: "Comment for the session's agent",
  DRAFT_PROMPT: "Comment for the session's agent",
  FILE_URI_SCHEME: "file",
  GIT_INDEX_REFERENCES: ["", "~"],
  GIT_URI_SCHEME: "git",
  INDEX_FILE_VERSION_NAME: "the index",
  LINE_BREAK: "\n",
  // Past any line's end, where VS Code cuts a range off, so a thread's highlight covers its last line whole.
  LINE_END_CHARACTER: 1_000_000,
  MOVED_LINES_SAVE_DELAY: "500 millis",
  UNKNOWN_FILE_VERSION_NAME: "another version"
} as const;

export const REVIEW_COMMENT_ERRORS = {
  DOCUMENT_NOT_SHOWN: "The commented file could not be opened. It may have been moved or deleted.",
  NO_REVIEW_COMMENTS: "There are no comments to send. Add one with the + beside a line.",
  NO_SESSION_FOR_REVIEW_COMMENTS: "No session you have opened works in the folder of the commented files.",
  SESSION_AGENT_NOT_RUNNING: (sessionDisplayName: string) =>
    `"${sessionDisplayName}" isn't running its agent. Open the session, then send the comments again.`,
  SESSION_NOT_SHOWN: (sessionDisplayName: string) =>
    `The comments were sent to "${sessionDisplayName}", but it could not be brought into view. The trace log has the reason.`
} as const;
