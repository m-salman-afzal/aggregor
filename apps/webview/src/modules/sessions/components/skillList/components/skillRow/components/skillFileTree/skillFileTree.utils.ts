import type {SkillFileTreeItem} from "@/modules/sessions/components/skillList/components/skillRow/components/skillFileTree/skillFileTree.type.ts";

const readFirstName = (relativePath: string) => {
  const separatorIndex = relativePath.indexOf("/");

  return separatorIndex === -1 ? relativePath : relativePath.slice(0, separatorIndex);
};

const compareTreeItems = (firstItem: SkillFileTreeItem, secondItem: SkillFileTreeItem) =>
  Number(secondItem.childItems.length > 0) - Number(firstItem.childItems.length > 0) ||
  firstItem.name.localeCompare(secondItem.name);

// Folders come first, each level sorted by name; a folder is listed only when it holds a file.
export const buildSkillFileTree = (
  relativeFilePaths: readonly string[],
  parentPath = ""
): readonly SkillFileTreeItem[] =>
  Array.from(new Set(relativeFilePaths.map(readFirstName)), (firstName) => {
    const relativePath = parentPath === "" ? firstName : `${parentPath}/${firstName}`;
    const childFilePaths = relativeFilePaths
      .filter((relativeFilePath) => relativeFilePath.startsWith(`${firstName}/`))
      .map((relativeFilePath) => relativeFilePath.slice(firstName.length + 1));

    return {childItems: buildSkillFileTree(childFilePaths, relativePath), name: firstName, relativePath};
  }).toSorted(compareTreeItems);
