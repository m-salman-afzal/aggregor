import {SkillGroup} from "@/modules/sessions/components/skillList/components/skillGroup.tsx";
import {SKILL_LABELS} from "@pkg/constants/src/skill.constant.ts";

import type {SkillListDto} from "@/dtos/skill.dto.ts";

interface SkillGroupsProps {
  readonly globalSkills: SkillListDto["globalSkills"];
  readonly projectGroups: SkillListDto["projectGroups"];
}

export const SkillGroups = (props: SkillGroupsProps) => (
  <div className="flex flex-col gap-1.5 pb-2 pl-1.5 empty:hidden">
    {props.globalSkills.length > 0 && (
      <SkillGroup areAgentIconsShown={false} groupName={SKILL_LABELS.GLOBAL_GROUP} skills={props.globalSkills} />
    )}
    {props.projectGroups.map((projectGroup) => (
      <SkillGroup
        areAgentIconsShown
        groupName={projectGroup.projectName}
        groupTooltip={projectGroup.projectPath}
        key={projectGroup.projectPath}
        skills={projectGroup.skills}
      />
    ))}
  </div>
);
