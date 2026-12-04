import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ClipboardPaste,
  Copy,
  Eye,
  EyeOff,
  Group,
  Image as ImageIcon,
  Link2,
  Lock,
  QrCode,
  RotateCcw,
  Shapes,
  Trash2,
  Type,
  Ungroup,
  Unlink,
  Unlock,
  X,
} from 'lucide-react';
import { FONT_OPTIONS, FONT_PRESET_SIZES, pxToMm } from '../types';
import type {
  BlendMode,
  CutStyle,
  DitherMode,
  EccLevel,
  FontFamilyId,
  FreeObject,
  ImageSpec,
  LabelStripItem,
  LinkedTemplate,
  ShapePresetId,
  SpacerStripItem,
  StripItem,
  StripSettings,
  TextAlignMode,
} from '../types';
import { applyProportionalGroupScale } from '../engine/renderer';
import { genId, resetObjectTransform } from '../engine/migration';
import { SHAPE_CATEGORIES, SHAPES_CATALOG, getShapeCatalogEntry } from '../engine/shapesCatalog';
import type { DictKey } from '../i18n/translations';

interface InspectorPanelProps {
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  width: number;
  items: StripItem[];
  templates: Record<string, LinkedTemplate>;
  stripSettings: StripSettings;
  selectedBlockIds: Set<string>;
  selectedObjectIds: Set<string>;
  batchHeaders: string[];
  defSpacerPx: number;
  canPasteObjects: boolean;
  onSelectObjectIds: (next: Set<string>) => void;
  onGroupSelected: () => void;
  onUngroupSelected: () => void;
  onCopyObjects: () => void;
  onPasteClipboard: () => void;
  onDeleteSelectedObjects: () => void;
  onUpdateLabelObjects: (updater: (objs: FreeObject[]) => FreeObject[], commitHistory: boolean) => void;
  onUpdateBlockCopies: (itemId: string, copies: number) => void;
  onUpdateSpacer: (itemId: string, patch: Partial<SpacerStripItem>) => void;
  onApplySpacerToAll: (widthPx: number, cutStyle: CutStyle) => void;
  onUpdateLinkedRecordCell: (itemId: string, key: string, value: string) => void;
  onUnlinkLabel: (itemId: string) => void;
  onLinkSelectedLabels: () => void;
  onBatchApplySpacers: (widthPx: number, cutStyle: CutStyle) => void;
  onBatchApplyCopies: (copies: number) => void;
  onDeleteSelectedBlocks: () => void;
  onFocusTextInput: (el: HTMLInputElement | HTMLTextAreaElement) => void;
  onFocusArea?: () => void;
}

const PRESET_SET = new Set<number>(FONT_PRESET_SIZES);

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  t,
  width,
  items,
  templates,
  stripSettings,
  selectedBlockIds,
  selectedObjectIds,
  batchHeaders,
  defSpacerPx,
  canPasteObjects,
  onSelectObjectIds,
  onGroupSelected,
  onUngroupSelected,
  onCopyObjects,
  onPasteClipboard,
  onDeleteSelectedObjects,
  onUpdateLabelObjects,
  onUpdateBlockCopies,
  onUpdateSpacer,
  onApplySpacerToAll,
  onUpdateLinkedRecordCell,
  onUnlinkLabel,
  onLinkSelectedLabels,
  onBatchApplySpacers,
  onBatchApplyCopies,
  onDeleteSelectedBlocks,
  onFocusTextInput,
  onFocusArea,
}) => {
  const [batchSpacerPx, setBatchSpacerPx] = useState(defSpacerPx);
  const [batchCutStyle, setBatchCutStyle] = useState<CutStyle>('dashed');
  const [batchCopies, setBatchCopies] = useState(1);
  const [customFontForced, setCustomFontForced] = useState<Record<string, boolean>>({});
  const [lastLayerIdx, setLastLayerIdx] = useState(-1);

  const selectedBlocks = useMemo(
    () => items.filter((it) => selectedBlockIds.has(it.id)),
    [items, selectedBlockIds]
  );

  const singleBlock = selectedBlocks.length === 1 ? selectedBlocks[0] : null;
  const singleBlockIdx = singleBlock ? items.indexOf(singleBlock) : -1;

  const activeLabel = singleBlock?.type === 'label' ? singleBlock : null;
  const linkedTpl = activeLabel?.templateId ? templates[activeLabel.templateId] : null;
  const freeObjects: FreeObject[] = useMemo(() => {
    if (!activeLabel) return [];
    return linkedTpl ? linkedTpl.freeObjects : activeLabel.freeObjects;
  }, [activeLabel, linkedTpl]);

  // Display top-most layer first in UI (freeObjects[last] draws on top)
  const displayLayers = useMemo(() => [...freeObjects].reverse(), [freeObjects]);

  // Map groupId -> friendly 1-based group index
  const groupNumbers = useMemo(() => {
    const map = new Map<string, number>();
    let n = 1;
    for (const o of freeObjects) {
      if (o.groupId && !map.has(o.groupId)) map.set(o.groupId, n++);
    }
    return map;
  }, [freeObjects]);

  const selectedObjects = useMemo(
    () => freeObjects.filter((o) => selectedObjectIds.has(o.id)),
    [freeObjects, selectedObjectIds]
  );

  const singleObj = selectedObjects.length === 1 ? selectedObjects[0] : null;
  const hasGroupInSel = selectedObjects.some((o) => !!o.groupId);

  const updateSingleObj = (patch: Partial<FreeObject>, commit = true) => {
    if (!singleObj) return;
    const id = singleObj.id;
    onUpdateLabelObjects(
      (objs) => objs.map((o) => (o.id === id ? { ...o, ...patch } : o)),
      commit
    );
  };

  const updateSingleImageSpec = (patch: Partial<ImageSpec>, commit = true) => {
    if (!singleObj || !singleObj.imageSpec) return;
    const id = singleObj.id;
    onUpdateLabelObjects(
      (objs) =>
        objs.map((o) =>
          o.id === id && o.imageSpec ? { ...o, imageSpec: { ...o.imageSpec, ...patch } } : o
        ),
      commit
    );
  };

  const handleLayerSelect = (e: React.MouseEvent, obj: FreeObject, dispIdx: number) => {
    onFocusArea?.();
    const next = new Set(selectedObjectIds);
    if (e.shiftKey && lastLayerIdx >= 0) {
      const a = Math.min(lastLayerIdx, dispIdx);
      const b = Math.max(lastLayerIdx, dispIdx);
      for (let i = a; i <= b; i++) next.add(displayLayers[i].id);
    } else if (e.ctrlKey || e.metaKey) {
      if (next.has(obj.id)) next.delete(obj.id);
      else next.add(obj.id);
    } else {
      next.clear();
      next.add(obj.id);
    }
    setLastLayerIdx(dispIdx);
    onSelectObjectIds(next);
  };

  const moveLayerZ = (objId: string, dir: 'up' | 'down') => {
    onUpdateLabelObjects((objs) => {
      const idx = objs.findIndex((o) => o.id === objId);
      if (idx < 0) return objs;
      // "up" in Z-order means drawing later (higher array index)
      const targetIdx = dir === 'up' ? idx + 1 : idx - 1;
      if (targetIdx < 0 || targetIdx >= objs.length) return objs;
      const copy = [...objs];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return copy;
    }, true);
  };

  const duplicateLayer = (obj: FreeObject) => {
    const clone: FreeObject = {
      ...JSON.parse(JSON.stringify(obj)),
      id: genId('obj'),
      groupId: null,
      name: `${obj.name} Copy`,
      xPct: Math.min(95, obj.xPct + 4),
      yPct: Math.min(95, obj.yPct + 4),
    };
    onUpdateLabelObjects((objs) => [...objs, clone], true);
    onSelectObjectIds(new Set([clone.id]));
  };

  const deleteLayer = (objId: string) => {
    onUpdateLabelObjects((objs) => objs.filter((o) => o.id !== objId), true);
    const next = new Set(selectedObjectIds);
    next.delete(objId);
    onSelectObjectIds(next);
  };

  const nudgeSelectedObjects = (dxPct: number, dyPct: number) => {
    onUpdateLabelObjects(
      (objs) =>
        objs.map((o) =>
          selectedObjectIds.has(o.id)
            ? {
                ...o,
                xPct: o.lockX
                  ? o.xPct
                  : Number(Math.max(-25, Math.min(125, o.xPct + dxPct)).toFixed(2)),
                yPct: o.lockY
                  ? o.yPct
                  : Number(Math.max(-25, Math.min(125, o.yPct + dyPct)).toFixed(2)),
              }
            : o
        ),
      true
    );
  };

  const scaleSelectedGroupBy = (factor: number) => {
    if (selectedObjects.length === 0) return;
    const avgX = selectedObjects.reduce((s, o) => s + o.xPct, 0) / selectedObjects.length;
    const avgY = selectedObjects.reduce((s, o) => s + o.yPct, 0) / selectedObjects.length;
    onUpdateLabelObjects(
      (objs) => applyProportionalGroupScale(objs, selectedObjectIds, avgX, avgY, factor, factor),
      true
    );
  };

  const renderKindIcon = (kind: FreeObject['kind']) => {
    if (kind === 'qr') return <QrCode className="w-3.5 h-3.5 text-emerald-500 shrink-0" />;
    if (kind === 'image') return <ImageIcon className="w-3.5 h-3.5 text-blue-500 shrink-0" />;
    if (kind === 'shape') return <Shapes className="w-3.5 h-3.5 text-amber-500 shrink-0" />;
    return <Type className="w-3.5 h-3.5 text-violet-500 shrink-0" />;
  };

  const isCustomFontMode = (obj: FreeObject) => {
    if (customFontForced[obj.id]) return true;
    if (typeof obj.fontSize === 'number' && !PRESET_SET.has(obj.fontSize)) return true;
    return false;
  };

  const fontDropdownValue = (obj: FreeObject) => {
    if (isCustomFontMode(obj)) return 'custom';
    if (obj.fontSize === 'auto' || obj.fontSize === undefined) return 'auto';
    return String(obj.fontSize);
  };

  const linkedSiblingsCount =
    activeLabel?.templateId
      ? items.filter((it) => it.type === 'label' && it.templateId === activeLabel.templateId).length
      : 0;

  return (
    <aside
      style={{ width: `${width}px` }}
      className="min-w-[230px] max-w-[46vw] h-full shrink-0 bg-white dark:bg-[#141820] border-l border-slate-200 dark:border-[#262d3b] flex flex-col overflow-hidden"
    >
      <div className="h-9 shrink-0 px-3 border-b border-slate-200 dark:border-[#262d3b] bg-slate-50/70 dark:bg-[#191e28] flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
          {t('inspectorTitle')}
        </span>
        <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
          {selectedBlocks.length > 1
            ? t('selectedCount', { n: selectedBlocks.length })
            : singleBlock
              ? `#${singleBlockIdx + 1}`
              : ''}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3 text-xs">
        {/* EMPTY STATE */}
        {selectedBlocks.length === 0 && (
          <div className="rounded-lg border border-slate-200 dark:border-[#262d3b] bg-slate-50/60 dark:bg-[#191e28] p-3 flex flex-col gap-2">
            <h3 className="font-display text-xs font-semibold text-slate-800 dark:text-slate-100">
              {t('inspEmptyTitle')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {t('inspEmptyHint')}
            </p>
            <div className="pt-1 border-t border-slate-200 dark:border-[#262d3b] flex flex-col gap-1 font-mono-num text-[11px] text-slate-600 dark:text-slate-300">
              <div>Blocks: {items.length}</div>
              <div>
                Start / End: {stripSettings.startMarginPx} px / {stripSettings.endMarginPx} px
              </div>
            </div>
          </div>
        )}

        {/* MULTI-BLOCK SELECTION */}
        {selectedBlocks.length > 1 && (
          <>
            {selectedBlocks.some((b) => b.type === 'spacer') && (
              <div className="rounded-lg border border-slate-200 dark:border-[#262d3b] bg-slate-50/60 dark:bg-[#191e28] p-3 flex flex-col gap-2">
                <h3 className="font-display text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {t('inspSpacerTitle')}
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={batchSpacerPx}
                    onChange={(e) => setBatchSpacerPx(Math.max(1, Math.min(300, parseInt(e.target.value, 10) || 1)))}
                    className="studio-input px-2 py-1 font-mono-num"
                  />
                  <select
                    value={batchCutStyle}
                    onChange={(e) => setBatchCutStyle(e.target.value as CutStyle)}
                    className="studio-input px-2 py-1"
                  >
                    <option value="dashed">{t('cutDashed')}</option>
                    <option value="solid">{t('cutSolid')}</option>
                    <option value="ticks">{t('cutTicks')}</option>
                    <option value="dot">{t('cutDot')}</option>
                    <option value="blank">{t('cutBlank')}</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => onBatchApplySpacers(batchSpacerPx, batchCutStyle)}
                  className="w-full py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-medium"
                >
                  {t('btnApplySpacers')}
                </button>
              </div>
            )}

            {selectedBlocks.some((b) => b.type === 'label') && (
              <div className="rounded-lg border border-slate-200 dark:border-[#262d3b] bg-slate-50/60 dark:bg-[#191e28] p-3 flex flex-col gap-2">
                <h3 className="font-display text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {t('inspBatchTitle', { n: selectedBlocks.length })}
                </h3>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={batchCopies}
                    onChange={(e) => setBatchCopies(Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 1)))}
                    className="studio-input w-16 px-2 py-1 font-mono-num"
                  />
                  <button
                    type="button"
                    onClick={() => onBatchApplyCopies(batchCopies)}
                    className="flex-1 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-medium"
                  >
                    {t('btnApplyCopies')}
                  </button>
                </div>
                {selectedBlocks.filter((b) => b.type === 'label').length > 1 && (
                  <button
                    type="button"
                    onClick={onLinkSelectedLabels}
                    className="w-full py-1.5 rounded-md bg-slate-200 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] text-slate-800 dark:text-slate-100 font-medium"
                  >
                    {t('btnLinkSelected')}
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onDeleteSelectedBlocks}
              className="w-full py-1.5 rounded-md bg-red-600/15 hover:bg-red-600/25 text-red-600 dark:text-red-400 font-medium"
            >
              {t('btnDeleteSelected')}
            </button>
          </>
        )}

        {/* SINGLE SPACER BLOCK */}
        {singleBlock?.type === 'spacer' && (
          <>
            <div className="rounded-lg border border-slate-200 dark:border-[#262d3b] bg-slate-50/60 dark:bg-[#191e28] p-3 flex flex-col gap-2.5">
              <h3 className="font-display text-xs font-semibold text-slate-800 dark:text-slate-100">
                {t('inspSpacerTitle')}
              </h3>
              <label className="flex flex-col gap-1">
                <span className="text-slate-600 dark:text-slate-300 font-mono-num">
                  {t('widthPxLabel')}: {singleBlock.widthPx} px ({pxToMm(singleBlock.widthPx)} mm)
                </span>
                <input
                  type="range"
                  min={1}
                  max={300}
                  value={singleBlock.widthPx}
                  onChange={(e) =>
                    onUpdateSpacer(singleBlock.id, {
                      widthPx: Math.max(1, Math.min(300, parseInt(e.target.value, 10) || 1)),
                    })
                  }
                  className="accent-blue-600"
                />
                <input
                  type="number"
                  min={1}
                  max={300}
                  value={singleBlock.widthPx}
                  onChange={(e) =>
                    onUpdateSpacer(singleBlock.id, {
                      widthPx: Math.max(1, Math.min(300, parseInt(e.target.value, 10) || 1)),
                    })
                  }
                  className="studio-input px-2 py-1 font-mono-num"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-slate-600 dark:text-slate-300">{t('cutMarkLabel')}</span>
                <select
                  value={singleBlock.cutMark ? singleBlock.cutStyle : 'blank'}
                  onChange={(e) => {
                    const style = e.target.value as CutStyle;
                    onUpdateSpacer(singleBlock.id, { cutStyle: style, cutMark: style !== 'blank' });
                  }}
                  className="studio-input px-2 py-1"
                >
                  <option value="dashed">{t('cutDashed')}</option>
                  <option value="solid">{t('cutSolid')}</option>
                  <option value="ticks">{t('cutTicks')}</option>
                  <option value="dot">{t('cutDot')}</option>
                  <option value="blank">{t('cutBlank')}</option>
                </select>
              </label>

              <button
                type="button"
                onClick={() => onApplySpacerToAll(singleBlock.widthPx, singleBlock.cutStyle)}
                className="w-full py-1.5 rounded-md bg-slate-200 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] text-slate-800 dark:text-slate-100 font-medium"
              >
                {t('btnApplyAllSpacers')}
              </button>
            </div>

            <button
              type="button"
              onClick={onDeleteSelectedBlocks}
              className="w-full py-1.5 rounded-md bg-red-600/15 hover:bg-red-600/25 text-red-600 dark:text-red-400 font-medium"
            >
              {t('btnDeleteSelected')}
            </button>
          </>
        )}

        {/* SINGLE LABEL BLOCK: LAYER LIST + OBJECT/GROUP PROPERTIES */}
        {activeLabel && (
          <>
            {/* 1. Z-Order Object Layers List */}
            <div className="rounded-lg border border-slate-200 dark:border-[#262d3b] bg-slate-50/60 dark:bg-[#191e28] p-2.5 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-1 flex-wrap">
                <h3 className="font-display text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {t('layersTitle')}
                </h3>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={selectedObjects.length === 0}
                    onClick={onCopyObjects}
                    title={`${t('btnCopy')} (Ctrl+C)`}
                    className="p-1 rounded bg-slate-200/80 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={!canPasteObjects}
                    onClick={onPasteClipboard}
                    title={`${t('btnPaste')} (Ctrl+V)`}
                    className="p-1 rounded bg-slate-200/80 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <ClipboardPaste className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={selectedObjects.length === 0}
                    onClick={onDeleteSelectedObjects}
                    title={`${t('btnDeleteObj')} (Del)`}
                    className="p-1 rounded bg-slate-200/80 dark:bg-[#262e3d] hover:bg-red-100 dark:hover:bg-red-950/40 text-slate-700 dark:text-slate-200 hover:text-red-600 disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                  <span className="h-3.5 w-px bg-slate-300 dark:bg-[#323b4e] mx-0.5" aria-hidden="true" />
                  <button
                    type="button"
                    disabled={selectedObjects.length < 2}
                    onClick={onGroupSelected}
                    title={`${t('btnGroup')} (Ctrl+G)`}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-slate-200/80 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <Group className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={!hasGroupInSel}
                    onClick={onUngroupSelected}
                    title={`${t('btnUngroup')} (Ctrl+Shift+G)`}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-slate-200/80 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <Ungroup className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div id="objLayerList" className="flex flex-col gap-1 max-h-52 overflow-y-auto">
                {displayLayers.length === 0 ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 py-2">
                    {t('layersEmpty')}
                  </p>
                ) : (
                  displayLayers.map((obj, dispIdx) => {
                    const isSel = selectedObjectIds.has(obj.id);
                    const gNum = obj.groupId ? groupNumbers.get(obj.groupId) : null;
                    const labelPreview =
                      obj.kind === 'text'
                        ? (obj.text || obj.name).split('\n')[0]
                        : obj.kind === 'qr'
                          ? obj.qrPayload || obj.name
                          : obj.kind === 'shape'
                            ? obj.shapeId === 'sym_power' && obj.name === 'Power On/Off'
                              ? getShapeCatalogEntry(obj.shapeId).name
                              : obj.name || getShapeCatalogEntry(obj.shapeId).name
                            : obj.imageSpec?.title || obj.name;

                    return (
                      <div
                        key={obj.id}
                        onClick={(e) => handleLayerSelect(e, obj, dispIdx)}
                        className={`flex items-center gap-1 px-1.5 py-1 rounded-md border cursor-pointer transition-colors ${
                          isSel
                            ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500'
                            : 'bg-white dark:bg-[#141820] border-slate-200 dark:border-[#262d3b] hover:border-slate-300 dark:hover:border-[#374154]'
                        } ${!obj.visible ? 'opacity-50' : ''}`}
                      >
                        <button
                          type="button"
                          title={t('toggleVisibility')}
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateLabelObjects(
                              (objs) => objs.map((o) => (o.id === obj.id ? { ...o, visible: !o.visible } : o)),
                              true
                            );
                          }}
                          className="p-0.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 shrink-0"
                        >
                          {obj.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>

                        {renderKindIcon(obj.kind)}

                        <div className="flex-1 min-w-0">
                          <div className="truncate text-[11px] font-medium text-slate-800 dark:text-slate-100 flex items-center gap-1">
                            <span className="truncate">{labelPreview}</span>
                            {(obj.lockX || obj.lockY) && (
                              <span
                                title={
                                  obj.lockX && obj.lockY
                                    ? t('lockedXY')
                                    : obj.lockX
                                      ? t('lockedX')
                                      : t('lockedY')
                                }
                                className="inline-flex items-center gap-0.5 text-[9px] font-mono-num font-semibold text-amber-600 dark:text-amber-400 shrink-0"
                              >
                                <Lock className="w-2.5 h-2.5" />
                                <span>{obj.lockX && obj.lockY ? 'XY' : obj.lockX ? 'X' : 'Y'}</span>
                              </span>
                            )}
                          </div>
                          {(gNum || obj.blendMode !== 'normal') && (
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                              {gNum && (
                                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                  {t('groupTag', { n: gNum })}
                                </span>
                              )}
                              {obj.blendMode !== 'normal' && (
                                <span className="uppercase font-mono-num">{obj.blendMode}</span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={dispIdx === 0}
                            title={t('moveLayerUp')}
                            onClick={(e) => {
                              e.stopPropagation();
                              moveLayerZ(obj.id, 'up');
                            }}
                            className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-[#262e3d] disabled:opacity-25"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={dispIdx === displayLayers.length - 1}
                            title={t('moveLayerDown')}
                            onClick={(e) => {
                              e.stopPropagation();
                              moveLayerZ(obj.id, 'down');
                            }}
                            className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-[#262e3d] disabled:opacity-25"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            title={t('btnDuplicateObj')}
                            onClick={(e) => {
                              e.stopPropagation();
                              duplicateLayer(obj);
                            }}
                            className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-[#262e3d]"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            title={t('btnResetObj')}
                            onClick={(e) => {
                              e.stopPropagation();
                              onUpdateLabelObjects(
                                (objs) => objs.map((o) => (o.id === obj.id ? resetObjectTransform(o) : o)),
                                true
                              );
                            }}
                            className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-[#262e3d]"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            title={t('btnDeleteObj')}
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteLayer(obj.id);
                            }}
                            className="p-0.5 rounded text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* 2. MULTI-OBJECT / GROUP TRANSFORM CONTROLS */}
            {selectedObjects.length > 1 && (
              <div className="rounded-lg border border-slate-200 dark:border-[#262d3b] bg-slate-50/60 dark:bg-[#191e28] p-2.5 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {t('inspGroupPropsTitle')}
                  </h3>
                  <span className="font-mono-num text-[11px] text-blue-600 dark:text-blue-400">
                    {t('selectedObjectsCount', { n: selectedObjects.length })}
                  </span>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('groupNudgeLabel')}
                  </span>
                  <div className="grid grid-cols-4 gap-1">
                    <button
                      type="button"
                      onClick={() => nudgeSelectedObjects(-2, 0)}
                      className="py-1 rounded bg-slate-200/80 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] font-mono-num"
                    >
                      ← X
                    </button>
                    <button
                      type="button"
                      onClick={() => nudgeSelectedObjects(2, 0)}
                      className="py-1 rounded bg-slate-200/80 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] font-mono-num"
                    >
                      X →
                    </button>
                    <button
                      type="button"
                      onClick={() => nudgeSelectedObjects(0, -3)}
                      className="py-1 rounded bg-slate-200/80 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] font-mono-num"
                    >
                      ↑ Y
                    </button>
                    <button
                      type="button"
                      onClick={() => nudgeSelectedObjects(0, 3)}
                      className="py-1 rounded bg-slate-200/80 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] font-mono-num"
                    >
                      ↓ Y
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('groupUniformScaleLabel')}
                  </span>
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      { label: '−10%', f: 0.9 },
                      { label: '−5%', f: 0.95 },
                      { label: '+5%', f: 1.05 },
                      { label: '+10%', f: 1.1 },
                    ].map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => scaleSelectedGroupBy(s.f)}
                        className="py-1 rounded bg-slate-200/80 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] font-mono-num text-[11px]"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Multi-select Lock X / Lock Y toggles */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const allX = selectedObjects.every((o) => o.lockX);
                      onUpdateLabelObjects(
                        (objs) => objs.map((o) => (selectedObjectIds.has(o.id) ? { ...o, lockX: !allX } : o)),
                        true
                      );
                    }}
                    className={`inline-flex items-center justify-center gap-1 py-1 rounded text-[11px] font-medium border transition-colors ${
                      selectedObjects.every((o) => o.lockX)
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-white dark:bg-[#141820] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-[#374154]'
                    }`}
                  >
                    {selectedObjects.every((o) => o.lockX) ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    <span>{t('lockXLabel')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const allY = selectedObjects.every((o) => o.lockY);
                      onUpdateLabelObjects(
                        (objs) => objs.map((o) => (selectedObjectIds.has(o.id) ? { ...o, lockY: !allY } : o)),
                        true
                      );
                    }}
                    className={`inline-flex items-center justify-center gap-1 py-1 rounded text-[11px] font-medium border transition-colors ${
                      selectedObjects.every((o) => o.lockY)
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-white dark:bg-[#141820] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-[#374154]'
                    }`}
                  >
                    {selectedObjects.every((o) => o.lockY) ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    <span>{t('lockYLabel')}</span>
                  </button>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="text-slate-600 dark:text-slate-300">{t('blendModeLabel')}</span>
                  <select
                    id="objBlendMode"
                    value={selectedObjects[0].blendMode}
                    onChange={(e) => {
                      const mode = e.target.value as BlendMode;
                      onUpdateLabelObjects(
                        (objs) => objs.map((o) => (selectedObjectIds.has(o.id) ? { ...o, blendMode: mode } : o)),
                        true
                      );
                    }}
                    className="studio-input px-2 py-1"
                  >
                    <option value="normal">{t('blendNormal')}</option>
                    <option value="xor">{t('blendXor')}</option>
                    <option value="invert_self">{t('blendInvertSelf')}</option>
                    <option value="white_backing">{t('blendWhiteBacking')}</option>
                    <option value="black_backing">{t('blendBlackBacking')}</option>
                  </select>
                </label>

                <button
                  type="button"
                  id="objResetBtn"
                  onClick={() =>
                    onUpdateLabelObjects(
                      (objs) => objs.map((o) => (selectedObjectIds.has(o.id) ? resetObjectTransform(o) : o)),
                      true
                    )
                  }
                  className="w-full py-1.5 rounded-md bg-slate-200 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('btnResetObj')}</span>
                </button>
              </div>
            )}

            {/* 3. SINGLE OBJECT PROPERTIES */}
            {singleObj && (
              <div className="rounded-lg border border-slate-200 dark:border-[#262d3b] bg-slate-50/60 dark:bg-[#191e28] p-2.5 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {t('inspObjectPropsTitle')}
                  </h3>
                  <button
                    type="button"
                    id="objResetBtn"
                    onClick={() =>
                      onUpdateLabelObjects(
                        (objs) => objs.map((o) => (o.id === singleObj.id ? resetObjectTransform(o) : o)),
                        true
                      )
                    }
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200/80 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] text-[11px] font-medium"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t('btnResetObj')}</span>
                  </button>
                </div>

                {/* Text-specific controls */}
                {singleObj.kind === 'text' && (
                  <div className="flex flex-col gap-2 pb-2 border-b border-slate-200 dark:border-[#262d3b]">
                    <label className="flex flex-col gap-1">
                      <span className="text-slate-600 dark:text-slate-300">{t('textContentLabel')}</span>
                      <textarea
                        rows={2}
                        value={singleObj.text ?? ''}
                        onFocus={(e) => onFocusTextInput(e.currentTarget)}
                        onChange={(e) => updateSingleObj({ text: e.target.value }, true)}
                        className="studio-input px-2 py-1.5 font-mono-num text-xs resize-y"
                      />
                    </label>

                    {batchHeaders.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {batchHeaders.map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() =>
                              updateSingleObj({ text: `${singleObj.text || ''}{{${h}}}` }, true)
                            }
                            className="px-1.5 py-0.5 rounded text-[10px] font-mono-num bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/50"
                          >
                            {`{{${h}}}`}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Font Family Selector (Low-Pixel Bitmap + Thermal Vector) */}
                    <label className="flex flex-col gap-1">
                      <span className="text-slate-600 dark:text-slate-300">{t('fontFamilyLabel')}</span>
                      <select
                        id="objFontFamily"
                        value={singleObj.fontFamily || 'sans'}
                        onChange={(e) => {
                          const fam = e.target.value as FontFamilyId;
                          const opt = FONT_OPTIONS.find((f) => f.id === fam);
                          if (opt?.group === 'pixel' && singleObj.fontSize === 'auto') {
                            updateSingleObj({ fontFamily: fam, fontSize: (opt.nativePx || 7) * 2 }, true);
                          } else {
                            updateSingleObj({ fontFamily: fam }, true);
                          }
                        }}
                        className="studio-input px-2 py-1"
                      >
                        <optgroup label={t('fontGroupPixel')}>
                          {FONT_OPTIONS.filter((f) => f.group === 'pixel').map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.label}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label={t('fontGroupVector')}>
                          {FONT_OPTIONS.filter((f) => f.group === 'vector').map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.label}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="text-slate-600 dark:text-slate-300">{t('fontSizeLabel')}</span>
                        <select
                          value={fontDropdownValue(singleObj)}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === 'custom') {
                              setCustomFontForced((prev) => ({ ...prev, [singleObj.id]: true }));
                              const fallbackPx = typeof singleObj.fontSize === 'number' ? singleObj.fontSize : 24;
                              updateSingleObj({ fontSize: fallbackPx }, true);
                            } else if (val === 'auto') {
                              setCustomFontForced((prev) => ({ ...prev, [singleObj.id]: false }));
                              updateSingleObj({ fontSize: 'auto' }, true);
                            } else {
                              setCustomFontForced((prev) => ({ ...prev, [singleObj.id]: false }));
                              updateSingleObj({ fontSize: parseInt(val, 10) || 16 }, true);
                            }
                          }}
                          className="studio-input px-2 py-1 font-mono-num"
                        >
                          <option value="auto">{t('fontAuto')}</option>
                          {FONT_PRESET_SIZES.map((px) => (
                            <option key={px} value={String(px)}>
                              {px} px
                            </option>
                          ))}
                          <option value="custom">{t('fontCustomOption')}</option>
                        </select>
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="text-slate-600 dark:text-slate-300">{t('alignLabel')}</span>
                        <select
                          value={singleObj.align || 'left'}
                          onChange={(e) => updateSingleObj({ align: e.target.value as TextAlignMode }, true)}
                          className="studio-input px-2 py-1"
                        >
                          <option value="left">{t('alignLeft')}</option>
                          <option value="center">{t('alignCenter')}</option>
                          <option value="right">{t('alignRight')}</option>
                        </select>
                      </label>
                    </div>

                    {/* Custom pixel font size input (bFontCustomPx) */}
                    {isCustomFontMode(singleObj) && (
                      <label className="flex flex-col gap-1">
                        <span className="text-slate-600 dark:text-slate-300">{t('fontCustomInputLabel')}</span>
                        <input
                          id="bFontCustomPx"
                          type="number"
                          min={6}
                          max={256}
                          step={1}
                          value={typeof singleObj.fontSize === 'number' ? singleObj.fontSize : 24}
                          onChange={(e) => {
                            const px = Math.max(6, Math.min(256, parseInt(e.target.value, 10) || 12));
                            updateSingleObj({ fontSize: px }, true);
                          }}
                          className="studio-input px-2 py-1 font-mono-num"
                        />
                      </label>
                    )}

                    <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200">
                      <input
                        type="checkbox"
                        checked={singleObj.bold !== false}
                        onChange={(e) => updateSingleObj({ bold: e.target.checked }, true)}
                        className="accent-blue-600"
                      />
                      <span>{t('boldLabel')}</span>
                    </label>
                  </div>
                )}

                {/* QR-specific controls */}
                {singleObj.kind === 'qr' && (
                  <div className="flex flex-col gap-2 pb-2 border-b border-slate-200 dark:border-[#262d3b]">
                    <label className="flex flex-col gap-1">
                      <span className="text-slate-600 dark:text-slate-300">{t('qrPayloadLabel')}</span>
                      <input
                        type="text"
                        value={singleObj.qrPayload ?? ''}
                        onFocus={(e) => onFocusTextInput(e.currentTarget)}
                        onChange={(e) => updateSingleObj({ qrPayload: e.target.value }, true)}
                        className="studio-input px-2 py-1 font-mono-num"
                      />
                    </label>
                    {batchHeaders.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {batchHeaders.map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() =>
                              updateSingleObj({ qrPayload: `${singleObj.qrPayload || ''}{{${h}}}` }, true)
                            }
                            className="px-1.5 py-0.5 rounded text-[10px] font-mono-num bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                          >
                            {`{{${h}}}`}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="text-slate-600 dark:text-slate-300">{t('qrEccLabel')}</span>
                        <select
                          value={singleObj.ecc || 'M'}
                          onChange={(e) => updateSingleObj({ ecc: e.target.value as EccLevel }, true)}
                          className="studio-input px-2 py-1"
                        >
                          <option value="L">L (7%)</option>
                          <option value="M">M (15%)</option>
                          <option value="Q">Q (25%)</option>
                          <option value="H">H (30%)</option>
                        </select>
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-slate-600 dark:text-slate-300">{t('qrQuietLabel')}</span>
                        <select
                          value={singleObj.quietZone ?? 1}
                          onChange={(e) => updateSingleObj({ quietZone: parseInt(e.target.value, 10) || 0 }, true)}
                          className="studio-input px-2 py-1 font-mono-num"
                        >
                          <option value={0}>0 px</option>
                          <option value={1}>1 px</option>
                          <option value={2}>2 px</option>
                          <option value={3}>3 px</option>
                        </select>
                      </label>
                    </div>
                    <label className="flex flex-col gap-1">
                      <span className="text-slate-600 dark:text-slate-300 font-mono-num">
                        {t('qrBaseSizeLabel')}: {singleObj.qrBasePct ?? 90}%
                      </span>
                      <input
                        type="range"
                        min={25}
                        max={100}
                        step={5}
                        value={singleObj.qrBasePct ?? 90}
                        onChange={(e) => updateSingleObj({ qrBasePct: parseInt(e.target.value, 10) || 90 }, true)}
                        className="accent-blue-600"
                      />
                    </label>
                  </div>
                )}

                {/* Shape / Border / Line / Arrow / Symbol controls */}
                {singleObj.kind === 'shape' && (() => {
                  const shapeEntry = getShapeCatalogEntry(singleObj.shapeId);
                  return (
                    <div className="flex flex-col gap-2 pb-2 border-b border-slate-200 dark:border-[#262d3b]">
                      <label className="flex flex-col gap-1">
                        <span className="text-slate-600 dark:text-slate-300">{t('shapePresetLabel')}</span>
                        <select
                          value={singleObj.shapeId || 'rect_frame'}
                          onChange={(e) => {
                            const nextId = e.target.value as ShapePresetId;
                            const nextEntry = getShapeCatalogEntry(nextId);
                            updateSingleObj(
                              {
                                shapeId: nextId,
                                name: nextEntry.name,
                                strokeWidthPx: singleObj.strokeWidthPx ?? nextEntry.defaultStrokePx,
                                shapeFilled: nextEntry.supportsFill ? Boolean(singleObj.shapeFilled) : false,
                              },
                              true
                            );
                          }}
                          className="studio-input px-2 py-1"
                        >
                          {SHAPE_CATEGORIES.map((cat) => (
                            <optgroup key={cat.id} label={cat.label}>
                              {SHAPES_CATALOG.filter((s) => s.category === cat.id).map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-600 dark:text-slate-300">
                            {t('strokeThicknessLabel')}
                          </span>
                          <span className="font-mono-num text-slate-700 dark:text-slate-200">
                            {singleObj.strokeWidthPx ?? shapeEntry.defaultStrokePx} px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={12}
                          step={1}
                          value={singleObj.strokeWidthPx ?? shapeEntry.defaultStrokePx}
                          onChange={(e) =>
                            updateSingleObj(
                              { strokeWidthPx: Math.max(1, Math.min(12, parseInt(e.target.value, 10) || 1)) },
                              false
                            )
                          }
                          onPointerUp={() => onUpdateLabelObjects((o) => o, true)}
                          className="accent-blue-600"
                        />
                      </label>

                      <label className="flex flex-col gap-0.5">
                        <span className="text-slate-600 dark:text-slate-300 font-mono-num">
                          {t('shapeBaseSizeLabel')}: {singleObj.shapeBasePct ?? shapeEntry.defaultBasePct}%
                        </span>
                        <input
                          type="range"
                          min={15}
                          max={100}
                          step={5}
                          value={singleObj.shapeBasePct ?? shapeEntry.defaultBasePct}
                          onChange={(e) =>
                            updateSingleObj({ shapeBasePct: parseInt(e.target.value, 10) || 75 }, false)
                          }
                          onPointerUp={() => onUpdateLabelObjects((o) => o, true)}
                          className="accent-blue-600"
                        />
                      </label>

                      {shapeEntry.supportsFill && (
                        <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200">
                          <input
                            type="checkbox"
                            checked={Boolean(singleObj.shapeFilled)}
                            onChange={(e) => updateSingleObj({ shapeFilled: e.target.checked }, true)}
                            className="accent-blue-600"
                          />
                          <span>{t('shapeFilledLabel')}</span>
                        </label>
                      )}
                    </div>
                  );
                })()}

                {/* Pixel Blend Mode / Underlay Inversion */}
                <label className="flex flex-col gap-1">
                  <span className="text-slate-600 dark:text-slate-300">{t('blendModeLabel')}</span>
                  <select
                    id="objBlendMode"
                    value={singleObj.blendMode || 'normal'}
                    onChange={(e) => updateSingleObj({ blendMode: e.target.value as BlendMode }, true)}
                    className="studio-input px-2 py-1"
                  >
                    <option value="normal">{t('blendNormal')}</option>
                    <option value="xor">{t('blendXor')}</option>
                    <option value="invert_self">{t('blendInvertSelf')}</option>
                    <option value="white_backing">{t('blendWhiteBacking')}</option>
                    <option value="black_backing">{t('blendBlackBacking')}</option>
                  </select>
                </label>

                {/* Position X / Y (%) with Independent Axis Lock Switches */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <span className="text-slate-600 dark:text-slate-300">{t('posXLabel')}</span>
                    <div className="flex items-center gap-1">
                      <input
                        id="objPosXInput"
                        type="number"
                        min={-25}
                        max={125}
                        step={1}
                        disabled={Boolean(singleObj.lockX)}
                        value={Math.round(singleObj.xPct * 10) / 10}
                        onChange={(e) =>
                          updateSingleObj(
                            { xPct: Math.max(-25, Math.min(125, parseFloat(e.target.value) || 0)) },
                            true
                          )
                        }
                        className="studio-input w-full min-w-0 px-2 py-1 font-mono-num disabled:opacity-50"
                      />
                      <button
                        type="button"
                        id="objLockXBtn"
                        aria-pressed={Boolean(singleObj.lockX)}
                        title={singleObj.lockX ? t('unlockXTip') : t('lockXTip')}
                        onClick={() => updateSingleObj({ lockX: !singleObj.lockX }, true)}
                        className={`p-1.5 rounded border shrink-0 transition-colors ${
                          singleObj.lockX
                            ? 'bg-amber-600 border-amber-600 text-white'
                            : 'bg-white dark:bg-[#141820] border-slate-300 dark:border-[#374154] text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        {singleObj.lockX ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-slate-600 dark:text-slate-300">{t('posYLabel')}</span>
                    <div className="flex items-center gap-1">
                      <input
                        id="objPosYInput"
                        type="number"
                        min={-25}
                        max={125}
                        step={1}
                        disabled={Boolean(singleObj.lockY)}
                        value={Math.round(singleObj.yPct * 10) / 10}
                        onChange={(e) =>
                          updateSingleObj(
                            { yPct: Math.max(-25, Math.min(125, parseFloat(e.target.value) || 0)) },
                            true
                          )
                        }
                        className="studio-input w-full min-w-0 px-2 py-1 font-mono-num disabled:opacity-50"
                      />
                      <button
                        type="button"
                        id="objLockYBtn"
                        aria-pressed={Boolean(singleObj.lockY)}
                        title={singleObj.lockY ? t('unlockYTip') : t('lockYTip')}
                        onClick={() => updateSingleObj({ lockY: !singleObj.lockY }, true)}
                        className={`p-1.5 rounded border shrink-0 transition-colors ${
                          singleObj.lockY
                            ? 'bg-amber-600 border-amber-600 text-white'
                            : 'bg-white dark:bg-[#141820] border-slate-300 dark:border-[#374154] text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        {singleObj.lockY ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Stretch X / Y (%) */}
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-slate-600 dark:text-slate-300 font-mono-num">
                      {t('scaleXLabel')}
                    </span>
                    <input
                      id="objScaleXInput"
                      type="number"
                      min={10}
                      max={400}
                      step={5}
                      value={Math.round(singleObj.scaleX)}
                      onChange={(e) =>
                        updateSingleObj(
                          { scaleX: Math.max(10, Math.min(400, parseInt(e.target.value, 10) || 100)) },
                          true
                        )
                      }
                      className="studio-input px-2 py-1 font-mono-num"
                    />
                    <input
                      type="range"
                      min={20}
                      max={300}
                      step={5}
                      value={Math.min(300, Math.max(20, singleObj.scaleX))}
                      onChange={(e) => updateSingleObj({ scaleX: parseInt(e.target.value, 10) || 100 }, false)}
                      onPointerUp={() => onUpdateLabelObjects((o) => o, true)}
                      className="accent-blue-600"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-slate-600 dark:text-slate-300 font-mono-num">
                      {t('scaleYLabel')}
                    </span>
                    <input
                      id="objScaleYInput"
                      type="number"
                      min={10}
                      max={400}
                      step={5}
                      value={Math.round(singleObj.scaleY)}
                      onChange={(e) =>
                        updateSingleObj(
                          { scaleY: Math.max(10, Math.min(400, parseInt(e.target.value, 10) || 100)) },
                          true
                        )
                      }
                      className="studio-input px-2 py-1 font-mono-num"
                    />
                    <input
                      type="range"
                      min={20}
                      max={300}
                      step={5}
                      value={Math.min(300, Math.max(20, singleObj.scaleY))}
                      onChange={(e) => updateSingleObj({ scaleY: parseInt(e.target.value, 10) || 100 }, false)}
                      onPointerUp={() => onUpdateLabelObjects((o) => o, true)}
                      className="accent-blue-600"
                    />
                  </label>
                </div>

                {/* Rotation (-180..180) */}
                <label className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 dark:text-slate-300">{t('angleLabel')}</span>
                    <div className="flex items-center gap-1">
                      {[-90, 0, 90].map((deg) => (
                        <button
                          key={deg}
                          type="button"
                          onClick={() => updateSingleObj({ angle: deg }, true)}
                          className="px-1.5 py-0.5 rounded text-[10px] font-mono-num bg-slate-200/80 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50]"
                        >
                          {deg}°
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={1}
                      value={singleObj.angle}
                      onChange={(e) => updateSingleObj({ angle: parseInt(e.target.value, 10) || 0 }, false)}
                      onPointerUp={() => onUpdateLabelObjects((o) => o, true)}
                      className="flex-1 accent-blue-600"
                    />
                    <input
                      id="objAngleInput"
                      type="number"
                      min={-180}
                      max={180}
                      step={1}
                      value={Math.round(singleObj.angle)}
                      onChange={(e) =>
                        updateSingleObj(
                          { angle: Math.max(-180, Math.min(180, parseInt(e.target.value, 10) || 0)) },
                          true
                        )
                      }
                      className="studio-input w-16 px-1.5 py-1 font-mono-num text-right"
                    />
                  </div>
                </label>

                {/* Image-specific non-destructive tools */}
                {singleObj.kind === 'image' && singleObj.imageSpec && (
                  <div className="flex flex-col gap-2 pt-2 border-t border-slate-200 dark:border-[#262d3b]">
                    <span className="font-display text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {t('imgToolsTitle')}
                    </span>

                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateSingleImageSpec({ rotate: ((singleObj.imageSpec!.rotate || 0) - 90 + 360) % 360 })
                        }
                        className="py-1 rounded bg-slate-200/80 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50]"
                      >
                        {t('btnRotLeft')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateSingleImageSpec({ rotate: ((singleObj.imageSpec!.rotate || 0) + 90) % 360 })
                        }
                        className="py-1 rounded bg-slate-200/80 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50]"
                      >
                        {t('btnRotRight')}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSingleImageSpec({ crop: { x: 0, y: 0, w: 1, h: 1 } })}
                        className="py-1 rounded bg-slate-200/80 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50]"
                      >
                        {t('btnResetCrop')}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSingleImageSpec({ flipX: !singleObj.imageSpec!.flipX })}
                        className="py-1 rounded bg-slate-200/80 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50]"
                      >
                        {t('btnFlipH')}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSingleImageSpec({ flipY: !singleObj.imageSpec!.flipY })}
                        className="py-1 rounded bg-slate-200/80 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50]"
                      >
                        {t('btnFlipV')}
                      </button>
                    </div>

                    <label className="flex flex-col gap-1">
                      <span className="text-slate-600 dark:text-slate-300">{t('ditherLabel')}</span>
                      <select
                        value={singleObj.imageSpec.dither || 'threshold'}
                        onChange={(e) => updateSingleImageSpec({ dither: e.target.value as DitherMode })}
                        className="studio-input px-2 py-1"
                      >
                        <option value="threshold">{t('ditherThresh')}</option>
                        <option value="atkinson">{t('ditherAtkinson')}</option>
                        <option value="floyd">{t('ditherFloyd')}</option>
                      </select>
                    </label>

                    <label className="flex flex-col gap-0.5">
                      <span className="text-slate-600 dark:text-slate-300 font-mono-num">
                        {t('imgBaseSizeLabel')}: {singleObj.imgBasePct ?? 95}%
                      </span>
                      <input
                        type="range"
                        min={25}
                        max={100}
                        step={5}
                        value={singleObj.imgBasePct ?? 95}
                        onChange={(e) => updateSingleObj({ imgBasePct: parseInt(e.target.value, 10) || 95 }, true)}
                        className="accent-blue-600"
                      />
                    </label>

                    <label className="flex flex-col gap-0.5">
                      <span className="text-slate-600 dark:text-slate-300 font-mono-num">
                        {t('threshShort')}: {singleObj.imageSpec.threshold}
                      </span>
                      <input
                        type="range"
                        min={10}
                        max={250}
                        value={singleObj.imageSpec.threshold}
                        onChange={(e) => updateSingleImageSpec({ threshold: parseInt(e.target.value, 10) || 160 }, false)}
                        onPointerUp={() => onUpdateLabelObjects((o) => o, true)}
                        className="accent-blue-600"
                      />
                    </label>

                    <label className="flex flex-col gap-0.5">
                      <span className="text-slate-600 dark:text-slate-300 font-mono-num">
                        {t('brightnessLabel')}: {singleObj.imageSpec.brightness}
                      </span>
                      <input
                        type="range"
                        min={-60}
                        max={60}
                        value={singleObj.imageSpec.brightness}
                        onChange={(e) => updateSingleImageSpec({ brightness: parseInt(e.target.value, 10) || 0 }, false)}
                        onPointerUp={() => onUpdateLabelObjects((o) => o, true)}
                        className="accent-blue-600"
                      />
                    </label>

                    <label className="flex flex-col gap-0.5">
                      <span className="text-slate-600 dark:text-slate-300 font-mono-num">
                        {t('contrastLabel')}: {singleObj.imageSpec.contrast}
                      </span>
                      <input
                        type="range"
                        min={-60}
                        max={80}
                        value={singleObj.imageSpec.contrast}
                        onChange={(e) => updateSingleImageSpec({ contrast: parseInt(e.target.value, 10) || 0 }, false)}
                        onPointerUp={() => onUpdateLabelObjects((o) => o, true)}
                        className="accent-blue-600"
                      />
                    </label>

                    <div className="flex items-center gap-3 flex-wrap">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={singleObj.imageSpec.invert}
                          onChange={(e) => updateSingleImageSpec({ invert: e.target.checked })}
                          className="accent-blue-600"
                        />
                        <span>{t('invertLabel')}</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={singleObj.imageSpec.autoTrim}
                          onChange={(e) => updateSingleImageSpec({ autoTrim: e.target.checked })}
                          className="accent-blue-600"
                        />
                        <span>{t('autoCropShort')}</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 4. LINKED TEMPLATE RECORD DATA & COPIES */}
            <div className="rounded-lg border border-slate-200 dark:border-[#262d3b] bg-slate-50/60 dark:bg-[#191e28] p-2.5 flex flex-col gap-2">
              {linkedTpl && (
                <div className="flex flex-col gap-2 pb-2 border-b border-slate-200 dark:border-[#262d3b]">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 font-display font-semibold text-blue-600 dark:text-blue-400">
                      <Link2 className="w-3.5 h-3.5" />
                      <span>{t('linkedGroupLabel', { n: linkedSiblingsCount })}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onUnlinkLabel(activeLabel.id)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] text-[11px]"
                    >
                      <Unlink className="w-3 h-3" />
                      <span>{t('btnUnlinkLabel')}</span>
                    </button>
                  </div>

                  {activeLabel.recordData && Object.keys(activeLabel.recordData).length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {t('recordFieldsTitle')}
                      </span>
                      {Object.entries(activeLabel.recordData).map(([k, v]) => (
                        <label key={k} className="flex flex-col gap-0.5">
                          <span className="text-[11px] text-slate-600 dark:text-slate-300">{k}</span>
                          <input
                            type="text"
                            value={v}
                            onChange={(e) => onUpdateLinkedRecordCell(activeLabel.id, k, e.target.value)}
                            className="studio-input px-2 py-1 font-mono-num"
                          />
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <label className="flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">{t('copiesLabel')}</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={activeLabel.copies}
                  onChange={(e) =>
                    onUpdateBlockCopies(
                      activeLabel.id,
                      Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 1))
                    )
                  }
                  className="studio-input w-20 px-2 py-1 font-mono-num text-right"
                />
              </label>

              <button
                type="button"
                onClick={onDeleteSelectedBlocks}
                className="w-full py-1.5 rounded-md bg-red-600/15 hover:bg-red-600/25 text-red-600 dark:text-red-400 font-medium inline-flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t('btnDeleteSelected')}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
