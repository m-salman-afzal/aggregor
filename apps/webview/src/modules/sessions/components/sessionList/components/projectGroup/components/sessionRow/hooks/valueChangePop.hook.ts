import {useState} from "react";

import {VALUE_CHANGE_POP} from "@/modules/sessions/components/sessionList/components/projectGroup/components/sessionRow/sessionRow.constant.ts";

interface UseValueChangePopProps {
  readonly watchedValue: string;
}

// Only a change pops, so a row that is drawn for the first time stays still.
export const useValueChangePop = (props: UseValueChangePopProps) => {
  const [shownValue, setShownValue] = useState(props.watchedValue);
  const [changeCount, setChangeCount] = useState(0);
  if (shownValue !== props.watchedValue) {
    setShownValue(props.watchedValue);
    setChangeCount(changeCount + 1);
  }

  return {popClassName: changeCount > 0 ? VALUE_CHANGE_POP : undefined, popKey: changeCount};
};
