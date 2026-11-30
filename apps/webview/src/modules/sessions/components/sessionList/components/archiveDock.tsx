import {DockTrigger} from "@/modules/sessions/components/dockTrigger.tsx";
import {FoldingDock} from "@/modules/sessions/components/foldingDock.tsx";
import {CountBadge} from "@/modules/sessions/components/sessionList/components/countBadge.tsx";
import {RowActions} from "@/modules/sessions/components/sessionList/components/rowActions/rowActions.tsx";
import {SESSIONS_LABELS} from "@/modules/sessions/sessions.constant.ts";

import type {ReactNode} from "react";

import type {RowAction} from "@/modules/sessions/sessions.type.ts";

interface ArchiveDockProps {
  readonly actionGroups: readonly (readonly RowAction[])[];
  readonly children: ReactNode;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  readonly title: string;
  readonly waitingCount: number;
}

export const ArchiveDock = (props: ArchiveDockProps) => (
  <FoldingDock
    header={
      <RowActions actionGroups={props.actionGroups} className="mx-1.5 mb-1.5">
        <DockTrigger title={props.title}>
          {props.waitingCount > 0 && (
            <CountBadge
              count={props.waitingCount}
              isAttention
              label={SESSIONS_LABELS.WAITING_COUNT(props.waitingCount)}
            />
          )}
        </DockTrigger>
      </RowActions>
    }
    isOpen={props.isOpen}
    onOpenChange={props.onOpenChange}>
    {props.children}
  </FoldingDock>
);
