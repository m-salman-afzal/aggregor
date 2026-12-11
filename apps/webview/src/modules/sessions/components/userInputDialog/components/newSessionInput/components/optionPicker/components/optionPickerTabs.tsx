import {LOADING_SHIMMER} from "@/modules/sessions/sessions.constant.ts";
import {SESSION_LABELS} from "@pkg/constants/src/session.constant.ts";
import {Tabs, TabsList, TabsTrigger} from "@pkg/ui/src/components/base/tabs.tsx";

import type {NewSessionOptionTab} from "@/modules/sessions/components/userInputDialog/components/newSessionInput/newSessionInput.type.ts";

interface OptionPickerTabsProps {
  readonly onShowTab: (tabLabel: string) => void;
  readonly optionTabs: readonly NewSessionOptionTab[];
  readonly shownTabLabel: string;
}

export const OptionPickerTabs = (props: OptionPickerTabsProps) => (
  <Tabs
    className="mx-1.5 mt-1.5"
    onValueChange={(tabLabel: string) => {
      props.onShowTab(tabLabel);
    }}
    value={props.shownTabLabel}>
    <TabsList className="w-full">
      {props.optionTabs.map((optionTab) => (
        <TabsTrigger key={optionTab.label} value={optionTab.label}>
          <span className={optionTab.isLoading ? LOADING_SHIMMER : undefined}>{optionTab.label}</span>
          {optionTab.isLoading && (
            <span className="sr-only" role="status">
              {SESSION_LABELS.FETCHING_REMOTE_BRANCHES}
            </span>
          )}
        </TabsTrigger>
      ))}
    </TabsList>
  </Tabs>
);
