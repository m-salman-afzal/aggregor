// Quick sequences raise one notification, and Antigravity's 2-second sign-in check at every start raises none.
export const SESSION_ALERT_HOLD_MS = 3000;

export const SESSION_ALERT_LABELS = {
  OPEN: "Open"
} as const;

export const SESSION_ALERT_HEADLINES = {
  blocked: (displayName: string) => `Waiting: ${displayName}`,
  done: (displayName: string) => `Done: ${displayName}`,
  error: (displayName: string) => `Error: ${displayName}`,
  exited: (displayName: string) => `Exited: ${displayName}`,
  idle: (displayName: string) => `Idle: ${displayName}`,
  unknown: (displayName: string) => `No status: ${displayName}`,
  working: (displayName: string) => `Working: ${displayName}`
} as const;

export const SESSION_ALERT_BLOCKED_HEADLINES = {
  auth: (displayName: string) => `Sign in: ${displayName}`,
  permission: (displayName: string) => `Approval: ${displayName}`,
  question: (displayName: string) => `Question: ${displayName}`
} as const;

// The Sessions webview runs these for a desktop notification it raised: on its click, or once the system refused it.
export const SESSION_ALERTS_VIEW_GESTURES = {
  BRING_ALERTED_SESSION_FORWARD: "aggregorApp.bringAlertedSessionForward",
  SHOW_REFUSED_SESSION_ALERT: "aggregorApp.showRefusedSessionAlert"
} as const;

export const SESSION_LINK = {
  OPEN_SESSION_PATH: "/openSession",
  SESSION_ID_PARAMETER: "sessionId"
} as const;
