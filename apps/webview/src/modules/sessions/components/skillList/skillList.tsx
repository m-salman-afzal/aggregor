import {DockTrigger} from "@/modules/sessions/components/dockTrigger.tsx";
import {FoldingDock} from "@/modules/sessions/components/foldingDock.tsx";
import {SkillGroups} from "@/modules/sessions/components/skillList/components/skillGroups.tsx";
import {useSkillList} from "@/modules/sessions/components/skillList/skillList.hook.ts";
import {LOADING_SHIMMER} from "@/modules/sessions/sessions.constant.ts";
import {SKILL_LABELS} from "@pkg/constants/src/skill.constant.ts";

export const SkillList = () => {
  const skillListView = useSkillList();

  return (
    <FoldingDock
      header={
        <div className="mx-1.5 mb-1.5 flex">
          <DockTrigger title={SKILL_LABELS.TITLE} />
        </div>
      }
      isOpen={skillListView.isOpen}
      onOpenChange={skillListView.setOpen}>
      {skillListView.isLoading && (
        <p className="px-3 pt-1 pb-3 text-muted-foreground">
          <span className={LOADING_SHIMMER}>{SKILL_LABELS.LOADING}</span>
        </p>
      )}
      {skillListView.isEmpty && <p className="px-3 pt-1 pb-3 text-muted-foreground">{SKILL_LABELS.EMPTY}</p>}
      <SkillGroups globalSkills={skillListView.globalSkills} projectGroups={skillListView.projectGroups} />
    </FoldingDock>
  );
};
