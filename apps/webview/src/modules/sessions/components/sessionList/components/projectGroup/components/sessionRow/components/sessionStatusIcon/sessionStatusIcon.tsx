import {cn} from "cn";

import {SESSION_STATUS_ICONS} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/components/sessionStatusIcon/sessionStatusIcon.constant.ts";
import {useValueChangePop} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/hooks/valueChangePop.hook.ts";

import type {SessionListItemDto} from "@/dtos/session.dto.ts";

interface SessionStatusIconProps {
  readonly status: SessionListItemDto["status"];
}

export const SessionStatusIcon = (props: SessionStatusIconProps) => {
  const statusIcon = SESSION_STATUS_ICONS[props.status];
  const statusChangePop = useValueChangePop({watchedValue: props.status});

  return (
    <statusIcon.StatusIcon
      aria-hidden
      className={cn("size-4 shrink-0", statusIcon.className, statusChangePop.popClassName)}
      key={statusChangePop.popKey}
    />
  );
};
