import {useSessionsStore} from "@/modules/sessions/stores/sessions/sessions.store.ts";

export const useSkillList = () => {
  const isOpen = useSessionsStore({selectFromState: (sessionsState) => sessionsState.isSkillListOpen});
  const skillList = useSessionsStore({selectFromState: (sessionsState) => sessionsState.skillList});
  const setOpen = useSessionsStore({selectFromState: (sessionsState) => sessionsState.setSkillListOpen});
  const globalSkills = skillList === undefined ? [] : skillList.globalSkills;
  const projectGroups = skillList === undefined ? [] : skillList.projectGroups;

  return {
    globalSkills,
    isEmpty: skillList !== undefined && globalSkills.length === 0 && projectGroups.length === 0,
    isLoading: skillList === undefined,
    isOpen,
    projectGroups,
    setOpen
  };
};
