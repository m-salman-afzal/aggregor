import {MENU_ITEM_CLASSES} from "@/modules/sessions/components/sessionList/components/rowActions/rowActions.constant.ts";
import {MENU_GROUP_LAYOUTS} from "@/modules/sessions/sessions.constant.ts";
import {DropdownMenuItem} from "@pkg/ui/src/components/base/dropdown-menu.tsx";

import type {MenuGroupLayout, RowAction} from "@/modules/sessions/sessions.type.ts";

interface ActionMenuItemProps {
  readonly layout: MenuGroupLayout;
  readonly onRunAction: (rowAction: RowAction) => void;
  readonly rowAction: RowAction;
}

export const ActionMenuItem = (props: ActionMenuItemProps) => {
  const isIconOnly = props.layout === MENU_GROUP_LAYOUTS.ICON_BUTTONS;
  const shownLabel = props.rowAction.shortLabel ?? props.rowAction.label;

  return (
    <DropdownMenuItem
      aria-label={isIconOnly || shownLabel !== props.rowAction.label ? props.rowAction.label : undefined}
      className={MENU_ITEM_CLASSES[props.layout]}
      disabled={props.rowAction.isDisabled === true}
      onClick={() => {
        props.onRunAction(props.rowAction);
      }}
      title={isIconOnly ? props.rowAction.label : undefined}
      variant={props.rowAction.isDestructive === true ? "destructive" : "default"}>
      <props.rowAction.icon aria-hidden />
      {!isIconOnly && shownLabel}
    </DropdownMenuItem>
  );
};
