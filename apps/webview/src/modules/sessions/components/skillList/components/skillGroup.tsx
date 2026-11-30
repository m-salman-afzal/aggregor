import {ChevronRightIcon} from "lucide-react";

import {SkillRow} from "@/modules/sessions/components/skillList/components/skillRow/skillRow.tsx";
import {COLLAPSIBLE_PANEL} from "@/modules/sessions/sessions.constant.ts";
import {Collapsible, CollapsibleContent, CollapsibleTrigger} from "@pkg/ui/src/components/base/collapsible.tsx";

import type {SkillListItemDto} from "@/dtos/skill.dto.ts";

interface SkillGroupProps {
  readonly areAgentIconsShown: boolean;
  readonly groupName: string;
  readonly groupTooltip?: string | undefined;
  readonly skills: readonly SkillListItemDto[];
}

export const SkillGroup = (props: SkillGroupProps) => (
  <Collapsible render={<section />}>
    <CollapsibleTrigger
      className="group flex w-full min-w-0 items-center gap-1.5 rounded-lg py-1.5 pr-2 pl-2 text-left font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      title={props.groupTooltip}>
      <ChevronRightIcon
        aria-hidden
        className="size-3.5 shrink-0 text-muted-foreground group-data-panel-open:rotate-90 motion-ok:transition-transform motion-ok:duration-200"
      />
      <span className="truncate">{props.groupName}</span>
    </CollapsibleTrigger>
    <CollapsibleContent className={COLLAPSIBLE_PANEL}>
      <ul className="flex flex-col gap-0.5 pl-5">
        {props.skills.map((skillListItem) => (
          <SkillRow
            areAgentIconsShown={props.areAgentIconsShown}
            key={skillListItem.skillFilePath}
            skillListItem={skillListItem}
          />
        ))}
      </ul>
    </CollapsibleContent>
  </Collapsible>
);
