import {WhatsNewCarousel} from "@/modules/sessions/components/whatsNewDialog/components/whatsNewCarousel/whatsNewCarousel.tsx";
import {useWhatsNewDialog} from "@/modules/sessions/components/whatsNewDialog/whatsNewDialog.hook.ts";
import {WHATS_NEW_LABELS} from "@pkg/constants/src/whatsNew.constant.ts";
import {Dialog, DialogContent, DialogTitle} from "@pkg/ui/src/components/base/dialog.tsx";

export const WhatsNewDialog = () => {
  const whatsNewDialogView = useWhatsNewDialog();

  return (
    <Dialog onOpenChange={whatsNewDialogView.closeOnDismiss} open={whatsNewDialogView.isOpen}>
      <DialogContent showCloseButton={false}>
        <DialogTitle className="text-[0.9375rem] leading-snug font-semibold text-foreground-strong">
          {WHATS_NEW_LABELS.TITLE}
        </DialogTitle>
        <WhatsNewCarousel onClose={whatsNewDialogView.closeWhatsNew} slides={whatsNewDialogView.slides} />
      </DialogContent>
    </Dialog>
  );
};
