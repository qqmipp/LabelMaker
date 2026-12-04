import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  ExternalLink,
  FileCode2,
  HelpCircle,
  Laptop,
  Printer,
  Usb,
  X,
} from 'lucide-react';
import { detectPlatform } from '../engine/dymoPrinter';
import type { ActivePrinterConnection } from '../engine/dymoPrinter';
import type { AppSettings } from '../types';
import type { DictKey } from '../i18n/translations';

interface PrinterModalProps {
  open: boolean;
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  connection: ActivePrinterConnection | null;
  connMessage: string;
  connTone: 'muted' | 'ok' | 'err';
  settings: AppSettings;
  hasItems: boolean;
  onClose: () => void;
  onConnectWebHid: () => Promise<boolean>;
  onConnectWebUsb: () => Promise<boolean>;
  onSelectMacOsPrint: () => void;
  onPrintMacOsNow: () => void;
  onExportPng: () => void;
  onDownloadOfflineHtml: () => void;
  onChangeSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

export const PrinterModal: React.FC<PrinterModalProps> = ({
  open,
  t,
  connection,
  connMessage,
  connTone,
  settings,
  hasItems,
  onClose,
  onConnectWebHid,
  onConnectWebUsb,
  onSelectMacOsPrint,
  onPrintMacOsNow,
  onExportPng,
  onDownloadOfflineHtml,
  onChangeSetting,
}) => {
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const platform = detectPlatform();
  const iframeBlocked =
    platform.isEmbeddedIframe &&
    (!platform.isHidAllowedByPolicy || !platform.isUsbAllowedByPolicy);
  const showIframeHint = platform.isEmbeddedIframe && platform.hasWebHid;
  const osLabel = platform.isMacOS ? 'macOS' : platform.isWindows ? 'Windows' : 'Desktop';
  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl bg-white dark:bg-[#141820] border border-slate-200 dark:border-[#374154] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-[#262d3b] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Usb className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t('printerModalTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-[#212734]"
            aria-label={t('btnClose')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto flex flex-col gap-3.5 text-xs">
          {/* Detected Platform Summary */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#191e28] border border-slate-200 dark:border-[#262d3b]">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <Laptop className="w-4 h-4 text-slate-500 shrink-0" />
              <span>
                {osLabel} ·{' '}
                {platform.isSafari
                  ? 'Safari (CUPS / 1:1 Print)'
                  : platform.hasWebHid
                    ? 'Chrome / Edge (WebHID + WebUSB)'
                    : 'Standard Browser'}
              </span>
            </div>
            {connection && (
              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                {connection.name}
              </span>
            )}
          </div>

          {/* Embedded Preview Iframe Notice (Chrome blocks WebHID/WebUSB inside cross-origin iframes) */}
          {(iframeBlocked || showIframeHint) && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/60 flex flex-col gap-2">
              <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="leading-relaxed">
                  <div className="font-semibold">
                    {iframeBlocked
                      ? 'Direct USB (WebHID) is blocked inside this embedded preview'
                      : 'Running inside an embedded preview frame'}
                  </div>
                  <p className="text-[11px] mt-0.5 text-amber-800 dark:text-amber-300/90">
                    Chrome blocks WebHID &amp; WebUSB hardware access inside iframes. To connect your
                    DYMO printer on Windows Chrome or Edge, open this app directly in a new tab or
                    download and open the standalone offline HTML file.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pl-6">
                {currentUrl && !currentUrl.startsWith('file:') && (
                  <a
                    href={currentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open in New Tab</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onDownloadOfflineHtml();
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-white dark:bg-[#1e2533] border border-amber-300 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 hover:bg-amber-100/70 dark:hover:bg-[#273042]"
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  <span>{t('btnDownloadOfflineHtml')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Live Error Banner inside Modal */}
          {connMessage && connTone === 'err' && (
            <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/35 border border-red-300 dark:border-red-800/70 text-[11px] text-red-700 dark:text-red-300 leading-relaxed">
              {connMessage}
            </div>
          )}

          {/* Transport Cards */}
          <div className="flex flex-col gap-2">
            {/* 1. Chrome Direct WebHID */}
            <div className="p-3 rounded-lg border border-slate-200 dark:border-[#262d3b] bg-white dark:bg-[#141820] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <span>{t('transportWebHidTitle')}</span>
                  {connection?.transport === 'webhid' && (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {platform.hasWebHid ? t('transportWebHidDesc') : t('transportWebHidUnsupported')}
                </p>
              </div>
              <button
                type="button"
                disabled={!platform.hasWebHid || busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const ok = await onConnectWebHid();
                    if (ok) onClose();
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-3 py-1.5 rounded-md font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-35 disabled:cursor-not-allowed text-white whitespace-nowrap shrink-0"
              >
                {t('btnConnectWebHid')}
              </button>
            </div>

            {/* 2. Chrome Direct WebUSB */}
            <div className="p-3 rounded-lg border border-slate-200 dark:border-[#262d3b] bg-white dark:bg-[#141820] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <span>{t('transportWebUsbTitle')}</span>
                  {connection?.transport === 'webusb' && (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {platform.hasWebUsb ? t('transportWebUsbDesc') : t('transportWebUsbUnsupported')}
                </p>
              </div>
              <button
                type="button"
                disabled={!platform.hasWebUsb || busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const ok = await onConnectWebUsb();
                    if (ok) onClose();
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-3 py-1.5 rounded-md font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2b3446] disabled:opacity-35 disabled:cursor-not-allowed text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0"
              >
                {t('btnConnectWebUsb')}
              </button>
            </div>

            {/* 3. Safari / macOS System Print (1:1 CUPS) */}
            <div className="p-3 rounded-lg border border-slate-200 dark:border-[#262d3b] bg-white dark:bg-[#141820] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <span>{t('transportMacPrintTitle')}</span>
                  {connection?.transport === 'macos_print' && (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {t('transportMacPrintDesc')}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onSelectMacOsPrint();
                    onClose();
                  }}
                  className="px-2.5 py-1.5 rounded-md font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2b3446] text-slate-800 dark:text-slate-100 whitespace-nowrap"
                >
                  {t('btnUseMacPrint')}
                </button>
                <button
                  type="button"
                  disabled={!hasItems}
                  onClick={() => {
                    onClose();
                    onPrintMacOsNow();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-35 text-white whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t('btnPrintNow')}</span>
                </button>
              </div>
            </div>

            {/* 4. 1:1 PNG Strip Export */}
            <div className="p-3 rounded-lg border border-slate-200 dark:border-[#262d3b] bg-white dark:bg-[#141820] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {t('exportPngStripTitle')}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {t('exportPngStripDesc')}
                </p>
              </div>
              <button
                type="button"
                disabled={!hasItems}
                onClick={() => {
                  onExportPng();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2b3446] disabled:opacity-35 text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('btnExportPng')}</span>
              </button>
            </div>
          </div>

          {/* macOS USB-C Dongle Pacing & Tips */}
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#191e28] border border-slate-200 dark:border-[#262d3b] flex flex-col gap-2">
            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-800 dark:text-slate-100 font-medium">
              <input
                type="checkbox"
                checked={settings.macUsbHubSafeMode}
                onChange={(e) => onChangeSetting('macUsbHubSafeMode', e.target.checked)}
                className="accent-blue-600"
              />
              <span>{t('macUsbHubSafeLabel')}</span>
            </label>
            <div className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
              <HelpCircle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400" />
              <span>{t('macDongleTips')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
