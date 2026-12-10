import {LoaderCircleIcon} from "lucide-react";

import {LEFTOVER_LABELS} from "@pkg/constants/src/git.constant.ts";
import {DialogDescription} from "@pkg/ui/src/components/base/dialog.tsx";

export const CheckingOriginNote = () => (
  <DialogDescription className="flex items-center gap-1.5 text-muted-foreground">
    <LoaderCircleIcon aria-hidden className="size-3.5 motion-ok:animate-spin" />
    {LEFTOVER_LABELS.CHECKING_ORIGIN}
  </DialogDescription>
);
