import {GitMergeIcon, GitPullRequestClosedIcon, GitPullRequestDraftIcon, GitPullRequestIcon} from "lucide-react";

import type {LucideIcon} from "lucide-react";

import type {SessionPullRequestDto} from "@/dtos/session.dto.ts";

export const PULL_REQUEST_STATE_ICONS = {
  closed: {className: "text-pull-request-closed", PullRequestIcon: GitPullRequestClosedIcon},
  draft: {className: "text-pull-request-draft", PullRequestIcon: GitPullRequestDraftIcon},
  merged: {className: "text-pull-request-merged", PullRequestIcon: GitMergeIcon},
  open: {className: "text-pull-request-open", PullRequestIcon: GitPullRequestIcon}
} satisfies Record<SessionPullRequestDto["state"], {className: string; PullRequestIcon: LucideIcon}>;

export const SESSION_BRANCH_STACK_LABELS = {
  HEADER: (stackNumber: number, topPosition: number, stackSize: number) =>
    `#${stackNumber} · ${topPosition} of ${stackSize}`
} as const;
