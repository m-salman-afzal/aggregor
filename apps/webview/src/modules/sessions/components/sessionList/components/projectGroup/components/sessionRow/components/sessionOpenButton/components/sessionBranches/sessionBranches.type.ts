import type {SessionBranchDto, SessionPullRequestStackDto} from "@/dtos/session.dto.ts";

export type SessionBranchListEntry =
  | {readonly sessionBranch: SessionBranchDto; readonly sessionBranchStack?: never}
  | {readonly sessionBranch?: never; readonly sessionBranchStack: SessionBranchStack};

export interface SessionBranchStack {
  readonly stackedBranches: readonly StackedSessionBranch[];
  readonly stackNumber: number;
}

export interface StackedSessionBranch {
  readonly sessionBranch: SessionBranchDto;
  readonly stack: SessionPullRequestStackDto;
}
