import {SlideDots} from "@/modules/sessions/components/whatsNewDialog/components/whatsNewCarousel/components/slideDots.tsx";
import {WhatsNewSlideCard} from "@/modules/sessions/components/whatsNewDialog/components/whatsNewCarousel/components/whatsNewSlideCard.tsx";
import {useWhatsNewCarousel} from "@/modules/sessions/components/whatsNewDialog/components/whatsNewCarousel/whatsNewCarousel.hook.ts";
import {WHATS_NEW_LABELS} from "@pkg/constants/src/whatsNew.constant.ts";
import {Button} from "@pkg/ui/src/components/base/button.tsx";
import {Carousel, CarouselContent, CarouselNext, CarouselPrevious} from "@pkg/ui/src/components/base/carousel.tsx";

import type {WhatsNewSlide} from "@/modules/sessions/components/whatsNewDialog/whatsNewDialog.type.ts";

interface WhatsNewCarouselProps {
  readonly onClose: () => void;
  readonly slides: readonly WhatsNewSlide[];
}

export const WhatsNewCarousel = (props: WhatsNewCarouselProps) => {
  const whatsNewCarouselView = useWhatsNewCarousel(props);

  return (
    <Carousel setApi={whatsNewCarouselView.keepCarouselApi}>
      <CarouselContent>
        {props.slides.map((whatsNewSlide) => (
          <WhatsNewSlideCard key={whatsNewSlide.slideKey} whatsNewSlide={whatsNewSlide} />
        ))}
      </CarouselContent>
      <div className="mt-3 flex items-center gap-2">
        <CarouselPrevious className="static translate-none" variant="soft" />
        <SlideDots
          onShowSlide={whatsNewCarouselView.showSlide}
          shownSlideIndex={whatsNewCarouselView.shownSlideIndex}
          slides={props.slides}
        />
        {whatsNewCarouselView.isLastSlide ? (
          <Button onClick={props.onClose} size="sm">
            {WHATS_NEW_LABELS.CLOSE}
          </Button>
        ) : (
          <CarouselNext className="static translate-none" variant="soft" />
        )}
      </div>
    </Carousel>
  );
};
