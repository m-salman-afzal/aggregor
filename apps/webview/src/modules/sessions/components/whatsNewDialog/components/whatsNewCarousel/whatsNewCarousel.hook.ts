import {useEffect, useState} from "react";

import type {WhatsNewSlide} from "@/modules/sessions/components/whatsNewDialog/whatsNewDialog.type.ts";
import type {CarouselApi} from "@pkg/ui/src/components/base/carousel.tsx";

interface UseWhatsNewCarouselProps {
  readonly slides: readonly WhatsNewSlide[];
}

export const useWhatsNewCarousel = (props: UseWhatsNewCarouselProps) => {
  const [carouselApi, setCarouselApi] = useState<CarouselApi>();
  const [shownSlideIndex, setShownSlideIndex] = useState(0);
  const keepCarouselApi = (shownCarouselApi: CarouselApi) => {
    setCarouselApi(shownCarouselApi);
  };
  const showSlide = (slideIndex: number) => {
    carouselApi?.scrollTo(slideIndex);
  };

  useEffect(() => {
    const readShownSlide = () => {
      if (carouselApi !== undefined) setShownSlideIndex(carouselApi.selectedScrollSnap());
    };
    readShownSlide();
    carouselApi?.on("select", readShownSlide);

    return () => {
      carouselApi?.off("select", readShownSlide);
    };
  }, [carouselApi]);

  return {isLastSlide: shownSlideIndex >= props.slides.length - 1, keepCarouselApi, shownSlideIndex, showSlide};
};
