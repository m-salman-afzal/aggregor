import {cn} from "cn";

import type {WhatsNewSlide} from "@/modules/sessions/components/whatsNewDialog/whatsNewDialog.type.ts";

interface SlideDotsProps {
  readonly onShowSlide: (slideIndex: number) => void;
  readonly shownSlideIndex: number;
  readonly slides: readonly WhatsNewSlide[];
}

export const SlideDots = (props: SlideDotsProps) => (
  <div className="flex flex-1 flex-wrap items-center justify-center gap-1.5">
    {props.slides.map((whatsNewSlide, slideIndex) => (
      <button
        aria-current={slideIndex === props.shownSlideIndex}
        aria-label={whatsNewSlide.title}
        className={cn(
          "size-1.5 rounded-full bg-lift-2 transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring",
          slideIndex === props.shownSlideIndex && "bg-brand"
        )}
        key={whatsNewSlide.slideKey}
        onClick={() => {
          props.onShowSlide(slideIndex);
        }}
        type="button"
      />
    ))}
  </div>
);
