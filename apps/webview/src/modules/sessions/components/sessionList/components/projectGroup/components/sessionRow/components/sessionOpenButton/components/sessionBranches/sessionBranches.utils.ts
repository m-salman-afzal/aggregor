import type {SessionBranchDto} from "@/dtos/session.dto.ts";
import type {
  SessionBranchListEntry,
  StackedSessionBranch
} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/sessionBranches.type.ts";

const findStackedSessionBranch = (sessionBranch: SessionBranchDto): StackedSessionBranch | undefined =>
  sessionBranch.pullRequest === undefined || sessionBranch.pullRequest.stack === undefined
    ? undefined
    : {sessionBranch, stack: sessionBranch.pullRequest.stack};

const findStackNumber = (sessionBranch: SessionBranchDto) => {
  const stackedSessionBranch = findStackedSessionBranch(sessionBranch);

  return stackedSessionBranch === undefined ? undefined : stackedSessionBranch.stack.number;
};

const listStackBranches = (sessionBranches: readonly SessionBranchDto[], stackNumber: number) =>
  sessionBranches
    .map((sessionBranch) => findStackedSessionBranch(sessionBranch))
    .filter(
      (stackedSessionBranch): stackedSessionBranch is StackedSessionBranch =>
        stackedSessionBranch !== undefined && stackedSessionBranch.stack.number === stackNumber
    )
    .toSorted((lowerBranch, higherBranch) => lowerBranch.stack.position - higherBranch.stack.position);

// A stack takes the place of its first branch in the list, its branches ordered from the bottom layer up.
export const groupSessionBranchesByStack = (sessionBranches: readonly SessionBranchDto[]) =>
  sessionBranches.flatMap((sessionBranch, branchIndex): SessionBranchListEntry[] => {
    const stackedSessionBranch = findStackedSessionBranch(sessionBranch);
    if (stackedSessionBranch === undefined) return [{sessionBranch}];
    const stackNumber = stackedSessionBranch.stack.number;
    const isFirstOfStack = sessionBranches
      .slice(0, branchIndex)
      .every((earlierBranch) => findStackNumber(earlierBranch) !== stackNumber);

    return isFirstOfStack
      ? [{sessionBranchStack: {stackedBranches: listStackBranches(sessionBranches, stackNumber), stackNumber}}]
      : [];
  });
