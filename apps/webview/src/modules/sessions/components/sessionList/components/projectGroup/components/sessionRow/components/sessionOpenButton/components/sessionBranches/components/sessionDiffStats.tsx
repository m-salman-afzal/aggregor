import {FileDiffIcon} from "lucide-react";

import type {SessionDiffStatsDto} from "@/dtos/session.dto.ts";

interface SessionDiffStatsProps {
  readonly diffStats: SessionDiffStatsDto;
  readonly tooltipText: string;
}

export const SessionDiffStats = (props: SessionDiffStatsProps) => (
  <span className="flex shrink-0 items-center gap-1 tabular-nums" title={props.tooltipText}>
    <FileDiffIcon aria-hidden className="size-3.5 shrink-0" />
    <span>{props.diffStats.changedFileCount}</span>
    <span className="flex flex-col text-[10px] leading-none">
      <span className="text-diff-added">+{props.diffStats.insertionCount}</span>
      <span className="text-diff-deleted">−{props.diffStats.deletionCount}</span>
    </span>
  </span>
);
