import {listWhatsNewSlides} from "@/modules/sessions/components/whatsNewDialog/whatsNewDialog.utils.ts";
import {useSessionsStore} from "@/modules/sessions/stores/sessions/sessions.store.ts";

export const useWhatsNewDialog = () => {
  const whatsNewReleases = useSessionsStore({selectFromState: (sessionsState) => sessionsState.whatsNewReleases});
  const closeWhatsNew = useSessionsStore({selectFromState: (sessionsState) => sessionsState.closeWhatsNew});
  const isUserInputShown = useSessionsStore({
    selectFromState: (sessionsState) => sessionsState.userInput !== undefined
  });
  const slides = listWhatsNewSlides(whatsNewReleases);
  const closeOnDismiss = (isOpen: boolean) => {
    if (!isOpen) closeWhatsNew();
  };

  return {closeOnDismiss, closeWhatsNew, isOpen: slides.length > 0 && !isUserInputShown, slides};
};
