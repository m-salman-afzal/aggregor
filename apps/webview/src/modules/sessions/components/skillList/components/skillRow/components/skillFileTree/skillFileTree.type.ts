export interface SkillFileTreeItem {
  readonly childItems: readonly SkillFileTreeItem[];
  readonly name: string;
  readonly relativePath: string;
}
