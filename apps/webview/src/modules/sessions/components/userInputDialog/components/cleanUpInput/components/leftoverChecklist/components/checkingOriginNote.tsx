import {LOADING_SHIMMER} from "@/modules/sessions/sessions.constant.ts";
import {LEFTOVER_LABELS} from "@pkg/constants/src/git.constant.ts";
import {DialogDescription} from "@pkg/ui/src/components/base/dialog.tsx";

export const CheckingOriginNote = () => (
  <DialogDescription className="text-muted-foreground">
    <span className={LOADING_SHIMMER}>{LEFTOVER_LABELS.CHECKING_ORIGIN}</span>
  </DialogDescription>
);
