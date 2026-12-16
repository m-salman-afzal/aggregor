import {SKILL_UPDATED_DATE_FORMAT} from "@/modules/sessions/components/skillList/components/skillRow/skillRow.constant.ts";
import {SKILL_LABELS} from "@pkg/constants/src/skill.constant.ts";

import type {SkillListItemDto} from "@/dtos/skill.dto.ts";

export const describeSkillVersion = (skillListItem: SkillListItemDto) => {
  if (skillListItem.version !== "")
    return {
      label: SKILL_LABELS.VERSION(skillListItem.version),
      tooltipText: SKILL_LABELS.VERSION_TOOLTIP(skillListItem.version)
    };
  if (skillListItem.updatedAt === "") return {label: "", tooltipText: ""};
  const updatedDateText = new Date(skillListItem.updatedAt).toLocaleDateString(undefined, SKILL_UPDATED_DATE_FORMAT);

  return {label: updatedDateText, tooltipText: SKILL_LABELS.CLI_UPDATED_TOOLTIP(updatedDateText)};
};
