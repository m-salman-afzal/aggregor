import {describeSkillVersion} from "@/modules/sessions/components/skillList/components/skillRow/skillRow.utils.ts";
import {runCommandOnHost} from "@/modules/sessions/sessions.service.ts";
import {useSessionsStore} from "@/modules/sessions/stores/sessions/sessions.store.ts";
import {SKILL_COMMANDS} from "@pkg/constants/src/skill.constant.ts";

import type {SkillListItemDto} from "@/dtos/skill.dto.ts";

interface UseSkillRowProps {
  readonly skillListItem: SkillListItemDto;
}

export const useSkillRow = (props: UseSkillRowProps) => {
  const agentRows = useSessionsStore({selectFromState: (sessionsState) => sessionsState.agentRows});
  const loadingAgentRows = agentRows.filter((agentRow) =>
    props.skillListItem.agentIds.includes(agentRow.agentListItem.agentId)
  );
  const openSkillFile = (relativeFilePath: string) => {
    runCommandOnHost(SKILL_COMMANDS.OPEN, {
      skillFilePath: `${props.skillListItem.skillFolderPath}/${relativeFilePath}`
    });
  };

  const skillVersion = describeSkillVersion(props.skillListItem);

  return {loadingAgentRows, openSkillFile, skillVersion};
};
