import {APPEARANCE, USER_INPUT_TAGS} from "@/modules/sessions/sessions.constant.ts";
import {runCommandOnHost} from "@/modules/sessions/sessions.service.ts";
import {VSCODE_LOOK_COMMANDS, VSCODE_LOOK_LABELS} from "@pkg/constants/src/settings.constant.ts";

import type {VsCodeLookDto} from "@/dtos/settings.dto.ts";
import type {UserInput} from "@/modules/sessions/sessions.type.ts";

export const getAccentName = (accentColor: string) =>
  accentColor.startsWith(APPEARANCE.CUSTOM_ACCENT_PREFIX) ? APPEARANCE.CUSTOM_ACCENT : accentColor;

export const makeAppearanceCss = (fontSize: number, accentColor: string) =>
  accentColor.startsWith(APPEARANCE.CUSTOM_ACCENT_PREFIX)
    ? `${APPEARANCE.FONT_SIZE_CSS(fontSize)}${APPEARANCE.ACCENT_CSS(accentColor)}`
    : APPEARANCE.FONT_SIZE_CSS(fontSize);

export const makeVsCodeLookQuestion = (vsCodeLook: VsCodeLookDto): UserInput => ({
  _tag: USER_INPUT_TAGS.QUESTION,
  answers: [
    {
      answerId: VSCODE_LOOK_COMMANDS.APPLY,
      consequence: VSCODE_LOOK_LABELS.OFFER_CONSEQUENCE,
      isDestructive: false,
      label: VSCODE_LOOK_LABELS.APPLY
    }
  ],
  cancelLabel: VSCODE_LOOK_LABELS.NOT_NOW,
  details: vsCodeLook.changes.map((vsCodeLookChange) => ({
    description: VSCODE_LOOK_LABELS.VALUE_CHANGE(
      JSON.stringify(vsCodeLookChange.currentValue),
      JSON.stringify(vsCodeLookChange.lookValue)
    ),
    label: vsCodeLookChange.settingId
  })),
  onConfirm: () => {
    runCommandOnHost(VSCODE_LOOK_COMMANDS.APPLY);
  },
  title: VSCODE_LOOK_LABELS.OFFER_TITLE
});
