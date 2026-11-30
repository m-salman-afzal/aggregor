import {ChevronRightIcon} from "lucide-react";

import {SkillFileButton} from "@/modules/sessions/components/skillList/components/skillRow/components/skillFileTree/components/skillFileButton.tsx";
import {COLLAPSIBLE_PANEL} from "@/modules/sessions/sessions.constant.ts";
import {Collapsible, CollapsibleContent, CollapsibleTrigger} from "@pkg/ui/src/components/base/collapsible.tsx";

import type {SkillFileTreeItem} from "@/modules/sessions/components/skillList/components/skillRow/components/skillFileTree/skillFileTree.type.ts";

interface SkillFileNodeProps {
  readonly onOpenFile: (relativeFilePath: string) => void;
  readonly skillFileTreeItem: SkillFileTreeItem;
}

export const SkillFileNode = (props: SkillFileNodeProps) => (
  <li title={props.skillFileTreeItem.relativePath}>
    {props.skillFileTreeItem.childItems.length === 0 ? (
      <SkillFileButton onOpenFile={props.onOpenFile} skillFileTreeItem={props.skillFileTreeItem} />
    ) : (
      <Collapsible>
        <CollapsibleTrigger className="group/folder flex w-full min-w-0 items-center gap-1.5 rounded-md px-1 py-0.5 text-left text-foreground/80 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
          <ChevronRightIcon
            aria-hidden
            className="size-3.5 shrink-0 text-muted-foreground group-data-panel-open/folder:rotate-90 motion-ok:transition-transform motion-ok:duration-200"
          />
          <span className="truncate">{props.skillFileTreeItem.name}</span>
        </CollapsibleTrigger>
        <CollapsibleContent className={COLLAPSIBLE_PANEL}>
          <ul className="flex flex-col pl-5">
            {props.skillFileTreeItem.childItems.map((childItem) => (
              <SkillFileNode key={childItem.relativePath} onOpenFile={props.onOpenFile} skillFileTreeItem={childItem} />
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    )}
  </li>
);
