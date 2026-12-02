import {QuestionDetailList} from "@/modules/sessions/components/userInputDialog/components/questionDetailList.tsx";
import {APP_LABELS} from "@pkg/constants/src/app.constant.ts";
import {Button} from "@pkg/ui/src/components/base/button.tsx";
import {DialogDescription} from "@pkg/ui/src/components/base/dialog.tsx";

import type {USER_INPUT_TAGS} from "@/modules/sessions/sessions.constant.ts";
import type {UserInput} from "@/modules/sessions/sessions.type.ts";

interface QuestionInputProps {
  readonly onCancel: () => void;
  readonly onChoose: (answerId: string, isSecondaryAction: boolean) => void;
  readonly userInput: Extract<UserInput, {readonly _tag: typeof USER_INPUT_TAGS.QUESTION}>;
}

// Cancel comes first, so it takes the focus.
export const QuestionInput = (props: QuestionInputProps) => (
  <>
    <DialogDescription className="flex flex-col gap-1 text-pretty text-foreground/80">
      {props.userInput.answers.map((answer) => (
        <span key={answer.answerId}>{answer.consequence}</span>
      ))}
    </DialogDescription>
    {props.userInput.details === undefined ? undefined : <QuestionDetailList details={props.userInput.details} />}
    <div className="flex flex-wrap justify-end gap-2">
      <Button onClick={props.onCancel} size="sm" variant="soft">
        {props.userInput.cancelLabel ?? APP_LABELS.CANCEL}
      </Button>
      {props.userInput.answers.map((answer) => (
        <Button
          key={answer.answerId}
          onClick={() => {
            props.onChoose(answer.answerId, false);
          }}
          size="sm"
          variant={answer.isDestructive ? "destructive" : "default"}>
          {answer.label}
        </Button>
      ))}
    </div>
  </>
);
