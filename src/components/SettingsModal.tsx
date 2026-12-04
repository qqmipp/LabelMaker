import React, { useRef } from 'react';
import { X } from 'lucide-react';
import { MAX_HEAD_BYTES, getTapeSpecs, pxToMm } from '../types';
import type { AppSettings, CutStyle, TapeWidthKey } from '../types';
import type { DictKey } from '../i18n/translations';

interface SettingsModalProps {
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  open: boolean;
  settings: AppSettings;
  tapeWidth: TapeWidthKey;
  onChangeSettings: (patch: Partial<AppSettings>) => void;
  onExportSettings: () => void;
  onImportSettingsFile: (file: File) => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  t,
  open,
  settings,
  tapeWidth,
  onChangeSettings,
  onExportSettings,
  onImportSettingsFile,
  onResetDefaults,
  onClose,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  if (!open) return null;

  const maxTab = MAX_HEAD_BYTES - getTapeSpecs(tapeWidth).bytesPerLine;
  const clampedTab = Math.min(settings.dotTab, maxTab);

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl max-h-[88vh] rounded-xl bg-white dark:bg-[#141820] border border-slate-200 dark:border-[#2e3545] shadow-2xl flex flex-col overflow-hidden text-xs">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-[#262d3b] flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t('settingsTitle')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-[#212734] text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1">
              <span className="text-slate-600 dark:text-slate-300 font-mono-num">
                {t('dotTabLabel')}: {clampedTab}
              </span>
              <input
                type="range"
                min={0}
                max={maxTab}
                value={clampedTab}
                onChange={(e) => onChangeSettings({ dotTab: parseInt(e.target.value, 10) || 0 })}
                className="accent-blue-600"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-slate-600 dark:text-slate-300">{t('densityLabel')}</span>
              <select
                value={String(settings.density)}
                onChange={(e) => onChangeSettings({ density: parseInt(e.target.value, 10) || 52 })}
                className="studio-input px-2 py-1.5"
              >
                <option value="49">{t('densityLight')}</option>
                <option value="52">{t('densityNormal')}</option>
                <option value="55">{t('densityDark')}</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-slate-600 dark:text-slate-300 font-mono-num">
                {t('pacingLabel')}: {settings.usbPacing} ms
              </span>
              <input
                type="range"
                min={0}
                max={10}
                value={settings.usbPacing}
                onChange={(e) => onChangeSettings({ usbPacing: parseInt(e.target.value, 10) || 0 })}
                className="accent-blue-600"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-slate-600 dark:text-slate-300 font-mono-num">
                {t('defThreshLabel')}: {settings.defThreshold}
              </span>
              <input
                type="range"
                min={10}
                max={250}
                value={settings.defThreshold}
                onChange={(e) => onChangeSettings({ defThreshold: parseInt(e.target.value, 10) || 160 })}
                className="accent-blue-600"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-slate-600 dark:text-slate-300 font-mono-num">
                {t('defSpacerPxLabel')}: {settings.defSpacerPx} px ({pxToMm(settings.defSpacerPx)} mm)
              </span>
              <input
                type="number"
                min={1}
                max={300}
                value={settings.defSpacerPx}
                onChange={(e) =>
                  onChangeSettings({
                    defSpacerPx: Math.max(1, Math.min(300, parseInt(e.target.value, 10) || 1)),
                  })
                }
                className="studio-input px-2 py-1.5 font-mono-num"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-slate-600 dark:text-slate-300">{t('defCutStyleLabel')}</span>
              <select
                value={settings.defCutStyle}
                onChange={(e) => onChangeSettings({ defCutStyle: e.target.value as CutStyle })}
                className="studio-input px-2 py-1.5"
              >
                <option value="dashed">{t('cutDashed')}</option>
                <option value="solid">{t('cutSolid')}</option>
                <option value="ticks">{t('cutTicks')}</option>
                <option value="dot">{t('cutDot')}</option>
                <option value="blank">{t('cutBlank')}</option>
              </select>
            </label>
          </div>

          <hr className="border-slate-200 dark:border-[#262d3b]" />

          <div className="flex flex-col gap-2">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.mirrorX}
                onChange={(e) => onChangeSettings({ mirrorX: e.target.checked })}
                className="accent-blue-600"
              />
              <span>{t('mirrorXLabel')}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.flipY}
                onChange={(e) => onChangeSettings({ flipY: e.target.checked })}
                className="accent-blue-600"
              />
              <span>{t('flipYLabel')}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.defAutoCrop}
                onChange={(e) => onChangeSettings({ defAutoCrop: e.target.checked })}
                className="accent-blue-600"
              />
              <span>{t('defAutoCropLabel')}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.defCutMark}
                onChange={(e) => onChangeSettings({ defCutMark: e.target.checked })}
                className="accent-blue-600"
              />
              <span>{t('defCutMarkLabel')}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.macUsbHubSafeMode}
                onChange={(e) => onChangeSettings({ macUsbHubSafeMode: e.target.checked })}
                className="accent-blue-600"
              />
              <span>{t('macUsbHubSafeLabel')}</span>
            </label>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 dark:border-[#262d3b] bg-slate-50 dark:bg-[#191e28] flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onExportSettings}
              className="px-2.5 py-1.5 rounded-md bg-slate-200 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] font-medium"
            >
              {t('btnExportSettings')}
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-2.5 py-1.5 rounded-md bg-slate-200 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] font-medium"
            >
              {t('btnImportSettings')}
            </button>
            <button
              type="button"
              onClick={onResetDefaults}
              className="px-2.5 py-1.5 rounded-md bg-red-600/15 hover:bg-red-600/25 text-red-600 dark:text-red-400 font-medium"
            >
              {t('btnResetSettings')}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportSettingsFile(f);
                e.target.value = '';
              }}
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold"
          >
            {t('btnClose')}
          </button>
        </div>
      </div>
    </div>
  );
};
