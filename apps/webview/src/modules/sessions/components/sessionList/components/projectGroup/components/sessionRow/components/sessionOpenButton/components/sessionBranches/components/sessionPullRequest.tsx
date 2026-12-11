import {cn} from "cn";

import {PULL_REQUEST_STATE_ICONS} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/sessionBranches.constant.ts";
import {useValueChangePop} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/hooks/valueChangePop.hook.ts";
import {SESSION_ROW_LABELS} from "@pkg/constants/src/sessionsView.constant.ts";

import type {SessionPullRequestDto} from "@/dtos/session.dto.ts";

interface SessionPullRequestProps {
  readonly pullRequest: SessionPullRequestDto;
}

export const SessionPullRequest = (props: SessionPullRequestProps) => {
  const stateIcon = PULL_REQUEST_STATE_ICONS[props.pullRequest.state];
  const pullRequestChangePop = useValueChangePop({
    watchedValue: `${props.pullRequest.number}${props.pullRequest.state}`
  });

  return (
    <span
      className={cn(
        "flex shrink-0 items-center gap-1 tabular-nums",
        stateIcon.className,
        pullRequestChangePop.popClassName
      )}
      key={pullRequestChangePop.popKey}>
      <stateIcon.PullRequestIcon aria-hidden className="size-3.5 shrink-0" />
      <span>{SESSION_ROW_LABELS.PULL_REQUEST(props.pullRequest.number)}</span>
    </span>
  );
};
