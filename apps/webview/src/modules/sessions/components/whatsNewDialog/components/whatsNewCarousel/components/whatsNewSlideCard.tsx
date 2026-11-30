import {CarouselItem} from "@pkg/ui/src/components/base/carousel.tsx";

import type {WhatsNewSlide} from "@/modules/sessions/components/whatsNewDialog/whatsNewDialog.type.ts";

interface WhatsNewSlideCardProps {
  readonly whatsNewSlide: WhatsNewSlide;
}

export const WhatsNewSlideCard = (props: WhatsNewSlideCardProps) => (
  <CarouselItem className="flex flex-col gap-2">
    {props.whatsNewSlide.clipUri !== undefined && (
      <img
        alt={props.whatsNewSlide.title}
        className="max-h-64 w-full rounded-lg bg-lift-1 object-contain"
        src={props.whatsNewSlide.clipUri}
      />
    )}
    <span className="text-xs font-medium text-muted-foreground">{props.whatsNewSlide.versionLabel}</span>
    <h3 className="text-sm font-semibold text-foreground-strong">{props.whatsNewSlide.title}</h3>
    <p className="text-pretty text-foreground/80">{props.whatsNewSlide.description}</p>
  </CarouselItem>
);
