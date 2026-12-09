import {Array, Context, Effect, Equal, Layer, Result} from "effect";

import {SettingChangeDtoSchema, VsCodeLookChangeDtoSchema, VsCodeLookDtoSchema} from "@/dtos/settings.dto.ts";
import {ISettingsConfig} from "@/interfaces/settings.config.interface.ts";
import {IWorkspaceInfraService} from "@/interfaces/workspace.infraService.interface.ts";
import {SETTINGS_SECTION} from "@pkg/constants/src/app.constant.ts";
import {VSCODE_LOOK} from "@pkg/constants/src/settings.constant.ts";

import type {UpdateSettingRequestDto} from "@/dtos/settings.dto.ts";

export class SettingsService extends Context.Service<SettingsService>()(
  "aggregor-app/application/services/settings.service/SettingsService",
  {
    make: Effect.fn("SettingsService.make")(function* () {
      const settingsConfig = yield* ISettingsConfig;
      const workspaceInfraService = yield* IWorkspaceInfraService;

      const updateSetting = Effect.fn("SettingsService.updateSetting")(function* (request: UpdateSettingRequestDto) {
        const previousValue = yield* settingsConfig.saveUserSetting(SETTINGS_SECTION, request.setting, request.value);

        return SettingChangeDtoSchema.make({
          newValue: request.value,
          previousValue,
          settingId: `${SETTINGS_SECTION}.${request.setting}`
        });
      });

      const getSettings = Effect.fn("SettingsService.getSettings")(function* () {
        return yield* settingsConfig.readAggregorSettings;
      });

      const readVsCodeLookSetting = Effect.fn("SettingsService.readVsCodeLookSetting")(function* (
        lookSetting: (typeof VSCODE_LOOK.SETTINGS)[number]
      ) {
        const currentValueResult = yield* Effect.result(
          settingsConfig.readVsCodeSettingValue(lookSetting.settingsSection, lookSetting.settingKey)
        );

        return Result.map(currentValueResult, (currentValue) => ({
          currentValue,
          lookSetting,
          settingId: `${lookSetting.settingsSection}.${lookSetting.settingKey}`
        }));
      });

      // A setting this VS Code lacks is left out, since VS Code refuses to save it.
      const listVsCodeLookSettingsToChange = Effect.fn("SettingsService.listVsCodeLookSettingsToChange")(function* () {
        const lookSettingResults = yield* Effect.forEach(
          VSCODE_LOOK.SETTINGS,
          (lookSetting) => readVsCodeLookSetting(lookSetting),
          {concurrency: "unbounded"}
        );

        return Array.filter(
          Array.getSuccesses(lookSettingResults),
          (lookSettingReading) =>
            !Equal.equals(lookSettingReading.currentValue, lookSettingReading.lookSetting.settingValue)
        );
      });

      const readVsCodeLook = Effect.fn("SettingsService.readVsCodeLook")(function* () {
        const lookSettingsToChange = yield* listVsCodeLookSettingsToChange();

        return VsCodeLookDtoSchema.make({
          changes: Array.map(lookSettingsToChange, (lookSettingReading) =>
            VsCodeLookChangeDtoSchema.make({
              currentValue: lookSettingReading.currentValue,
              lookValue: lookSettingReading.lookSetting.settingValue,
              settingId: lookSettingReading.settingId
            })
          ),
          isLayoutApplied: !Array.some(lookSettingsToChange, (lookSettingReading) =>
            Array.contains(VSCODE_LOOK.LAYOUT_SETTING_IDS, lookSettingReading.settingId)
          )
        });
      });

      const applyVsCodeLook = Effect.fn("SettingsService.applyVsCodeLook")(function* () {
        const lookSettingsToChange = yield* listVsCodeLookSettingsToChange();
        const settingChanges = yield* Effect.forEach(
          lookSettingsToChange,
          (lookSettingReading) =>
            Effect.map(
              settingsConfig.saveUserSetting(
                lookSettingReading.lookSetting.settingsSection,
                lookSettingReading.lookSetting.settingKey,
                lookSettingReading.lookSetting.settingValue
              ),
              (previousValue) =>
                SettingChangeDtoSchema.make({
                  newValue: lookSettingReading.lookSetting.settingValue,
                  previousValue,
                  settingId: lookSettingReading.settingId
                })
            ),
          {concurrency: "unbounded"}
        );
        yield* workspaceInfraService.alignPanelRight;

        return settingChanges;
      });

      return {
        applyVsCodeLook: applyVsCodeLook(),
        getSettings: getSettings(),
        readVsCodeLook: readVsCodeLook(),
        updateSetting
      };
    })
  }
) {
  public static readonly layer = Layer.effect(this, this.make());
}
