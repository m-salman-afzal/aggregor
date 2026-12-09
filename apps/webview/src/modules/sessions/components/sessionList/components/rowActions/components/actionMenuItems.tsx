import {Fragment} from "react";

import {ActionMenuItem} from "@/modules/sessions/components/sessionList/components/rowActions/components/actionMenuItem.tsx";
import {MENU_GROUP_CLASSES} from "@/modules/sessions/components/sessionList/components/rowActions/rowActions.constant.ts";
import {DropdownMenuGroup, DropdownMenuSeparator} from "@pkg/ui/src/components/base/dropdown-menu.tsx";

import type {MenuGroup} from "@/modules/sessions/components/sessionList/components/rowActions/rowActions.type.ts";
import type {RowAction} from "@/modules/sessions/sessions.type.ts";

interface ActionMenuItemsProps {
  readonly menuGroups: readonly MenuGroup[];
  readonly onRunAction: (rowAction: RowAction) => void;
}

// Base UI's context menu is built from its menu's parts, so the … menu and the right-click menu draw the same items.
export const ActionMenuItems = (props: ActionMenuItemsProps) =>
  props.menuGroups.map((menuGroup, groupIndex) => (
    <Fragment key={menuGroup.groupKey}>
      {groupIndex > 0 && <DropdownMenuSeparator />}
      <DropdownMenuGroup className={MENU_GROUP_CLASSES[menuGroup.layout]}>
        {menuGroup.rowActions.map((rowAction) => (
          <ActionMenuItem
            key={rowAction.commandId}
            layout={menuGroup.layout}
            onRunAction={props.onRunAction}
            rowAction={rowAction}
          />
        ))}
      </DropdownMenuGroup>
    </Fragment>
  ));
