import {ChevronRightIcon} from "lucide-react";

import {SkillAgentIcons} from "@/modules/sessions/components/skillList/components/skillRow/components/skillAgentIcons.tsx";
import {SkillFileTree} from "@/modules/sessions/components/skillList/components/skillRow/components/skillFileTree/skillFileTree.tsx";
import {useSkillRow} from "@/modules/sessions/components/skillList/components/skillRow/skillRow.hook.ts";
import {Collapsible, CollapsibleTrigger} from "@pkg/ui/src/components/base/collapsible.tsx";

import type {SkillListItemDto} from "@/dtos/skill.dto.ts";

interface SkillRowProps {
  readonly areAgentIconsShown: boolean;
  readonly skillListItem: SkillListItemDto;
}

export const SkillRow = (props: SkillRowProps) => {
  const skillRowView = useSkillRow(props);

  return (
    <Collapsible render={<li />}>
      <CollapsibleTrigger
        className="group/row flex w-full min-w-0 items-center gap-1.5 rounded-lg bg-level py-1.5 pr-2 pl-2 text-left transition-colors duration-150 outline-none hover:[--level:1] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        title={props.skillListItem.skillFolderPath}>
        <ChevronRightIcon
          aria-hidden
          className="size-3.5 shrink-0 text-muted-foreground group-data-panel-open/row:rotate-90 motion-ok:transition-transform motion-ok:duration-200"
        />
        <span className="truncate text-foreground">{props.skillListItem.name}</span>
        {skillRowView.skillVersion.label !== "" && (
          <span className="shrink-0 text-xs text-muted-foreground" title={skillRowView.skillVersion.tooltipText}>
            {skillRowView.skillVersion.label}
          </span>
        )}
        {props.areAgentIconsShown && <SkillAgentIcons agentRows={skillRowView.loadingAgentRows} />}
      </CollapsibleTrigger>
      <SkillFileTree
        onOpenFile={skillRowView.openSkillFile}
        relativeFilePaths={props.skillListItem.relativeFilePaths}
      />
    </Collapsible>
  );
};
