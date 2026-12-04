import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  FileCode2,
  FolderOpen,
  HelpCircle,
  ImagePlus,
  Moon,
  Printer,
  Redo2,
  Save,
  Settings,
  Sun,
  Trash2,
  Undo2,
  Usb,
} from 'lucide-react';
import { APP_VERSION } from '../types';
import type { Language, ThemeMode } from '../types';
import type { DictKey } from '../i18n/translations';

interface TopBarProps {
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  lang: Language;
  theme: ThemeMode;
  canUndo: boolean;
  canRedo: boolean;
  canPrint: boolean;
  isConnected: boolean;
  connMessage: string;
  connTone: 'muted' | 'ok' | 'err';
  printMessage: string;
  printTone: 'muted' | 'ok' | 'err' | 'info';
  onConnect: () => void;
  onPrint: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onQuickAddImage: () => void;
  onOpenProject: () => void;
  onSaveProject: () => void;
  onExportWorkspaceBackup: () => void;
  onImportWorkspaceBackup: () => void;
  onDownloadOfflineHtml: () => void;
  onClearStrip: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onDownloadMd: () => void;
  onToggleTheme: () => void;
  onChangeLang: (lang: Language) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  t,
  lang,
  theme,
  canUndo,
  canRedo,
  canPrint,
  isConnected,
  connMessage,
  connTone,
  printMessage,
  printTone,
  onConnect,
  onPrint,
  onUndo,
  onRedo,
  onQuickAddImage,
  onOpenProject,
  onSaveProject,
  onExportWorkspaceBackup,
  onImportWorkspaceBackup,
  onDownloadOfflineHtml,
  onClearStrip,
  onOpenSettings,
  onOpenHelp,
  onDownloadMd,
  onToggleTheme,
  onChangeLang,
}) => {
  const [openMenu, setOpenMenu] = useState<'project' | 'help' | null>(null);
  const barRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const toneClass = (tone: 'muted' | 'ok' | 'err' | 'info') => {
    if (tone === 'ok') return 'text-emerald-600 dark:text-emerald-400';
    if (tone === 'err') return 'text-red-600 dark:text-red-400';
    if (tone === 'info') return 'text-blue-600 dark:text-blue-400';
    return 'text-slate-500 dark:text-slate-400';
  };

  return (
    <header
      ref={barRef}
      className="h-12 shrink-0 flex items-center justify-between gap-4 px-3.5 bg-white dark:bg-[#141820] border-b border-slate-200 dark:border-[#262d3b] select-none"
    >
      {/* Zone 1: Brand + Hardware Connection & Print */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-baseline gap-1.5 shrink-0">
          <span className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            {t('appName')}
          </span>
          <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
            v{APP_VERSION}
          </span>
        </div>

        <span className="h-4 w-px bg-slate-200 dark:bg-[#262d3b] shrink-0" aria-hidden="true" />

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            id="btnConnect"
            onClick={onConnect}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              isConnected
                ? 'bg-slate-100 dark:bg-[#212734] text-emerald-700 dark:text-emerald-400 border border-slate-200 dark:border-[#374154]'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            <Usb className="w-3.5 h-3.5" />
            <span>{t('btnConnect')}</span>
          </button>

          <button
            type="button"
            id="btnPrint"
            disabled={!canPrint}
            onClick={onPrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('btnPrint')}</span>
          </button>
        </div>

        {(connMessage || printMessage) && (
          <div
            className={`${
              connTone === 'err' || printTone === 'err' ? 'flex' : 'hidden lg:flex'
            } items-center gap-2 text-xs min-w-0 truncate max-w-[260px] xl:max-w-md`}
            title={[connMessage, printMessage].filter(Boolean).join(' · ')}
          >
            {connMessage && (
              <span className={`truncate ${toneClass(connTone)}`}>{connMessage}</span>
            )}
            {connMessage && printMessage && (
              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                ·
              </span>
            )}
            {printMessage && (
              <span className={`truncate ${toneClass(printTone)}`}>{printMessage}</span>
            )}
          </div>
        )}
      </div>

      {/* Zone 2 & 3: Workspace Controls, Menus, Theme & Language */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="flex items-center gap-1 mr-1">
          <button
            type="button"
            id="btnUndo"
            disabled={!canUndo}
            onClick={onUndo}
            title={`${t('btnUndo')} (Ctrl+Z)`}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#212734] disabled:opacity-35 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{t('btnUndo')}</span>
          </button>
          <button
            type="button"
            id="btnRedo"
            disabled={!canRedo}
            onClick={onRedo}
            title={`${t('btnRedo')} (Ctrl+Y)`}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#212734] disabled:opacity-35 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{t('btnRedo')}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onQuickAddImage}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2b3344] text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          <span>{t('btnAddImage')}</span>
        </button>

        {/* Project Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setOpenMenu(openMenu === 'project' ? null : 'project');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2b3344] text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <span>{t('menuProjectBtn')}</span>
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>
          {openMenu === 'project' && (
            <div className="absolute right-0 top-full mt-1.5 w-52 p-1 rounded-lg bg-white dark:bg-[#191e28] border border-slate-200 dark:border-[#374154] shadow-lg z-50 flex flex-col gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenProject();
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded text-xs text-left text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#262e3d]"
              >
                <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
                <span>{t('btnOpenProject')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onSaveProject();
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded text-xs text-left text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#262e3d]"
              >
                <Save className="w-3.5 h-3.5 text-slate-500" />
                <span>{t('btnSaveProject')}</span>
              </button>
              <hr className="my-1 border-slate-200 dark:border-[#262d3b]" />
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onExportWorkspaceBackup();
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded text-xs text-left text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#262e3d]"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>{t('btnExportWorkspace')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onImportWorkspaceBackup();
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded text-xs text-left text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#262e3d]"
              >
                <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
                <span>{t('btnImportWorkspace')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onDownloadOfflineHtml();
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded text-xs text-left text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 font-medium"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                <span>{t('btnDownloadOfflineHtml')}</span>
              </button>
              <hr className="my-1 border-slate-200 dark:border-[#262d3b]" />
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onClearStrip();
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded text-xs text-left text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t('btnClearStrip')}</span>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2b3344] text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
        >
          <Settings className="w-3.5 h-3.5" />
          <span className="hidden md:inline">{t('btnSettings')}</span>
        </button>

        {/* Help Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setOpenMenu(openMenu === 'help' ? null : 'help');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2b3344] text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{t('menuHelpBtn')}</span>
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>
          {openMenu === 'help' && (
            <div className="absolute right-0 top-full mt-1.5 w-48 p-1 rounded-lg bg-white dark:bg-[#191e28] border border-slate-200 dark:border-[#374154] shadow-lg z-50 flex flex-col gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenHelp();
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded text-xs text-left text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#262e3d]"
              >
                <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
                <span>{t('btnHelp')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onDownloadMd();
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded text-xs text-left text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#262e3d]"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>{t('btnDownloadMd')}</span>
              </button>
            </div>
          )}
        </div>

        <span className="h-4 w-px bg-slate-200 dark:bg-[#262d3b] mx-0.5 shrink-0" aria-hidden="true" />

        {/* Theme Switch */}
        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#212734] transition-colors shrink-0"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Language Segmented Control */}
        <div
          role="group"
          aria-label="Language"
          className="inline-flex items-center p-0.5 rounded-md bg-slate-100 dark:bg-[#191e28] border border-slate-200 dark:border-[#262d3b]"
        >
          {(['en', 'fi', 'sv'] as Language[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => onChangeLang(code)}
              className={`px-2 py-0.5 text-[11px] font-semibold uppercase rounded transition-colors whitespace-nowrap ${
                lang === code
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {code}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
};
