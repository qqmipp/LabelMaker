import React, { useEffect, useRef, useState } from 'react';
import { BookMarked, Copy, Plus, X } from 'lucide-react';
import { getTapeMmLabel } from '../types';
import type { TapeWidthKey, WorkspaceSession } from '../types';
import type { DictKey } from '../i18n/translations';

interface SessionTabsBarProps {
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  sessions: WorkspaceSession[];
  activeSessionId: string;
  catalogCount: number;
  onSelectSession: (id: string) => void;
  onCreateSession: (name: string, tapeWidth: TapeWidthKey, preset: 'qr_text' | 'text_only' | 'blank') => void;
  onRenameSession: (id: string, name: string) => void;
  onDuplicateSession: (id: string) => void;
  onCloseSession: (id: string) => void;
  onOpenCatalog: () => void;
}

export const SessionTabsBar: React.FC<SessionTabsBarProps> = ({
  t,
  sessions,
  activeSessionId,
  catalogCount,
  onSelectSession,
  onCreateSession,
  onRenameSession,
  onDuplicateSession,
  onCloseSession,
  onOpenCatalog,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTape, setNewTape] = useState<TapeWidthKey>('12');
  const [newPreset, setNewPreset] = useState<'qr_text' | 'text_only' | 'blank'>('text_only');
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setNewOpen(false);
      }
    };
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const commitRename = () => {
    if (editingId && editDraft.trim()) {
      onRenameSession(editingId, editDraft.trim());
    }
    setEditingId(null);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const fallbackName = `${t('sessionDefaultName')} ${sessions.length + 1}`;
    onCreateSession(newName.trim() || fallbackName, newTape, newPreset);
    setNewName('');
    setNewOpen(false);
  };

  return (
    <div className="h-9 shrink-0 flex items-center justify-between gap-2 px-3 bg-slate-50 dark:bg-[#11151d] border-b border-slate-200 dark:border-[#262d3b] select-none">
      {/* Scrollable Session Tabs */}
      <div className="flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar py-1">
        {sessions.map((ses) => {
          const isActive = ses.id === activeSessionId;
          const isEditing = editingId === ses.id;
          return (
            <div
              key={ses.id}
              onClick={() => onSelectSession(ses.id)}
              onDoubleClick={() => {
                setEditingId(ses.id);
                setEditDraft(ses.name);
              }}
              title={t('sessionTabHint')}
              className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs cursor-pointer transition-colors whitespace-nowrap shrink-0 border ${
                isActive
                  ? 'bg-white dark:bg-[#1b212e] border-slate-300 dark:border-[#374154] text-slate-900 dark:text-slate-100 font-semibold'
                  : 'bg-transparent border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-[#1a202c] hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {isEditing ? (
                <input
                  type="text"
                  autoFocus
                  value={editDraft}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setEditDraft(e.target.value)}
                  onBlur={commitRename}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitRename();
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                  className="studio-input px-1.5 py-0 text-xs w-28"
                />
              ) : (
                <>
                  <span className="max-w-[140px] truncate">{ses.name}</span>
                  <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono-num text-[11px] font-normal text-slate-500 dark:text-slate-400">
                    {getTapeMmLabel(ses.strip.tapeWidth)}
                  </span>
                </>
              )}

              {!isEditing && isActive && (
                <button
                  type="button"
                  title={t('btnDuplicateSession')}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDuplicateSession(ses.id);
                  }}
                  className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#262e3d]"
                >
                  <Copy className="w-3 h-3" />
                </button>
              )}

              {!isEditing && sessions.length > 1 && (
                <button
                  type="button"
                  title={t('btnCloseSession')}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseSession(ses.id);
                  }}
                  className="p-0.5 rounded text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 opacity-60 group-hover:opacity-100"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}

        {/* + New Session Popover */}
        <div ref={popoverRef} className="relative shrink-0">
          <button
            type="button"
            id="btnNewSession"
            onClick={(e) => {
              e.stopPropagation();
              setNewOpen((v) => !v);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#1e2432] whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('btnNewSession')}</span>
          </button>

          {newOpen && (
            <form
              onSubmit={handleCreateSubmit}
              onClick={(e) => e.stopPropagation()}
              className="fixed left-4 top-[88px] w-72 p-3 rounded-lg bg-white dark:bg-[#191e28] border border-slate-200 dark:border-[#374154] shadow-xl z-50 flex flex-col gap-2.5 text-xs"
            >
              <div className="font-display font-semibold text-slate-900 dark:text-slate-100">
                {t('newSessionTitle')}
              </div>
              <label className="flex flex-col gap-1">
                <span className="text-slate-500 dark:text-slate-400">{t('sessionNameLabel')}</span>
                <input
                  type="text"
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Plant Labels, Name Tags..."
                  className="studio-input px-2 py-1"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-slate-500 dark:text-slate-400">{t('tapeWidthLabel')}</span>
                  <select
                    value={newTape}
                    onChange={(e) => setNewTape(e.target.value as TapeWidthKey)}
                    className="studio-input px-2 py-1"
                  >
                    <option value="12">{t('tape12')}</option>
                    <option value="9">{t('tape9')}</option>
                    <option value="6">{t('tape6')}</option>
                    <option value="19">{t('tape19')}</option>
                    <option value="19full">{t('tape19full')}</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-slate-500 dark:text-slate-400">{t('sessionStarterLabel')}</span>
                  <select
                    value={newPreset}
                    onChange={(e) => setNewPreset(e.target.value as 'qr_text' | 'text_only' | 'blank')}
                    className="studio-input px-2 py-1"
                  >
                    <option value="text_only">{t('presetTextOnly')}</option>
                    <option value="qr_text">{t('presetQrText')}</option>
                    <option value="blank">{t('presetBlank')}</option>
                  </select>
                </label>
              </div>
              <div className="flex items-center justify-end gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setNewOpen(false)}
                  className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-[#212734] text-slate-700 dark:text-slate-300"
                >
                  {t('btnClose')}
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 rounded-md font-semibold bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {t('btnCreateSession')}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Right Action: Slide-Out Saved Catalog Drawer Trigger */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          id="btnOpenCatalog"
          onClick={onOpenCatalog}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-[#1b212e] border border-slate-200 dark:border-[#374154] hover:border-blue-500 dark:hover:border-blue-500 text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap"
        >
          <BookMarked className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          <span>{t('btnCatalog')}</span>
          <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
            {catalogCount}
          </span>
        </button>
      </div>
    </div>
  );
};
