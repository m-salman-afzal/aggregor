import {FileIcon} from "lucide-react";

import type {SkillFileTreeItem} from "@/modules/sessions/components/skillList/components/skillRow/components/skillFileTree/skillFileTree.type.ts";

interface SkillFileButtonProps {
  readonly onOpenFile: (relativeFilePath: string) => void;
  readonly skillFileTreeItem: SkillFileTreeItem;
}

export const SkillFileButton = (props: SkillFileButtonProps) => (
  <button
    className="flex w-full min-w-0 items-center gap-1.5 rounded-md px-1 py-0.5 text-left text-foreground/80 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    onClick={() => {
      props.onOpenFile(props.skillFileTreeItem.relativePath);
    }}
    type="button">
    <FileIcon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
    <span className="truncate">{props.skillFileTreeItem.name}</span>
  </button>
);
