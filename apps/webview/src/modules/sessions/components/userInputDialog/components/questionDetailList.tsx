import type {UserInputDetail} from "@/modules/sessions/sessions.type.ts";

interface QuestionDetailListProps {
  readonly details: readonly UserInputDetail[];
}

export const QuestionDetailList = (props: QuestionDetailListProps) => (
  <ul className="scrollbar-minimal flex max-h-64 flex-col gap-3 overflow-y-auto text-xs">
    {props.details.map((detail) => (
      <li className="flex flex-col gap-0.5" key={detail.label}>
        <span className="font-mono break-all text-foreground/80">{detail.label}</span>
        <span className="font-mono break-all text-foreground/60">{detail.description}</span>
      </li>
    ))}
  </ul>
);
