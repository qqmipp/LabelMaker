import React, { useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  Download,
  FolderPlus,
  Layers,
  Plus,
  Save,
  Search,
  Shapes,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { getTapeMmLabel, getTapeSpecs } from '../types';
import type {
  CatalogCategory,
  CatalogEntry,
  LabelStripItem,
  ShapeCategory,
  ShapePresetId,
  TapeWidthKey,
} from '../types';
import { CATALOG_CATEGORIES } from '../engine/catalogStore';
import { SHAPE_CATEGORIES, SHAPES_CATALOG } from '../engine/shapesCatalog';
import { renderStripItemCanvas } from '../engine/renderer';
import { ShapeThumb } from './ShapeThumb';
import type { DictKey } from '../i18n/translations';

interface CatalogDrawerProps {
  open: boolean;
  activeTab: 'saved' | 'shapes';
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  entries: CatalogEntry[];
  activeLabel: LabelStripItem | null;
  activeSessionName: string;
  activeTapeWidth: TapeWidthKey;
  defThreshold: number;
  onClose: () => void;
  onChangeTab: (tab: 'saved' | 'shapes') => void;
  onInsertShape: (shapeId: ShapePresetId) => void;
  onSaveCurrentLabel: (name: string, category: CatalogCategory) => void;
  onSaveCurrentSession: (name: string, category: CatalogCategory) => void;
  onInsertEntry: (entry: CatalogEntry) => void;
  onOpenEntryAsSession: (entry: CatalogEntry) => void;
  onDeleteEntry: (id: string) => void;
  onExportCatalog: () => void;
  onImportCatalog: (file: File) => void;
}

export const CatalogDrawer: React.FC<CatalogDrawerProps> = ({
  open,
  activeTab,
  t,
  entries,
  activeLabel,
  activeSessionName,
  activeTapeWidth,
  defThreshold,
  onClose,
  onChangeTab,
  onInsertShape,
  onSaveCurrentLabel,
  onSaveCurrentSession,
  onInsertEntry,
  onOpenEntryAsSession,
  onDeleteEntry,
  onExportCatalog,
  onImportCatalog,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | CatalogCategory>('all');
  const [tapeFilter, setTapeFilter] = useState<'all' | TapeWidthKey>('all');
  const [search, setSearch] = useState('');
  const [shapeCategory, setShapeCategory] = useState<'all' | ShapeCategory>('all');
  const [shapeSearch, setShapeSearch] = useState('');
  const [saveMode, setSaveMode] = useState<'none' | 'label' | 'session'>('none');
  const [saveName, setSaveName] = useState('');
  const [saveCategory, setSaveCategory] = useState<CatalogCategory>('plant');
  const fileRef = useRef<HTMLInputElement>(null);

  const filteredShapes = useMemo(() => {
    const q = shapeSearch.trim().toLowerCase();
    return SHAPES_CATALOG.filter((s) => {
      if (shapeCategory !== 'all' && s.category !== shapeCategory) return false;
      if (q && !s.name.toLowerCase().includes(q) && !s.tags.some((tg) => tg.includes(q))) return false;
      return true;
    });
  }, [shapeCategory, shapeSearch]);

  const categoryLabel = (cat: CatalogCategory): string => {
    const map: Record<CatalogCategory, DictKey> = {
      plant: 'catPlant',
      name: 'catName',
      cable: 'catCable',
      home: 'catHome',
      custom: 'catCustom',
    };
    return t(map[cat]);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (tapeFilter !== 'all' && entry.tapeWidth !== tapeFilter) return false;
      if (q && !entry.name.toLowerCase().includes(q) && !entry.category.includes(q)) return false;
      return true;
    });
  }, [entries, categoryFilter, tapeFilter, search]);

  const thumbnails = useMemo(() => {
    if (!open) return new Map<string, string>();
    const map = new Map<string, string>();
    for (const entry of filtered) {
      const sampleLabel =
        entry.kind === 'label'
          ? entry.label
          : entry.sessionSetup?.items.find((i): i is LabelStripItem => i.type === 'label');
      if (!sampleLabel) continue;
      try {
        const { heightPx } = getTapeSpecs(entry.tapeWidth);
        const templates = entry.sessionSetup?.templates || {};
        const c = renderStripItemCanvas(sampleLabel, heightPx, templates, undefined, defThreshold);
        map.set(entry.id, c.toDataURL());
      } catch {
        // Skip thumbnail on error
      }
    }
    return map;
  }, [open, filtered, defThreshold]);

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = saveName.trim();
    if (!clean) return;
    if (saveMode === 'label') {
      onSaveCurrentLabel(clean, saveCategory);
    } else if (saveMode === 'session') {
      onSaveCurrentSession(clean, saveCategory);
    }
    setSaveName('');
    setSaveMode('none');
  };

  return (
    <>
      {/* Backdrop */}
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/45 z-40 transition-opacity"
          aria-hidden="true"
        />
      )}

      {/* Slide-out Drawer */}
      <aside
        aria-label={t('catalogTitle')}
        className={`fixed top-0 right-0 bottom-0 w-full max-w-[430px] bg-white dark:bg-[#141820] border-l border-slate-200 dark:border-[#374154] shadow-2xl z-50 flex flex-col transform transition-transform duration-200 ease-out ${
          open ? 'translate-x-0' : 'translate-x-full pointer-events-none'
        }`}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-[#262d3b] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BookMarked className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {t('catalogTitle')}
            </h2>
            <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
              {entries.length}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onExportCatalog}
              title={t('btnExportCatalog')}
              className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#212734]"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              title={t('btnImportCatalog')}
              className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#212734]"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportCatalog(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={onClose}
              aria-label={t('btnClose')}
              className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-[#212734]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Top Drawer Tabs: Saved Labels vs Shapes & Symbols */}
        <div className="px-4 py-2 border-b border-slate-200 dark:border-[#262d3b] bg-slate-50/50 dark:bg-[#161b24] grid grid-cols-2 gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => onChangeTab('saved')}
            className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'saved'
                ? 'bg-blue-600 text-white'
                : 'bg-white dark:bg-[#1f2533] border border-slate-200 dark:border-[#2e3748] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#283042]'
            }`}
          >
            <BookMarked className="w-3.5 h-3.5" />
            <span>{t('catalogTabSaved')}</span>
            <span className="font-mono-num text-[11px] opacity-80">{entries.length}</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('shapes')}
            className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'shapes'
                ? 'bg-blue-600 text-white'
                : 'bg-white dark:bg-[#1f2533] border border-slate-200 dark:border-[#2e3748] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#283042]'
            }`}
          >
            <Shapes className="w-3.5 h-3.5" />
            <span>{t('catalogTabShapes')}</span>
            <span className="font-mono-num text-[11px] opacity-80">{SHAPES_CATALOG.length}</span>
          </button>
        </div>

        {activeTab === 'shapes' ? (
          <>
            {/* Shapes & Symbols Search + Category Filters */}
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-[#262d3b] flex flex-col gap-2 text-xs">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={shapeSearch}
                  onChange={(e) => setShapeSearch(e.target.value)}
                  placeholder={t('shapesSearchPlaceholder')}
                  className="studio-input w-full pl-8 pr-2 py-1"
                />
              </div>

              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setShapeCategory('all')}
                  className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                    shapeCategory === 'all'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-[#191e28] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#262e3d]'
                  }`}
                >
                  {t('catAll')}
                </button>
                {SHAPE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setShapeCategory(cat.id)}
                    className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                      shapeCategory === cat.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-[#191e28] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#262e3d]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Shapes & Symbols 1-bit Grid */}
            <div className="flex-1 overflow-y-auto p-4 text-xs">
              {filteredShapes.length === 0 ? (
                <p className="text-slate-500 dark:text-slate-400 text-center py-8">
                  {t('catalogEmpty')}
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {filteredShapes.map((shape) => (
                    <button
                      key={shape.id}
                      type="button"
                      onClick={() => {
                        onInsertShape(shape.id);
                      }}
                      className="group p-2 rounded-lg border border-slate-200 dark:border-[#262d3b] bg-slate-50/60 dark:bg-[#191e28] hover:border-blue-500 dark:hover:border-blue-500 flex flex-col items-center gap-1.5 text-center transition-colors"
                    >
                      <div className="w-full h-11 rounded bg-white border border-slate-200 flex items-center justify-center px-1.5">
                        <ShapeThumb shapeId={shape.id} height={28} maxWidth={78} />
                      </div>
                      <span className="text-[11px] font-medium text-slate-800 dark:text-slate-100 leading-tight line-clamp-1">
                        {shape.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <>
        {/* Save Action Strip */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-[#262d3b] bg-slate-50/70 dark:bg-[#191e28] flex flex-col gap-2 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!activeLabel}
              onClick={() => {
                setSaveMode(saveMode === 'label' ? 'none' : 'label');
                setSaveName(activeLabel?.title || 'Saved Label');
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{t('btnSaveLabelToCatalog')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSaveMode(saveMode === 'session' ? 'none' : 'session');
                setSaveName(activeSessionName || 'Saved Setup');
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md font-medium bg-white dark:bg-[#212734] border border-slate-200 dark:border-[#374154] hover:bg-slate-100 dark:hover:bg-[#2b3446] text-slate-800 dark:text-slate-100 whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{t('btnSaveSessionToCatalog')}</span>
            </button>
          </div>

          {saveMode !== 'none' && (
            <form
              onSubmit={handleSaveSubmit}
              className="p-2.5 rounded-md bg-white dark:bg-[#141820] border border-slate-200 dark:border-[#374154] flex flex-col gap-2"
            >
              <div className="font-medium text-slate-800 dark:text-slate-100">
                {saveMode === 'label'
                  ? `${t('btnSaveLabelToCatalog')} (${getTapeMmLabel(activeTapeWidth)})`
                  : `${t('btnSaveSessionToCatalog')} (${getTapeMmLabel(activeTapeWidth)})`}
              </div>
              <div className="grid grid-cols-[1fr_auto] gap-1.5">
                <input
                  type="text"
                  autoFocus
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder={t('catalogNamePlaceholder')}
                  className="studio-input px-2 py-1"
                />
                <select
                  value={saveCategory}
                  onChange={(e) => setSaveCategory(e.target.value as CatalogCategory)}
                  className="studio-input px-2 py-1"
                >
                  {CATALOG_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {categoryLabel(c)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setSaveMode('none')}
                  className="px-2 py-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#212734]"
                >
                  {t('btnClose')}
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 rounded font-semibold bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {t('btnConfirmSave')}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Search & Filters */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-[#262d3b] flex flex-col gap-2 text-xs">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('catalogSearchPlaceholder')}
                className="studio-input w-full pl-8 pr-2 py-1"
              />
            </div>
            <select
              value={tapeFilter}
              onChange={(e) => setTapeFilter(e.target.value as 'all' | TapeWidthKey)}
              className="studio-input px-2 py-1 font-mono-num"
              aria-label="Filter by tape width"
            >
              <option value="all">{t('filterAllTapes')}</option>
              <option value="6">6 mm</option>
              <option value="9">9 mm</option>
              <option value="12">12 mm</option>
              <option value="19">19 mm</option>
              <option value="19full">19 mm full</option>
            </select>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                categoryFilter === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-[#191e28] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#262e3d]'
              }`}
            >
              {t('catAll')}
            </button>
            {CATALOG_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                  categoryFilter === cat
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-[#191e28] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#262e3d]'
                }`}
              >
                {categoryLabel(cat)}
              </button>
            ))}
          </div>
        </div>

        {/* Catalog Entries List */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2.5 text-xs">
          {filtered.length === 0 ? (
            <p className="text-slate-500 dark:text-slate-400 text-center py-8">
              {t('catalogEmpty')}
            </p>
          ) : (
            filtered.map((entry) => {
              const thumb = thumbnails.get(entry.id);
              const blockCount =
                entry.kind === 'session'
                  ? entry.sessionSetup?.items.filter((i) => i.type === 'label').length || 0
                  : 1;
              return (
                <div
                  key={entry.id}
                  className="p-3 rounded-lg border border-slate-200 dark:border-[#262d3b] bg-slate-50/50 dark:bg-[#191e28] flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {entry.name}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        <span>{categoryLabel(entry.category)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">{getTapeMmLabel(entry.tapeWidth)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {entry.kind === 'session'
                            ? t('catalogSetupMeta', { n: blockCount })
                            : t('catalogSingleLabel')}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      title={t('btnDeleteObj')}
                      onClick={() => onDeleteEntry(entry.id)}
                      className="p-1 rounded text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {thumb && (
                    <div className="bg-[#d9dfe7] rounded p-2 flex items-center justify-center overflow-hidden border border-slate-300/70 dark:border-[#2f384a]">
                      <img
                        src={thumb}
                        alt={entry.name}
                        className="max-h-12 max-w-full bg-white shadow-sm pixelated object-contain"
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        onInsertEntry(entry);
                        onClose();
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md font-medium bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{t('btnInsertIntoSession')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenEntryAsSession(entry);
                        onClose();
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md font-medium bg-white dark:bg-[#212734] border border-slate-200 dark:border-[#374154] hover:bg-slate-100 dark:hover:bg-[#2b3446] text-slate-800 dark:text-slate-100 whitespace-nowrap"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      <span>{t('btnOpenAsSession')}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
          </>
        )}
      </aside>
    </>
  );
};
