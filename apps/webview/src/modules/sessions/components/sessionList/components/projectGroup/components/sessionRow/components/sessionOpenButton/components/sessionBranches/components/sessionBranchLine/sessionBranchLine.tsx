import {SessionBranchNameRow} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/components/sessionBranchLine/components/sessionBranchNameRow.tsx";
import {SessionBranchPullRequestRow} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/components/sessionBranchLine/components/sessionBranchPullRequestRow.tsx";
import {PULL_REQUEST_STATE_LABELS, SESSION_ROW_LABELS} from "@pkg/constants/src/sessionsView.constant.ts";

import type {SessionBranchDto} from "@/dtos/session.dto.ts";

interface SessionBranchLineProps {
  readonly onOpenPullRequest: (sessionBranch: SessionBranchDto) => void;
  readonly sessionBranch: SessionBranchDto;
}

export const SessionBranchLine = (props: SessionBranchLineProps) =>
  props.sessionBranch.pullRequest === undefined ? (
    <div
      className="flex min-w-0 flex-col gap-0.5 rounded-lg px-2 py-1.5"
      title={props.sessionBranch.pullRequestLookupProblem}>
      <SessionBranchPullRequestRow sessionBranch={props.sessionBranch} />
      <SessionBranchNameRow sessionBranch={props.sessionBranch} />
    </div>
  ) : (
    <button
      className="flex min-w-0 flex-col gap-0.5 rounded-lg px-2 py-1.5 text-left outline-none hover:bg-accent focus-visible:bg-accent"
      onClick={() => {
        props.onOpenPullRequest(props.sessionBranch);
      }}
      title={SESSION_ROW_LABELS.PULL_REQUEST_TOOLTIP(
        props.sessionBranch.pullRequest.title,
        PULL_REQUEST_STATE_LABELS[props.sessionBranch.pullRequest.state]
      )}
      type="button">
      <SessionBranchPullRequestRow sessionBranch={props.sessionBranch} />
      <SessionBranchNameRow sessionBranch={props.sessionBranch} />
    </button>
  );
