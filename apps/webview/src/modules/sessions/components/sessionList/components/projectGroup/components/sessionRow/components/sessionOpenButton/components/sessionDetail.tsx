import {TriangleAlertIcon} from "lucide-react";

import {SessionBranches} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionBranches/sessionBranches.tsx";
import {SessionReviewComments} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/components/sessionReviewComments/sessionReviewComments.tsx";
import {AGENT_ICON} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionOpenButton/sessionOpenButton.constant.ts";

import type {SessionListItemDto} from "@/dtos/session.dto.ts";

interface SessionDetailProps {
  readonly agentIconUri?: string | undefined;
  readonly agentLabel: string;
  readonly sessionListItem: SessionListItemDto;
}

export const SessionDetail = (props: SessionDetailProps) => (
  <span className="flex min-w-0 items-center gap-2 pl-6 text-xs text-muted-foreground">
    {props.agentIconUri === undefined ? (
      <TriangleAlertIcon aria-label={props.agentLabel} className={AGENT_ICON} role="img">
        <title>{props.agentLabel}</title>
      </TriangleAlertIcon>
    ) : (
      <img alt={props.agentLabel} className={AGENT_ICON} src={props.agentIconUri} title={props.agentLabel} />
    )}
    {props.sessionListItem.pendingReviewCommentCount > 0 && (
      <SessionReviewComments pendingReviewCommentCount={props.sessionListItem.pendingReviewCommentCount} />
    )}
    <SessionBranches sessionListItem={props.sessionListItem} />
  </span>
);
