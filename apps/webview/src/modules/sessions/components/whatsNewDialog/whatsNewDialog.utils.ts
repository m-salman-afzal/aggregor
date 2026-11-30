import {WHATS_NEW_LABELS} from "@pkg/constants/src/whatsNew.constant.ts";

import type {WhatsNewSlide} from "@/modules/sessions/components/whatsNewDialog/whatsNewDialog.type.ts";
import type {WhatsNewReleaseRowData} from "@/views/sessions/sessions.view.type.ts";

export const listWhatsNewSlides = (whatsNewReleases: readonly WhatsNewReleaseRowData[]): readonly WhatsNewSlide[] =>
  whatsNewReleases.flatMap((whatsNewRelease) =>
    whatsNewRelease.items.map((whatsNewItem, itemIndex) => ({
      clipUri: whatsNewItem.clipUri,
      description: whatsNewItem.description,
      slideKey: `${whatsNewRelease.isUnreleased ? "unreleased" : whatsNewRelease.version}-${String(itemIndex)}`,
      title: whatsNewItem.title,
      versionLabel: whatsNewRelease.isUnreleased
        ? WHATS_NEW_LABELS.UNRELEASED
        : WHATS_NEW_LABELS.VERSION(whatsNewRelease.version)
    }))
  );
