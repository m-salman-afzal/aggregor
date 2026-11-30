import {SkillFileNode} from "@/modules/sessions/components/skillList/components/skillRow/components/skillFileTree/components/skillFileNode.tsx";
import {buildSkillFileTree} from "@/modules/sessions/components/skillList/components/skillRow/components/skillFileTree/skillFileTree.utils.ts";
import {COLLAPSIBLE_PANEL} from "@/modules/sessions/sessions.constant.ts";
import {CollapsibleContent} from "@pkg/ui/src/components/base/collapsible.tsx";

interface SkillFileTreeProps {
  readonly onOpenFile: (relativeFilePath: string) => void;
  readonly relativeFilePaths: readonly string[];
}

export const SkillFileTree = (props: SkillFileTreeProps) => (
  <CollapsibleContent className={COLLAPSIBLE_PANEL}>
    <ul className="mb-1.5 flex flex-col pr-2 pl-6 text-xs">
      {buildSkillFileTree(props.relativeFilePaths).map((skillFileTreeItem) => (
        <SkillFileNode
          key={skillFileTreeItem.relativePath}
          onOpenFile={props.onOpenFile}
          skillFileTreeItem={skillFileTreeItem}
        />
      ))}
    </ul>
  </CollapsibleContent>
);
