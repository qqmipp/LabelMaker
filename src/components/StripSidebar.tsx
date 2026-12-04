import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ClipboardPaste,
  Copy,
  GripVertical,
  Link2,
  Maximize2,
  Minimize2,
  Trash2,
  X,
} from 'lucide-react';
import type { LabelStripItem, LinkedTemplate, StripItem } from '../types';
import { renderStripItemCanvas, resolveLabelItem } from '../engine/renderer';
import type { VariableContext } from '../engine/renderer';
import type { DictKey } from '../i18n/translations';

interface StripSidebarProps {
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  items: StripItem[];
  templates: Record<string, LinkedTemplate>;
  selectedIds: Set<string>;
  listWidth: number;
  listUnderTimeline: boolean;
  fallbackCtx?: VariableContext;
  defThreshold: number;
  renderTick: number;
  canPasteLabels: boolean;
  onToggleListPosition: () => void;
  onSelectChange: (next: Set<string>, anchorIdx: number) => void;
  onSelectPreset: (mode: 'all' | 'spacers' | 'labels' | 'none') => void;
  onMoveItem: (fromIdx: number, toIdx: number) => void;
  onCopyLabels: () => void;
  onPasteClipboard: () => void;
  onDeleteItem: (itemId: string) => void;
  onDeleteSelected: () => void;
  onDropFilesAt: (files: FileList, insertAt: number) => void;
  onScrollTimelineToItem: (itemId: string) => void;
  onFocusArea?: () => void;
}

interface LabelEntry {
  item: LabelStripItem;
  stripIndex: number;
}

/**
 * Label-only Strip Sidebar: displays only actual label items (spacers and cut marks
 * live exclusively on the Strip Timeline so the sidebar stays clean and scannable).
 */
export const StripSidebar: React.FC<StripSidebarProps> = ({
  t,
  items,
  templates,
  selectedIds,
  listWidth,
  listUnderTimeline,
  fallbackCtx,
  defThreshold,
  renderTick,
  canPasteLabels,
  onToggleListPosition,
  onSelectChange,
  onSelectPreset,
  onMoveItem,
  onCopyLabels,
  onPasteClipboard,
  onDeleteItem,
  onDeleteSelected,
  onDropFilesAt,
  onScrollTimelineToItem,
  onFocusArea,
}) => {
  const [selectMenuOpen, setSelectMenuOpen] = useState(false);
  const [dragFromStripIdx, setDragFromStripIdx] = useState(-1);
  const [dragOverStripIdx, setDragOverStripIdx] = useState(-1);
  const [fileDropActive, setFileDropActive] = useState(false);
  const lastAnchorRowRef = useRef(-1);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = () => setSelectMenuOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const labelEntries = useMemo<LabelEntry[]>(() => {
    const out: LabelEntry[] = [];
    items.forEach((it, stripIndex) => {
      if (it.type === 'label') out.push({ item: it, stripIndex });
    });
    return out;
  }, [items]);

  const thumbs = useMemo(() => {
    void renderTick;
    return labelEntries.map(({ item }) => {
      try {
        return renderStripItemCanvas(item, 44, templates, fallbackCtx, defThreshold).toDataURL();
      } catch {
        return '';
      }
    });
  }, [labelEntries, templates, fallbackCtx, defThreshold, renderTick]);

  const handleRowClick = (e: React.MouseEvent, entry: LabelEntry, rowIdx: number) => {
    onFocusArea?.();
    const next = new Set(selectedIds);
    if (e.shiftKey && lastAnchorRowRef.current >= 0) {
      const a = Math.min(lastAnchorRowRef.current, rowIdx);
      const b = Math.max(lastAnchorRowRef.current, rowIdx);
      for (let i = a; i <= b; i++) {
        if (labelEntries[i]) next.add(labelEntries[i].item.id);
      }
    } else if (e.ctrlKey || e.metaKey) {
      if (next.has(entry.item.id)) next.delete(entry.item.id);
      else next.add(entry.item.id);
    } else {
      next.clear();
      next.add(entry.item.id);
    }
    lastAnchorRowRef.current = rowIdx;
    onSelectChange(next, entry.stripIndex);
    onScrollTimelineToItem(entry.item.id);
  };

  const handleCheckboxClick = (e: React.MouseEvent, entry: LabelEntry, rowIdx: number) => {
    e.stopPropagation();
    const checked = !selectedIds.has(entry.item.id);
    const next = new Set(selectedIds);
    if (e.shiftKey && lastAnchorRowRef.current >= 0) {
      const a = Math.min(lastAnchorRowRef.current, rowIdx);
      const b = Math.max(lastAnchorRowRef.current, rowIdx);
      for (let i = a; i <= b; i++) {
        if (!labelEntries[i]) continue;
        if (checked) next.add(labelEntries[i].item.id);
        else next.delete(labelEntries[i].item.id);
      }
    } else {
      if (checked) next.add(entry.item.id);
      else next.delete(entry.item.id);
    }
    lastAnchorRowRef.current = rowIdx;
    onSelectChange(next, entry.stripIndex);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (labelEntries.length === 0) return;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const delta = e.key === 'ArrowUp' ? -1 : 1;
      let cur = lastAnchorRowRef.current;
      if (cur < 0 || cur >= labelEntries.length) {
        cur = labelEntries.findIndex((le) => selectedIds.has(le.item.id));
      }
      const nextRow = cur < 0 ? 0 : Math.max(0, Math.min(labelEntries.length - 1, cur + delta));
      const nextEntry = labelEntries[nextRow];
      const next = e.shiftKey ? new Set(selectedIds) : new Set<string>();
      next.add(nextEntry.item.id);
      lastAnchorRowRef.current = nextRow;
      onSelectChange(next, nextEntry.stripIndex);
      onScrollTimelineToItem(nextEntry.item.id);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      onDeleteSelected();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      onSelectPreset('labels');
    }
  };

  const getSummary = (item: LabelStripItem) => {
    const resolved = resolveLabelItem(item, templates, fallbackCtx);
    const hasQr = resolved.freeObjects.some((o) => o.visible && o.kind === 'qr' && (o.qrPayload || '').trim());
    const hasImg = resolved.freeObjects.some((o) => o.visible && o.kind === 'image');
    const tag = hasQr ? 'QR' : hasImg ? 'IMG' : 'LBL';
    const tagColor = hasQr
      ? 'text-emerald-600 dark:text-emerald-400'
      : hasImg
        ? 'text-blue-600 dark:text-blue-400'
        : 'text-slate-600 dark:text-slate-300';
    return {
      tag,
      tagColor,
      title: resolved.title,
      meta: `×${item.copies} · ${resolved.freeObjects.length}L`,
      linked: !!(item.templateId && templates[item.templateId]),
    };
  };

  return (
    <aside
      style={listUnderTimeline ? undefined : { width: `${listWidth}px` }}
      className={`${
        listUnderTimeline
          ? 'w-full h-44 order-2 border-t border-slate-200 dark:border-[#262d3b]'
          : 'min-w-[185px] max-w-[44vw] h-full border-r border-slate-200 dark:border-[#262d3b]'
      } shrink-0 bg-white dark:bg-[#141820] flex flex-col overflow-hidden`}
    >
      <div className="h-9 shrink-0 px-2.5 border-b border-slate-200 dark:border-[#262d3b] bg-slate-50/70 dark:bg-[#191e28] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
            {t('listTitle')}
          </span>
          <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
            {labelEntries.length}
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            disabled={selectedIds.size === 0}
            onClick={onCopyLabels}
            title={`${t('btnCopy')} (Ctrl+C)`}
            className="p-1 rounded text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-[#262e3d] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canPasteLabels}
            onClick={onPasteClipboard}
            title={`${t('btnPaste')} (Ctrl+V)`}
            className="p-1 rounded text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-[#262e3d] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={selectedIds.size === 0}
            onClick={onDeleteSelected}
            title={`${t('btnDeleteSelected')} (Del)`}
            className="p-1 rounded text-slate-500 dark:text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleListPosition}
            title="Toggle full-height / bottom dock"
            className="p-1 rounded text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-[#262e3d] transition-colors"
          >
            {listUnderTimeline ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelectMenuOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2c3445] text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              <span>{t('menuSelectBtn')}</span>
              <ChevronDown className="w-3 h-3 opacity-70" />
            </button>
            {selectMenuOpen && (
              <div className="absolute right-0 top-full mt-1 w-40 p-1 rounded-lg bg-white dark:bg-[#191e28] border border-slate-200 dark:border-[#374154] shadow-lg z-40 flex flex-col gap-0.5">
                {(['labels', 'none'] as const).map((mode) => {
                  const keyMap: Record<typeof mode, DictKey> = {
                    labels: 'btnSelLabels',
                    none: 'btnSelNone',
                  };
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setSelectMenuOpen(false);
                        onSelectPreset(mode);
                      }}
                      className="px-2 py-1.5 rounded text-xs text-left text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#262e3d]"
                    >
                      {t(keyMap[mode])}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <div
        ref={listRef}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onDragOver={(e) => {
          if (e.dataTransfer?.types?.includes('Files')) {
            e.preventDefault();
            setFileDropActive(true);
          }
        }}
        onDragLeave={(e) => {
          if (!listRef.current?.contains(e.relatedTarget as Node)) {
            setFileDropActive(false);
          }
        }}
        onDrop={(e) => {
          if (!e.dataTransfer?.files?.length) return;
          e.preventDefault();
          e.stopPropagation();
          setFileDropActive(false);
          const rows = Array.from(listRef.current?.querySelectorAll('[data-strip-row]') || []);
          let slot = items.length;
          for (let i = 0; i < rows.length; i++) {
            const r = rows[i].getBoundingClientRect();
            if (e.clientY < r.top + r.height / 2) {
              slot = labelEntries[i]?.stripIndex ?? items.length;
              break;
            }
          }
          onDropFilesAt(e.dataTransfer.files, slot);
        }}
        className={`flex-1 overflow-y-auto p-2 focus:outline-none ${
          fileDropActive ? 'ring-2 ring-inset ring-blue-500 bg-blue-50/40 dark:bg-blue-950/20' : ''
        }`}
      >
        {labelEntries.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 px-1.5 py-3 leading-relaxed">
            {t('emptyListHint')}
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            {labelEntries.map((entry, rowIdx) => {
              const { item, stripIndex } = entry;
              const info = getSummary(item);
              const isSelected = selectedIds.has(item.id);
              const isDragOver = dragOverStripIdx === stripIndex && dragFromStripIdx !== stripIndex;
              return (
                <div
                  key={item.id}
                  data-strip-row={item.id}
                  draggable
                  onDragStart={(e) => {
                    setDragFromStripIdx(stripIndex);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragEnd={() => {
                    setDragFromStripIdx(-1);
                    setDragOverStripIdx(-1);
                  }}
                  onDragOver={(e) => {
                    if (dragFromStripIdx >= 0) {
                      e.preventDefault();
                      setDragOverStripIdx(stripIndex);
                    }
                  }}
                  onDrop={(e) => {
                    if (dragFromStripIdx >= 0 && dragFromStripIdx !== stripIndex) {
                      e.preventDefault();
                      e.stopPropagation();
                      onMoveItem(dragFromStripIdx, stripIndex);
                      setDragFromStripIdx(-1);
                      setDragOverStripIdx(-1);
                    }
                  }}
                  onClick={(e) => handleRowClick(e, entry, rowIdx)}
                  className={`grid grid-cols-[14px_14px_38px_auto_minmax(0,1fr)_auto_20px] items-center gap-1.5 px-1.5 py-1.5 rounded-md border text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500'
                      : 'bg-slate-50/60 dark:bg-[#191e28] border-slate-200 dark:border-[#262d3b] hover:border-slate-300 dark:hover:border-[#374154]'
                  } ${isDragOver ? 'ring-2 ring-emerald-500' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => {}}
                    onClick={(e) => handleCheckboxClick(e, entry, rowIdx)}
                    className="accent-blue-600 cursor-pointer"
                  />
                  <GripVertical className="w-3.5 h-3.5 text-slate-400 cursor-grab shrink-0" />
                  <img
                    src={thumbs[rowIdx]}
                    alt=""
                    className="h-5 w-[38px] bg-white border border-slate-300 dark:border-slate-600 rounded-[3px] object-contain pixelated"
                  />
                  <span className={`font-mono-num text-[10px] font-semibold ${info.tagColor}`}>
                    {info.tag}
                  </span>
                  <span className="truncate text-slate-800 dark:text-slate-100 flex items-center gap-1">
                    {info.linked && <Link2 className="w-3 h-3 text-blue-500 shrink-0" />}
                    <span className="font-mono-num text-slate-400">{rowIdx + 1}.</span>
                    <span className="truncate">{info.title}</span>
                  </span>
                  <span className="font-mono-num text-[10px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {info.meta}
                  </span>
                  <button
                    type="button"
                    title="Delete"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteItem(item.id);
                    }}
                    className="p-0.5 rounded text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
};
