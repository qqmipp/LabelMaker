import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crop,
  Grid3X3,
  Group,
  ImagePlus,
  Link2,
  Magnet,
  Maximize2,
  Minus,
  Plus,
  QrCode,
  Shapes,
  Type,
  Ungroup,
} from 'lucide-react';
import { GRID_STEP_OPTIONS, getTapeSpecs, pxToMm } from '../types';
import type {
  BorderStyle,
  FreeObject,
  GridSettings,
  LabelStripItem,
  LinkedTemplate,
  RenderedObjectBox,
  ShapePresetId,
  SnapGuide,
  TapeWidthKey,
} from '../types';
import {
  applyProportionalGroupScale,
  computeSnappedDelta,
  computeTextObjectLayout,
  getCombinedBoundingBox,
  getFramePadPx,
  renderFreeObjectsToCanvas,
} from '../engine/renderer';
import type { VariableContext } from '../engine/renderer';
import {
  getCaretMetricsAt,
  getSelectionRectsForRange,
  hitTestTextLayout,
} from '../engine/pixelFonts';
import { ensureDecodedImage } from '../engine/imagePipeline';
import { QUICK_SHAPE_IDS, getShapeCatalogEntry } from '../engine/shapesCatalog';
import { ShapeThumb } from './ShapeThumb';
import type { DictKey } from '../i18n/translations';

interface ProgramMonitorProps {
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  tapeWidth: TapeWidthKey;
  activeLabel: LabelStripItem | null;
  activeLabelIndex: number;
  linkedSiblingCount: number;
  templates: Record<string, LinkedTemplate>;
  selectedObjectIds: Set<string>;
  gridSettings: GridSettings;
  fallbackCtx?: VariableContext;
  defThreshold: number;
  renderTick: number;
  batchCount: number;
  previewRecordIdx: number;
  previewRowSummary: string;
  hasMappedPlaceholders: boolean;
  dataPreviewActive: boolean;
  onPrevRecord: () => void;
  onNextRecord: () => void;
  onAutoMapColumns: () => void;
  onCreateStarterLabel: (preset: 'qr_text' | 'text_only' | 'xor_badge' | 'blank') => void;
  onAddObject: (kind: 'text' | 'qr' | 'image') => void;
  onAddShape: (shapeId: ShapePresetId) => void;
  onOpenShapesCatalog: () => void;
  onSelectObjectIds: (next: Set<string>) => void;
  onGroupSelected: () => void;
  onUngroupSelected: () => void;
  onUpdateLabelObjects: (updater: (objs: FreeObject[]) => FreeObject[], commitHistory: boolean) => void;
  onUpdateLabelProps: (
    patch: Partial<
      Pick<
        LabelStripItem,
        'widthMode' | 'fixedWidthPx' | 'autoPadPx' | 'border' | 'borderThicknessPx' | 'borderStyle'
      >
    >
  ) => void;
  onAutoFitWidth: () => void;
  onResizeLabelWidthHand: (nextWidthPx: number, updatedObjects: FreeObject[], commitHistory: boolean) => void;
  onChangeGridSettings: (patch: Partial<GridSettings>) => void;
  onDropImageOntoLabel: (file: File) => void;
  onFocusArea?: () => void;
}

type HandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface DragSession {
  mode: 'move' | 'scale' | 'rotate' | 'crop';
  handle?: HandleDir;
  cropAction?: 'move' | 'nw' | 'ne' | 'sw' | 'se';
  startClientX: number;
  startClientY: number;
  startScale: number;
  startLabelW: number;
  startLabelH: number;
  startInnerW: number;
  startInnerH: number;
  startPxX: number;
  startPxY: number;
  startObjects: FreeObject[];
  startCombinedBox: { x: number; y: number; w: number; h: number; cx: number; cy: number };
  startCrop?: { x: number; y: number; w: number; h: number };
  cropObjId?: string;
}

interface EdgeResizeSession {
  side: 'left' | 'right';
  startClientX: number;
  startWidthPx: number;
  startScale: number;
  framePad: number;
  startObjects: FreeObject[];
  lastWidthPx: number;
  lastObjects: FreeObject[];
}

export const ProgramMonitor: React.FC<ProgramMonitorProps> = ({
  t,
  tapeWidth,
  activeLabel,
  activeLabelIndex,
  linkedSiblingCount,
  templates,
  selectedObjectIds,
  gridSettings,
  fallbackCtx,
  defThreshold,
  renderTick,
  batchCount,
  previewRecordIdx,
  previewRowSummary,
  hasMappedPlaceholders,
  dataPreviewActive,
  onPrevRecord,
  onNextRecord,
  onAutoMapColumns,
  onCreateStarterLabel,
  onAddObject,
  onAddShape,
  onOpenShapesCatalog,
  onSelectObjectIds,
  onGroupSelected,
  onUngroupSelected,
  onUpdateLabelObjects,
  onUpdateLabelProps,
  onAutoFitWidth,
  onResizeLabelWidthHand,
  onChangeGridSettings,
  onDropImageOntoLabel,
  onFocusArea,
}) => {
  const [monitorZoom, setMonitorZoom] = useState<number | 'fit'>('fit');
  const [zoomReadout, setZoomReadout] = useState('Fit');
  const [cropMode, setCropMode] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [activeGuides, setActiveGuides] = useState<SnapGuide[]>([]);
  const [shapesMenuOpen, setShapesMenuOpen] = useState(false);
  const [resizingWidthPx, setResizingWidthPx] = useState<number | null>(null);
  const [resizingSide, setResizingSide] = useState<'left' | 'right' | null>(null);
  const [edgeVisualShiftPx, setEdgeVisualShiftPx] = useState(0);
  const [stageDispH, setStageDispH] = useState(180);
  const [inlineEditObjId, setInlineEditObjId] = useState<string | null>(null);
  const [inlineSel, setInlineSel] = useState<{ start: number; end: number }>({ start: 0, end: 0 });
  const [caretVisible, setCaretVisible] = useState(true);
  const [dragEndNonce, setDragEndNonce] = useState(0);

  const boxRef = useRef<HTMLDivElement>(null);
  const baseCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const shapesMenuRef = useRef<HTMLDivElement>(null);
  const inlineTextareaRef = useRef<HTMLTextAreaElement>(null);
  const suppressInlineBlurRef = useRef(false);

  const labelDimsRef = useRef({ w: 220, h: 64, scale: 3 });
  const renderedBoxesRef = useRef<RenderedObjectBox[]>([]);
  const cropStageRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const dragRef = useRef<DragSession | null>(null);
  const edgeDragRef = useRef<EdgeResizeSession | null>(null);

  const { heightPx } = getTapeSpecs(tapeWidth);

  const editableObjects = useMemo(() => {
    if (!activeLabel) return [];
    if (activeLabel.templateId && templates[activeLabel.templateId]) {
      return templates[activeLabel.templateId].freeObjects;
    }
    return activeLabel.freeObjects;
  }, [activeLabel, templates]);

  const editableBorder = useMemo(() => {
    if (!activeLabel) return false;
    if (activeLabel.templateId && templates[activeLabel.templateId]) {
      return templates[activeLabel.templateId].border;
    }
    return activeLabel.border;
  }, [activeLabel, templates]);

  const editableBorderThickness = useMemo(() => {
    if (!activeLabel) return 1;
    const raw =
      activeLabel.templateId && templates[activeLabel.templateId]
        ? templates[activeLabel.templateId].borderThicknessPx
        : activeLabel.borderThicknessPx;
    return Math.max(1, Math.min(8, Math.round(raw ?? 1)));
  }, [activeLabel, templates]);

  const editableBorderStyle = useMemo<BorderStyle>(() => {
    if (!activeLabel) return 'solid';
    const raw =
      activeLabel.templateId && templates[activeLabel.templateId]
        ? templates[activeLabel.templateId].borderStyle
        : activeLabel.borderStyle;
    return raw || 'solid';
  }, [activeLabel, templates]);

  const editableWidthMode = useMemo(() => {
    if (!activeLabel) return 'fixed' as const;
    if (activeLabel.templateId && templates[activeLabel.templateId]) {
      return templates[activeLabel.templateId].widthMode;
    }
    return activeLabel.widthMode;
  }, [activeLabel, templates]);

  const editableFixedW = useMemo(() => {
    if (!activeLabel) return 220;
    if (activeLabel.templateId && templates[activeLabel.templateId]) {
      return templates[activeLabel.templateId].fixedWidthPx;
    }
    return activeLabel.fixedWidthPx;
  }, [activeLabel, templates]);

  const editableAutoPad = useMemo(() => {
    if (!activeLabel) return 8;
    const raw =
      activeLabel.templateId && templates[activeLabel.templateId]
        ? templates[activeLabel.templateId].autoPadPx
        : activeLabel.autoPadPx;
    return Math.max(0, Math.min(60, Math.round(raw ?? 8)));
  }, [activeLabel, templates]);

  // Single selected image object for non-destructive crop mode
  const singleSelectedImageObj = useMemo(() => {
    if (selectedObjectIds.size !== 1) return null;
    const id = Array.from(selectedObjectIds)[0];
    const obj = editableObjects.find((o) => o.id === id);
    return obj && obj.kind === 'image' && obj.imageSpec?.origDataUrl ? obj : null;
  }, [selectedObjectIds, editableObjects]);

  const singleSelectedTextObj = useMemo(() => {
    if (selectedObjectIds.size !== 1) return null;
    const id = Array.from(selectedObjectIds)[0];
    const obj = editableObjects.find((o) => o.id === id);
    return obj && obj.kind === 'text' ? obj : null;
  }, [selectedObjectIds, editableObjects]);

  const inlineEditObj = useMemo(() => {
    if (!inlineEditObjId) return null;
    return editableObjects.find((o) => o.id === inlineEditObjId && o.kind === 'text') || null;
  }, [inlineEditObjId, editableObjects]);

  const syncInlineSelectionFromEl = useCallback(() => {
    const ta = inlineTextareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart ?? 0;
    const end = ta.selectionEnd ?? start;
    setInlineSel({ start, end });
    setCaretVisible(true);
  }, []);

  const toTextObjectLocalCoords = useCallback(
    (obj: FreeObject, px: number, py: number) => {
      const { w: labelW, h: labelH } = labelDimsRef.current;
      const framePad = getFramePadPx(editableBorder, editableBorderThickness, editableBorderStyle);
      const innerW = Math.max(4, labelW - framePad * 2);
      const innerH = Math.max(8, labelH - framePad * 2);
      const layout = computeTextObjectLayout(obj, innerH);
      const cx = framePad + (obj.xPct / 100) * innerW;
      const cy = framePad + (obj.yPct / 100) * innerH;
      const sx = Math.max(10, Math.min(400, obj.scaleX || 100)) / 100;
      const sy = Math.max(10, Math.min(400, obj.scaleY || 100)) / 100;
      const rad = ((obj.angle || 0) * Math.PI) / 180;
      const dx = px - cx;
      const dy = py - cy;
      const cos = Math.cos(-rad);
      const sin = Math.sin(-rad);
      const rx = dx * cos - dy * sin;
      const ry = dx * sin + dy * cos;
      const localX = rx / sx + layout.bitmapW / 2;
      const localY = ry / sy + layout.bitmapH / 2;
      return { layout, localX, localY, cx, cy, sx, sy, rad };
    },
    [editableBorder, editableBorderThickness, editableBorderStyle]
  );

  const openInlineTextEditor = useCallback(
    (objId: string, clickLabelPt?: { px: number; py: number }) => {
      const obj = editableObjects.find((o) => o.id === objId && o.kind === 'text');
      if (!obj || cropMode) return;
      const textVal = obj.text ?? '';
      let caretPos = textVal.length;
      if (clickLabelPt) {
        const { layout, localX, localY } = toTextObjectLocalCoords(obj, clickLabelPt.px, clickLabelPt.py);
        caretPos = hitTestTextLayout(layout, localX, localY);
      }

      onSelectObjectIds(new Set([objId]));
      setInlineEditObjId(objId);
      setInlineSel({ start: caretPos, end: caretPos });
      setCaretVisible(true);
      setTimeout(() => {
        const ta = inlineTextareaRef.current;
        if (ta) {
          ta.focus({ preventScroll: true });
          ta.setSelectionRange(caretPos, caretPos);
          setInlineSel({ start: caretPos, end: caretPos });
          setCaretVisible(true);
        }
      }, 0);
    },
    [editableObjects, cropMode, onSelectObjectIds, toTextObjectLocalCoords]
  );

  const commitInlineTextEditor = useCallback(() => {
    if (!inlineEditObjId) return;
    setInlineEditObjId(null);
    onUpdateLabelObjects((objs) => objs, true);
  }, [inlineEditObjId, onUpdateLabelObjects]);

  useEffect(() => {
    setInlineEditObjId(null);
  }, [activeLabel?.id]);

  // Blink caret cleanly every 530ms while live-editing text on canvas
  useEffect(() => {
    if (!inlineEditObjId) return;
    setCaretVisible(true);
    const id = window.setInterval(() => {
      setCaretVisible((v) => !v);
    }, 530);
    return () => window.clearInterval(id);
  }, [inlineEditObjId, inlineSel.start, inlineSel.end, inlineEditObj?.text]);

  useEffect(() => {
    if (!singleSelectedImageObj && cropMode) setCropMode(false);
  }, [singleSelectedImageObj, cropMode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (cropMode) setCropMode(false);
        if (shapesMenuOpen) setShapesMenuOpen(false);
        if (inlineEditObjId) commitInlineTextEditor();
      }
      if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey && !inlineEditObjId && singleSelectedTextObj) {
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag !== 'input' && tag !== 'textarea' && tag !== 'select' && tag !== 'button') {
          e.preventDefault();
          openInlineTextEditor(singleSelectedTextObj.id);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cropMode, shapesMenuOpen, inlineEditObjId, singleSelectedTextObj, commitInlineTextEditor, openInlineTextEditor]);

  useEffect(() => {
    if (!shapesMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (shapesMenuRef.current && !shapesMenuRef.current.contains(e.target as Node)) {
        setShapesMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [shapesMenuOpen]);

  // Native non-passive wheel listener so wheel zoom NEVER scrolls the Program Monitor container or outer page
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      if (!activeLabel || cropMode) return;
      e.preventDefault();
      e.stopPropagation();
      if (dragRef.current || edgeDragRef.current) return;
      setMonitorZoom((prev) => {
        const cur = prev === 'fit' ? labelDimsRef.current.scale : prev;
        const step = e.deltaY < 0 ? 0.5 : -0.5;
        return Math.max(1, Math.min(10, +(cur + step).toFixed(2)));
      });
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [activeLabel, cropMode]);

  const hasGroupInSelection = useMemo(() => {
    for (const o of editableObjects) {
      if (selectedObjectIds.has(o.id) && o.groupId) return true;
    }
    return false;
  }, [editableObjects, selectedObjectIds]);

  const canGroup = selectedObjectIds.size >= 2;

  const drawMonitor = useCallback(() => {
    const baseCanvas = baseCanvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    const container = boxRef.current;
    if (!baseCanvas || !overlayCanvas || !container || !activeLabel) return;

    const availW = Math.max(180, container.clientWidth - 44);
    const availH = Math.max(140, container.clientHeight - 40);

    // Non-destructive Image Crop Editor Mode
    if (cropMode && singleSelectedImageObj?.imageSpec) {
      const spec = singleSelectedImageObj.imageSpec;
      const img = ensureDecodedImage(spec.origDataUrl);
      if (!img) return;
      const rot = (((spec.rotate || 0) % 360) + 360) % 360;
      const swap = rot === 90 || rot === 270;
      const upW = swap ? img.naturalHeight : img.naturalWidth;
      const upH = swap ? img.naturalWidth : img.naturalHeight;
      const scale = Math.min((availW - 24) / Math.max(1, upW), (availH - 24) / Math.max(1, upH));
      const drawW = Math.max(60, Math.round(upW * scale));
      const drawH = Math.max(60, Math.round(upH * scale));
      const pad = 12;
      const totalW = drawW + pad * 2;
      const totalH = drawH + pad * 2;

      baseCanvas.width = totalW;
      baseCanvas.height = totalH;
      baseCanvas.style.width = `${totalW}px`;
      baseCanvas.style.height = `${totalH}px`;
      overlayCanvas.width = totalW;
      overlayCanvas.height = totalH;
      overlayCanvas.style.width = `${totalW}px`;
      overlayCanvas.style.height = `${totalH}px`;
      labelDimsRef.current = { w: totalW, h: totalH, scale: 1 };
      setZoomReadout('Crop');

      const bctx = baseCanvas.getContext('2d')!;
      bctx.fillStyle = '#111827';
      bctx.fillRect(0, 0, totalW, totalH);
      bctx.save();
      bctx.translate(pad + drawW / 2, pad + drawH / 2);
      bctx.rotate((rot * Math.PI) / 180);
      bctx.scale(spec.flipX ? -1 : 1, spec.flipY ? -1 : 1);
      const bw = swap ? drawH : drawW;
      const bh = swap ? drawW : drawH;
      bctx.drawImage(img, -bw / 2, -bh / 2, bw, bh);
      bctx.restore();

      cropStageRef.current = { x: pad, y: pad, w: drawW, h: drawH };
      const cx = pad + spec.crop.x * drawW;
      const cy = pad + spec.crop.y * drawH;
      const cw = spec.crop.w * drawW;
      const ch = spec.crop.h * drawH;

      const octx = overlayCanvas.getContext('2d')!;
      octx.clearRect(0, 0, totalW, totalH);
      octx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      octx.fillRect(pad, pad, drawW, Math.max(0, cy - pad));
      octx.fillRect(pad, cy + ch, drawW, Math.max(0, pad + drawH - (cy + ch)));
      octx.fillRect(pad, cy, Math.max(0, cx - pad), ch);
      octx.fillRect(cx + cw, cy, Math.max(0, pad + drawW - (cx + cw)), ch);

      octx.strokeStyle = '#f59e0b';
      octx.lineWidth = 1.5;
      octx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1);
      octx.fillStyle = '#fbbf24';
      for (const [hx, hy] of [
        [cx, cy],
        [cx + cw, cy],
        [cx, cy + ch],
        [cx + cw, cy + ch],
      ]) {
        octx.fillRect(hx - 4, hy - 4, 8, 8);
      }
      return;
    }

    cropStageRef.current = null;

    // Standard 1-bit Free-Layer Label Render
    const rendered = renderFreeObjectsToCanvas(
      activeLabel,
      heightPx,
      templates,
      fallbackCtx,
      defThreshold
    );
    renderedBoxesRef.current = rendered.boxes;

    let scale = 3;
    if (edgeDragRef.current) {
      // Keep zoom locked during left/right edge resize so pointer tracks 1:1
      scale = edgeDragRef.current.startScale;
    } else if (dragRef.current && dragRef.current.mode !== 'crop') {
      // Keep zoom locked during move, corner/side scale, or rotate so Fit zoom NEVER jumps mid-drag
      scale = dragRef.current.startScale;
    } else if (monitorZoom === 'fit') {
      scale = Math.max(
        1.5,
        Math.min(7, Math.min((availW - 22) / Math.max(1, rendered.widthPx), availH / Math.max(1, rendered.heightPx)))
      );
    } else {
      scale = Math.max(1, Math.min(10, monitorZoom));
    }
    const dispW = Math.round(rendered.widthPx * scale);
    const dispH = Math.round(rendered.heightPx * scale);
    labelDimsRef.current = { w: rendered.widthPx, h: rendered.heightPx, scale };
    setStageDispH(dispH);
    setZoomReadout(`${Math.round(scale * 100)}%`);

    baseCanvas.width = rendered.widthPx;
    baseCanvas.height = rendered.heightPx;
    baseCanvas.style.width = `${dispW}px`;
    baseCanvas.style.height = `${dispH}px`;
    const bctx = baseCanvas.getContext('2d')!;
    bctx.clearRect(0, 0, rendered.widthPx, rendered.heightPx);
    bctx.drawImage(rendered.canvas, 0, 0);

    // High-DPI Crisp UI Overlay (Grid, Snap Guides, Selection/Group Bounding Box & Handles)
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const padOut = 20; // Extra room around canvas for rotate handle & corner handles
    const ovW = dispW + padOut * 2;
    const ovH = dispH + padOut * 2;
    overlayCanvas.width = Math.round(ovW * dpr);
    overlayCanvas.height = Math.round(ovH * dpr);
    overlayCanvas.style.width = `${ovW}px`;
    overlayCanvas.style.height = `${ovH}px`;

    const octx = overlayCanvas.getContext('2d')!;
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.clearRect(0, 0, ovW, ovH);
    octx.translate(padOut, padOut);

    // 1. Optional Non-Printing Snap-to-Grid Overlay
    if (gridSettings.gridEnabled) {
      const step = Math.max(1, gridSettings.gridSizePx || 5);
      octx.save();
      octx.beginPath();
      for (let gx = step; gx < rendered.widthPx; gx += step) {
        const sx = Math.round(gx * scale) + 0.5;
        octx.moveTo(sx, 0);
        octx.lineTo(sx, dispH);
      }
      for (let gy = step; gy < rendered.heightPx; gy += step) {
        const sy = Math.round(gy * scale) + 0.5;
        octx.moveTo(0, sy);
        octx.lineTo(dispW, sy);
      }
      octx.strokeStyle = 'rgba(59, 130, 246, 0.24)';
      octx.lineWidth = 1;
      octx.stroke();

      // Subtle centerline guides when grid is visible
      octx.beginPath();
      const midX = Math.round((rendered.widthPx / 2) * scale) + 0.5;
      const midY = Math.round((rendered.heightPx / 2) * scale) + 0.5;
      octx.setLineDash([4, 3]);
      octx.moveTo(midX, 0);
      octx.lineTo(midX, dispH);
      octx.moveTo(0, midY);
      octx.lineTo(dispW, midY);
      octx.strokeStyle = 'rgba(59, 130, 246, 0.42)';
      octx.stroke();
      octx.restore();
    }

    // 2. Active Magnetic Snap Guides while dragging
    if (activeGuides.length > 0) {
      octx.save();
      for (const g of activeGuides) {
        octx.beginPath();
        octx.strokeStyle =
          g.kind === 'object'
            ? '#ec4899'
            : g.kind === 'center'
              ? '#10b981'
              : g.kind === 'margin'
                ? '#f59e0b'
                : '#3b82f6';
        octx.lineWidth = 1;
        octx.setLineDash(g.kind === 'grid' ? [2, 2] : [4, 2]);
        if (g.orientation === 'v') {
          const sx = Math.round(g.posPx * scale) + 0.5;
          octx.moveTo(sx, -6);
          octx.lineTo(sx, dispH + 6);
        } else {
          const sy = Math.round(g.posPx * scale) + 0.5;
          octx.moveTo(-6, sy);
          octx.lineTo(dispW + 6, sy);
        }
        octx.stroke();
      }
      octx.restore();
    }

    // 3. Individual Member Selection Outlines + Combined Bounding Box & Transform Handles
    // Hide the transform box on the actively live-edited text object so there is NO visible box while typing
    const selBoxes = rendered.boxes.filter(
      (b) => selectedObjectIds.has(b.objectId) && b.objectId !== inlineEditObjId
    );
    if (selBoxes.length > 0) {
      // Draw subtle individual dashed box when multi-selecting/grouping
      if (selBoxes.length > 1) {
        octx.save();
        octx.strokeStyle = 'rgba(59, 130, 246, 0.55)';
        octx.lineWidth = 1;
        octx.setLineDash([3, 3]);
        for (const b of selBoxes) {
          octx.strokeRect(b.x * scale + 0.5, b.y * scale + 0.5, b.w * scale, b.h * scale);
        }
        octx.restore();
      }

      const combined = getCombinedBoundingBox(selBoxes);
      if (combined) {
        const bx = combined.x * scale;
        const by = combined.y * scale;
        const bw = combined.w * scale;
        const bh = combined.h * scale;
        const isGroupBox = selBoxes.length > 1 && selBoxes.every((b) => b.groupId && b.groupId === selBoxes[0].groupId);

        octx.save();
        octx.strokeStyle = isGroupBox ? '#10b981' : '#2563eb';
        octx.lineWidth = 1.5;
        octx.strokeRect(bx + 0.5, by + 0.5, bw, bh);

        // 8 resize/stretch handles
        const handles: Array<[number, number]> = [
          [bx, by],
          [bx + bw / 2, by],
          [bx + bw, by],
          [bx + bw, by + bh / 2],
          [bx + bw, by + bh],
          [bx + bw / 2, by + bh],
          [bx, by + bh],
          [bx, by + bh / 2],
        ];
        octx.fillStyle = '#ffffff';
        octx.strokeStyle = isGroupBox ? '#059669' : '#2563eb';
        octx.lineWidth = 1.5;
        for (const [hx, hy] of handles) {
          octx.fillRect(hx - 3.5, hy - 3.5, 7, 7);
          octx.strokeRect(hx - 3.5, hy - 3.5, 7, 7);
        }

        // Rotation handle above top-center (for single object)
        if (selBoxes.length === 1) {
          const rx = bx + bw / 2;
          const ry = by - 14;
          octx.beginPath();
          octx.moveTo(rx, by);
          octx.lineTo(rx, ry + 4);
          octx.stroke();
          octx.beginPath();
          octx.arc(rx, ry, 4, 0, Math.PI * 2);
          octx.fill();
          octx.stroke();
        }

        // Visual X/Y lock tag on selected bounding box if any axis is locked
        const selObjs = editableObjects.filter((o) => selectedObjectIds.has(o.id));
        const anyLockX = selObjs.some((o) => o.lockX);
        const anyLockY = selObjs.some((o) => o.lockY);
        if (anyLockX || anyLockY) {
          const tag = anyLockX && anyLockY ? 'LOCK XY' : anyLockX ? 'LOCK X' : 'LOCK Y';
          octx.font = 'bold 9px monospace';
          const tw = Math.ceil(octx.measureText(tag).width) + 8;
          const tx = Math.max(-16, bx);
          const ty = by - 16;
          octx.fillStyle = '#d97706';
          octx.fillRect(tx, ty, tw, 13);
          octx.fillStyle = '#ffffff';
          octx.textBaseline = 'middle';
          octx.fillText(tag, tx + 4, ty + 6.5);
        }
        octx.restore();
      }
    }

    // 4. Transparent Live 1-Bit Text Editing Caret & Selection Highlight (Zero Box)
    if (inlineEditObjId) {
      const editObj = editableObjects.find((o) => o.id === inlineEditObjId && o.kind === 'text');
      if (editObj) {
        const framePad = getFramePadPx(editableBorder, editableBorderThickness, editableBorderStyle);
        const innerW = Math.max(4, rendered.widthPx - framePad * 2);
        const innerH = Math.max(8, rendered.heightPx - framePad * 2);
        const layout = computeTextObjectLayout(editObj, innerH);
        const cx = framePad + (editObj.xPct / 100) * innerW;
        const cy = framePad + (editObj.yPct / 100) * innerH;
        const sx = Math.max(10, Math.min(400, editObj.scaleX || 100)) / 100;
        const sy = Math.max(10, Math.min(400, editObj.scaleY || 100)) / 100;
        const rad = ((editObj.angle || 0) * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);

        const toDisp = (lx: number, ly: number): [number, number] => {
          const ox = (lx - layout.bitmapW / 2) * sx;
          const oy = (ly - layout.bitmapH / 2) * sy;
          const rx = ox * cos - oy * sin;
          const ry = ox * sin + oy * cos;
          return [(cx + rx) * scale, (cy + ry) * scale];
        };

        // Selection range highlight directly over real 1-bit text
        const selRects = getSelectionRectsForRange(layout, inlineSel.start, inlineSel.end);
        if (selRects.length > 0) {
          octx.save();
          octx.translate(cx * scale, cy * scale);
          octx.rotate(rad);
          octx.scale(sx * scale, sy * scale);
          octx.translate(-layout.bitmapW / 2, -layout.bitmapH / 2);
          octx.fillStyle = 'rgba(37, 99, 235, 0.28)';
          for (const r of selRects) {
            octx.fillRect(r.x, r.y, r.w, r.h);
          }
          octx.restore();
        }

        // Crisp blinking vertical cursor directly at the exact glyph boundary
        if (caretVisible) {
          const caret = getCaretMetricsAt(layout, inlineSel.end);
          const [x0, y0] = toDisp(caret.x, caret.y0);
          const [x1, y1] = toDisp(caret.x, caret.y1);
          octx.save();
          octx.lineCap = 'butt';
          // Subtle white halo for visibility over dark/inverted/XOR fills
          octx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
          octx.lineWidth = 4;
          octx.beginPath();
          octx.moveTo(x0, y0);
          octx.lineTo(x1, y1);
          octx.stroke();

          octx.strokeStyle = '#2563eb';
          octx.lineWidth = 2;
          octx.beginPath();
          octx.moveTo(x0, y0);
          octx.lineTo(x1, y1);
          octx.stroke();
          octx.restore();
        }
      }
    }
  }, [
    activeLabel,
    cropMode,
    singleSelectedImageObj,
    heightPx,
    templates,
    fallbackCtx,
    defThreshold,
    monitorZoom,
    gridSettings,
    activeGuides,
    selectedObjectIds,
    editableObjects,
    editableBorder,
    editableBorderThickness,
    editableBorderStyle,
    inlineEditObjId,
    inlineSel,
    caretVisible,
  ]);

  useEffect(() => {
    void renderTick;
    void dragEndNonce;
    drawMonitor();
  }, [drawMonitor, renderTick, dragEndNonce]);

  useEffect(() => {
    const onResize = () => drawMonitor();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [drawMonitor]);

  const toLabelCoords = (clientX: number, clientY: number) => {
    const ov = overlayCanvasRef.current;
    if (!ov) return { px: 0, py: 0, dispX: 0, dispY: 0 };
    const rect = ov.getBoundingClientRect();
    const padOut = cropMode ? 0 : 20;
    const dispX = clientX - rect.left - padOut;
    const dispY = clientY - rect.top - padOut;
    const s = labelDimsRef.current.scale || 1;
    return { px: dispX / s, py: dispY / s, dispX, dispY };
  };

  const expandGroupSelection = (obj: FreeObject): Set<string> => {
    if (obj.groupId) {
      return new Set(editableObjects.filter((o) => o.groupId === obj.groupId).map((o) => o.id));
    }
    return new Set([obj.id]);
  };

  const handleOverlayPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    onFocusArea?.();
    if (!activeLabel) return;
    const { px, py, dispX, dispY } = toLabelCoords(e.clientX, e.clientY);

    // 0. If live-editing text on canvas, click inside repositions caret; click outside commits and continues
    if (inlineEditObjId && !cropMode) {
      const editObj = editableObjects.find((o) => o.id === inlineEditObjId && o.kind === 'text');
      if (editObj) {
        const { layout, localX, localY } = toTextObjectLocalCoords(editObj, px, py);
        if (
          localX >= -8 &&
          localX <= layout.bitmapW + 8 &&
          localY >= -8 &&
          localY <= layout.bitmapH + 8
        ) {
          e.preventDefault();
          const hitIdx = hitTestTextLayout(layout, localX, localY);
          suppressInlineBlurRef.current = true;
          const ta = inlineTextareaRef.current;
          if (ta) {
            ta.focus({ preventScroll: true });
            ta.setSelectionRange(hitIdx, hitIdx);
          }
          setInlineSel({ start: hitIdx, end: hitIdx });
          setCaretVisible(true);
          window.setTimeout(() => {
            suppressInlineBlurRef.current = false;
          }, 0);
          return;
        }
      }
      commitInlineTextEditor();
    }

    const { w: labelW, h: labelH, scale: curScale } = labelDimsRef.current;
    const framePad = getFramePadPx(editableBorder, editableBorderThickness, editableBorderStyle);
    const innerW = Math.max(4, labelW - framePad * 2);
    const innerH = Math.max(8, labelH - framePad * 2);
    const baseDragMeta = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      startScale: curScale || 1,
      startLabelW: labelW,
      startLabelH: labelH,
      startInnerW: innerW,
      startInnerH: innerH,
    };

    // 1. Crop Mode pointer handling
    if (cropMode && cropStageRef.current && singleSelectedImageObj?.imageSpec) {
      const st = cropStageRef.current;
      const spec = singleSelectedImageObj.imageSpec;
      const cx = st.x + spec.crop.x * st.w;
      const cy = st.y + spec.crop.y * st.h;
      const cw = spec.crop.w * st.w;
      const ch = spec.crop.h * st.h;
      const tol = 10;
      const near = (ax: number, ay: number) => Math.abs(dispX - ax) <= tol && Math.abs(dispY - ay) <= tol;
      let cropAction: DragSession['cropAction'];
      if (near(cx, cy)) cropAction = 'nw';
      else if (near(cx + cw, cy)) cropAction = 'ne';
      else if (near(cx, cy + ch)) cropAction = 'sw';
      else if (near(cx + cw, cy + ch)) cropAction = 'se';
      else if (dispX >= cx && dispX <= cx + cw && dispY >= cy && dispY <= cy + ch) cropAction = 'move';
      else return;

      dragRef.current = {
        ...baseDragMeta,
        mode: 'crop',
        cropAction,
        cropObjId: singleSelectedImageObj.id,
        startPxX: dispX,
        startPxY: dispY,
        startObjects: editableObjects.map((o) => ({ ...o })),
        startCombinedBox: { x: 0, y: 0, w: 1, h: 1, cx: 0, cy: 0 },
        startCrop: { ...spec.crop },
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    const scale = curScale || 1;
    const selBoxes = renderedBoxesRef.current.filter((b) => selectedObjectIds.has(b.objectId));
    const combined = getCombinedBoundingBox(selBoxes);

    // 2. Check transform handles on current selection
    if (combined) {
      const bx = combined.x * scale;
      const by = combined.y * scale;
      const bw = combined.w * scale;
      const bh = combined.h * scale;
      const tol = 7;

      // Rotate handle (single object)
      if (selBoxes.length === 1) {
        const rx = bx + bw / 2;
        const ry = by - 14;
        if (Math.hypot(dispX - rx, dispY - ry) <= 8) {
          dragRef.current = {
            ...baseDragMeta,
            mode: 'rotate',
            startPxX: px,
            startPxY: py,
            startObjects: editableObjects.map((o) => ({ ...o })),
            startCombinedBox: combined,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
      }

      const handleList: Array<{ dir: HandleDir; x: number; y: number }> = [
        { dir: 'nw', x: bx, y: by },
        { dir: 'n', x: bx + bw / 2, y: by },
        { dir: 'ne', x: bx + bw, y: by },
        { dir: 'e', x: bx + bw, y: by + bh / 2 },
        { dir: 'se', x: bx + bw, y: by + bh },
        { dir: 's', x: bx + bw / 2, y: by + bh },
        { dir: 'sw', x: bx, y: by + bh },
        { dir: 'w', x: bx, y: by + bh / 2 },
      ];
      const hitHandle = handleList.find((h) => Math.abs(dispX - h.x) <= tol && Math.abs(dispY - h.y) <= tol);
      if (hitHandle) {
        dragRef.current = {
          ...baseDragMeta,
          mode: 'scale',
          handle: hitHandle.dir,
          startPxX: px,
          startPxY: py,
          startObjects: editableObjects.map((o) => ({ ...o })),
          startCombinedBox: combined,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }

    // 3. Hit-test top-most object at pointer (Z-order reverse)
    const hitBox = [...renderedBoxesRef.current]
      .reverse()
      .find((b) => px >= b.x - 2 && px <= b.x + b.w + 2 && py >= b.y - 2 && py <= b.y + b.h + 2);

    if (!hitBox) {
      // Allow dragging combined bounding box even on empty gap between grouped items
      if (
        combined &&
        !e.ctrlKey &&
        !e.metaKey &&
        px >= combined.x &&
        px <= combined.x + combined.w &&
        py >= combined.y &&
        py <= combined.y + combined.h
      ) {
        dragRef.current = {
          ...baseDragMeta,
          mode: 'move',
          startPxX: px,
          startPxY: py,
          startObjects: editableObjects.map((o) => ({ ...o })),
          startCombinedBox: combined,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
      if (!e.ctrlKey && !e.metaKey) onSelectObjectIds(new Set());
      return;
    }

    const hitObj = editableObjects.find((o) => o.id === hitBox.objectId);
    if (!hitObj) return;

    let nextSel = new Set(selectedObjectIds);
    if (e.ctrlKey || e.metaKey) {
      // Ctrl+Click multi-selects or deselects (expanding group if grouped)
      const groupMembers = expandGroupSelection(hitObj);
      const allSelected = Array.from(groupMembers).every((id) => nextSel.has(id));
      if (allSelected) {
        groupMembers.forEach((id) => nextSel.delete(id));
      } else {
        groupMembers.forEach((id) => nextSel.add(id));
      }
      onSelectObjectIds(nextSel);
      return;
    }

    // Regular click: if clicking an already-selected object in a multi-selection, keep selection to drag together
    if (!nextSel.has(hitObj.id)) {
      nextSel = expandGroupSelection(hitObj);
      onSelectObjectIds(nextSel);
    }

    const nextBoxes = renderedBoxesRef.current.filter((b) => nextSel.has(b.objectId));
    const nextCombined = getCombinedBoundingBox(nextBoxes) || {
      x: hitBox.x,
      y: hitBox.y,
      w: hitBox.w,
      h: hitBox.h,
      cx: hitBox.cx,
      cy: hitBox.cy,
    };

    dragRef.current = {
      ...baseDragMeta,
      mode: 'move',
      startPxX: px,
      startPxY: py,
      startObjects: editableObjects.map((o) => ({ ...o })),
      startCombinedBox: nextCombined,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleOverlayPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || !activeLabel) return;

    // Crop drag
    if (drag.mode === 'crop' && drag.cropAction && drag.startCrop && cropStageRef.current && drag.cropObjId) {
      const { dispX, dispY } = toLabelCoords(e.clientX, e.clientY);
      const st = cropStageRef.current;
      const dx = (dispX - drag.startPxX) / Math.max(1, st.w);
      const dy = (dispY - drag.startPxY) / Math.max(1, st.h);
      const minFrac = 0.08;
      let { x, y, w, h } = drag.startCrop;
      if (drag.cropAction === 'move') {
        x = Math.max(0, Math.min(1 - w, x + dx));
        y = Math.max(0, Math.min(1 - h, y + dy));
      } else {
        if (drag.cropAction.includes('w')) {
          const nx = Math.max(0, Math.min(x + w - minFrac, x + dx));
          w += x - nx;
          x = nx;
        }
        if (drag.cropAction.includes('e')) w = Math.max(minFrac, Math.min(1 - x, w + dx));
        if (drag.cropAction.includes('n')) {
          const ny = Math.max(0, Math.min(y + h - minFrac, y + dy));
          h += y - ny;
          y = ny;
        }
        if (drag.cropAction.includes('s')) h = Math.max(minFrac, Math.min(1 - y, h + dy));
      }
      const targetId = drag.cropObjId;
      onUpdateLabelObjects(
        (objs) =>
          objs.map((o) =>
            o.id === targetId && o.imageSpec
              ? { ...o, imageSpec: { ...o.imageSpec, crop: { x, y, w, h } } }
              : o
          ),
        false
      );
      return;
    }

    // Use frozen screen-client deltas & frozen startScale so stage reflow / Fit zoom NEVER creates a feedback loop
    const safeScale = Math.max(0.5, drag.startScale);
    const deltaLabelX = (e.clientX - drag.startClientX) / safeScale;
    const deltaLabelY = (e.clientY - drag.startClientY) / safeScale;
    const framePad = getFramePadPx(editableBorder, editableBorderThickness, editableBorderStyle);
    const labelW = drag.startLabelW;
    const labelH = drag.startLabelH;
    const innerW = drag.startInnerW;
    const innerH = drag.startInnerH;

    if (drag.mode === 'move') {
      const selectedStartObjs = drag.startObjects.filter((o) => selectedObjectIds.has(o.id));
      const allLockedX = selectedStartObjs.length > 0 && selectedStartObjs.every((o) => o.lockX);
      const allLockedY = selectedStartObjs.length > 0 && selectedStartObjs.every((o) => o.lockY);

      const rawDx = allLockedX ? 0 : deltaLabelX;
      const rawDy = allLockedY ? 0 : deltaLabelY;
      const siblingBoxes = renderedBoxesRef.current.filter((b) => !selectedObjectIds.has(b.objectId));
      const snapped = computeSnappedDelta(
        rawDx,
        rawDy,
        drag.startCombinedBox,
        siblingBoxes,
        labelW,
        labelH,
        gridSettings.gridSizePx,
        gridSettings.snapEnabled,
        editableBorder,
        editableBorderThickness,
        editableBorderStyle
      );
      const dx = allLockedX ? 0 : snapped.dx;
      const dy = allLockedY ? 0 : snapped.dy;
      const filteredGuides = snapped.guides.filter(
        (g) => !(allLockedX && g.orientation === 'v') && !(allLockedY && g.orientation === 'h')
      );
      setActiveGuides(filteredGuides);

      const dXPct = (dx / innerW) * 100;
      const dYPct = (dy / innerH) * 100;
      const startMap = new Map(drag.startObjects.map((o) => [o.id, o]));

      onUpdateLabelObjects(
        (objs) =>
          objs.map((o) => {
            if (!selectedObjectIds.has(o.id)) return o;
            const orig = startMap.get(o.id) || o;
            return {
              ...o,
              xPct: orig.lockX
                ? orig.xPct
                : Number(Math.max(-25, Math.min(125, orig.xPct + dXPct)).toFixed(2)),
              yPct: orig.lockY
                ? orig.yPct
                : Number(Math.max(-25, Math.min(125, orig.yPct + dYPct)).toFixed(2)),
            };
          }),
        false
      );
      return;
    }

    if (drag.mode === 'scale' && drag.handle) {
      const box = drag.startCombinedBox;
      let rawDx = deltaLabelX;
      let rawDy = deltaLabelY;

      // Snap dragged edge to grid when Snap is active
      if (gridSettings.snapEnabled && gridSettings.gridSizePx > 0) {
        const step = gridSettings.gridSizePx;
        if (drag.handle.includes('e')) {
          const targetRight = Math.round((box.x + box.w + rawDx) / step) * step;
          rawDx = targetRight - (box.x + box.w);
        } else if (drag.handle.includes('w')) {
          const targetLeft = Math.round((box.x + rawDx) / step) * step;
          rawDx = targetLeft - box.x;
        }
        if (drag.handle.includes('s')) {
          const targetBottom = Math.round((box.y + box.h + rawDy) / step) * step;
          rawDy = targetBottom - (box.y + box.h);
        } else if (drag.handle.includes('n')) {
          const targetTop = Math.round((box.y + rawDy) / step) * step;
          rawDy = targetTop - box.y;
        }
      }

      const anchorX = drag.handle.includes('w')
        ? box.x + box.w
        : drag.handle.includes('e')
          ? box.x
          : box.cx;
      const anchorY = drag.handle.includes('n')
        ? box.y + box.h
        : drag.handle.includes('s')
          ? box.y
          : box.cy;

      let kx = 1;
      let ky = 1;
      const isCorner = drag.handle.length === 2;

      if (isCorner && !e.shiftKey) {
        // Smooth diagonal projection from fixed opposite corner -> dragged corner:
        // preserves aspect ratio cleanly with zero axis-flip jumps or runaway zoom feedback
        const signX = drag.handle.includes('e') ? 1 : -1;
        const signY = drag.handle.includes('s') ? 1 : -1;
        const vx = signX * Math.max(4, box.w);
        const vy = signY * Math.max(4, box.h);
        const denom = Math.max(1, vx * vx + vy * vy);
        const uniform = Math.max(0.15, Math.min(4, ((vx + rawDx) * vx + (vy + rawDy) * vy) / denom));
        kx = uniform;
        ky = uniform;
      } else {
        if (drag.handle.includes('e')) kx = Math.max(0.15, Math.min(4, (box.w + rawDx) / Math.max(4, box.w)));
        if (drag.handle.includes('w')) kx = Math.max(0.15, Math.min(4, (box.w - rawDx) / Math.max(4, box.w)));
        if (drag.handle.includes('s')) ky = Math.max(0.15, Math.min(4, (box.h + rawDy) / Math.max(4, box.h)));
        if (drag.handle.includes('n')) ky = Math.max(0.15, Math.min(4, (box.h - rawDy) / Math.max(4, box.h)));
      }

      const anchorXPct = ((anchorX - framePad) / innerW) * 100;
      const anchorYPct = ((anchorY - framePad) / innerH) * 100;

      const scaled = applyProportionalGroupScale(
        drag.startObjects,
        selectedObjectIds,
        anchorXPct,
        anchorYPct,
        kx,
        ky
      );
      onUpdateLabelObjects(() => scaled, false);
      return;
    }

    if (drag.mode === 'rotate') {
      const cx = drag.startCombinedBox.cx;
      const cy = drag.startCombinedBox.cy;
      const curPx = drag.startPxX + deltaLabelX;
      const curPy = drag.startPxY + deltaLabelY;
      let deg = Math.round((Math.atan2(curPy - cy, curPx - cx) * 180) / Math.PI + 90);
      while (deg > 180) deg -= 360;
      while (deg < -180) deg += 360;
      if (gridSettings.snapEnabled) {
        deg = Math.round(deg / 15) * 15;
      }
      onUpdateLabelObjects(
        (objs) =>
          objs.map((o) => (selectedObjectIds.has(o.id) ? { ...o, angle: deg } : o)),
        false
      );
    }
  };

  const finishOverlayDrag = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setActiveGuides([]);
    // Commit final state into Undo stack and let Fit zoom settle smoothly
    onUpdateLabelObjects((objs) => objs, true);
    setDragEndNonce((n) => n + 1);
  };

  const handleOverlayDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!activeLabel || cropMode) return;
    const { px, py } = toLabelCoords(e.clientX, e.clientY);
    const hitTextBox = [...renderedBoxesRef.current]
      .reverse()
      .find(
        (b) =>
          b.kind === 'text' &&
          px >= b.x - 4 &&
          px <= b.x + b.w + 4 &&
          py >= b.y - 4 &&
          py <= b.y + b.h + 4
      );
    if (hitTextBox) {
      e.preventDefault();
      openInlineTextEditor(hitTextBox.objectId, { px, py });
      return;
    }
    if (singleSelectedTextObj) {
      e.preventDefault();
      openInlineTextEditor(singleSelectedTextObj.id, { px, py });
    }
  };

  // Left & Right edge draggable label width hand-adjustment handlers (objects remain stationary!)
  const handleEdgeResizePointerDown = (
    side: 'left' | 'right',
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (!activeLabel || cropMode) return;
    e.preventDefault();
    e.stopPropagation();
    onFocusArea?.();
    if (inlineEditObjId) commitInlineTextEditor();
    const framePad = getFramePadPx(editableBorder, editableBorderThickness, editableBorderStyle);
    const startW = labelDimsRef.current.w;
    const startObjs = editableObjects.map((o) => ({ ...o }));
    edgeDragRef.current = {
      side,
      startClientX: e.clientX,
      startWidthPx: startW,
      startScale: labelDimsRef.current.scale || 3,
      framePad,
      startObjects: startObjs,
      lastWidthPx: startW,
      lastObjects: startObjs,
    };
    setResizingSide(side);
    setResizingWidthPx(startW);
    setEdgeVisualShiftPx(0);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleEdgeResizePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const sess = edgeDragRef.current;
    if (!sess) return;
    const deltaPx = (e.clientX - sess.startClientX) / Math.max(0.5, sess.startScale);
    const signedDelta = sess.side === 'right' ? deltaPx : -deltaPx;
    let nextW = Math.max(32, Math.min(2000, Math.round(sess.startWidthPx + signedDelta)));
    if (gridSettings.snapEnabled && gridSettings.gridSizePx > 0) {
      nextW = Math.max(32, Math.min(2000, Math.round(nextW / gridSettings.gridSizePx) * gridSettings.gridSizePx));
    }
    const oldInnerW = Math.max(4, sess.startWidthPx - sess.framePad * 2);
    const newInnerW = Math.max(4, nextW - sess.framePad * 2);
    const addedLeftPx = sess.side === 'left' ? nextW - sess.startWidthPx : 0;

    // Keep every object pixel-locked on the label while the dragged left or right edge moves
    const updatedObjects = sess.startObjects.map((orig) => {
      const origLeftOffsetPx = ((orig.xPct ?? 50) / 100) * oldInnerW;
      const nextLeftOffsetPx = origLeftOffsetPx + addedLeftPx;
      const nextXPct = (nextLeftOffsetPx / newInnerW) * 100;
      return {
        ...orig,
        xPct: Number(Math.max(-100, Math.min(200, nextXPct)).toFixed(2)),
      };
    });

    // Compensate flex-centering during drag so objects remain visually pixel-still on screen
    const dwDisp = (nextW - sess.startWidthPx) * sess.startScale;
    setEdgeVisualShiftPx(sess.side === 'right' ? dwDisp / 2 : -dwDisp / 2);

    sess.lastWidthPx = nextW;
    sess.lastObjects = updatedObjects;
    setResizingWidthPx(nextW);
    onResizeLabelWidthHand(nextW, updatedObjects, false);
  };

  const finishEdgeResize = () => {
    const sess = edgeDragRef.current;
    if (!sess) return;
    edgeDragRef.current = null;
    setResizingSide(null);
    setResizingWidthPx(null);
    setEdgeVisualShiftPx(0);
    onResizeLabelWidthHand(sess.lastWidthPx, sess.lastObjects, true);
    setDragEndNonce((n) => n + 1);
  };

  const dimsText = activeLabel
    ? `${labelDimsRef.current.w} × ${heightPx} px (${pxToMm(labelDimsRef.current.w)} mm)`
    : '';

  return (
    <div className="bg-white dark:bg-[#141820] border border-slate-200 dark:border-[#262d3b] rounded-lg p-3 flex flex-col gap-2.5">
      {/* Monitor Header Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
            {activeLabel
              ? `${t('monitorTitle')} · ${t('monitorSelected', { n: activeLabelIndex + 1 })}`
              : t('monitorTitle')}
          </h2>

          {linkedSiblingCount > 1 && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400">
              <Link2 className="w-3 h-3" />
              <span>{t('linkedGroupLabel', { n: linkedSiblingCount })}</span>
            </span>
          )}

          {/* Monitor Zoom */}
          <div className="inline-flex items-center p-0.5 rounded-md bg-slate-100 dark:bg-[#191e28] border border-slate-200 dark:border-[#262d3b]">
            <button
              type="button"
              onClick={() => setMonitorZoom((z) => Math.max(1, +((z === 'fit' ? labelDimsRef.current.scale : z) - 0.5).toFixed(2)))}
              className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-[#262e3d]"
              title="Zoom out"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="font-mono-num text-[11px] px-1.5 text-slate-600 dark:text-slate-300 min-w-[40px] text-center">
              {zoomReadout}
            </span>
            <button
              type="button"
              onClick={() => setMonitorZoom((z) => Math.min(10, +((z === 'fit' ? labelDimsRef.current.scale : z) + 0.5).toFixed(2)))}
              className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-[#262e3d]"
              title="Zoom in"
            >
              <Plus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => setMonitorZoom('fit')}
              className={`px-1.5 py-0.5 text-[11px] rounded font-medium ${
                monitorZoom === 'fit' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Fit
            </button>
          </div>

          {/* Snap-to-Grid Controls */}
          <div className="inline-flex items-center gap-1 p-0.5 rounded-md bg-slate-100 dark:bg-[#191e28] border border-slate-200 dark:border-[#262d3b]">
            <button
              type="button"
              id="btnToggleGrid"
              onClick={() => onChangeGridSettings({ gridEnabled: !gridSettings.gridEnabled })}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                gridSettings.gridEnabled
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#262e3d]'
              }`}
            >
              <Grid3X3 className="w-3 h-3" />
              <span>{t('gridLabel')}</span>
            </button>
            <button
              type="button"
              id="btnToggleSnap"
              onClick={() => onChangeGridSettings({ snapEnabled: !gridSettings.snapEnabled })}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                gridSettings.snapEnabled
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#262e3d]'
              }`}
            >
              <Magnet className="w-3 h-3" />
              <span>{t('snapLabel')}</span>
            </button>
            <select
              id="gridSizeSelect"
              value={gridSettings.gridSizePx}
              onChange={(e) => onChangeGridSettings({ gridSizePx: parseInt(e.target.value, 10) || 5 })}
              aria-label="Grid size"
              className="studio-input px-1.5 py-0.5 text-[11px] font-mono-num"
            >
              {GRID_STEP_OPTIONS.map((px) => (
                <option key={px} value={px}>
                  {px} px
                </option>
              ))}
            </select>
          </div>

          {singleSelectedImageObj && (
            <button
              type="button"
              onClick={() => setCropMode((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                cropMode
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-100 dark:bg-[#212734] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2c3445]'
              }`}
            >
              <Crop className="w-3.5 h-3.5" />
              <span>{cropMode ? t('btnCropDone') : t('btnCropMode')}</span>
            </button>
          )}
        </div>

        {/* Batch Record Preview Navigator */}
        {batchCount > 0 && (
          <div className="flex items-center gap-2 flex-wrap px-2 py-1 rounded-md bg-slate-100 dark:bg-[#191e28] border border-slate-200 dark:border-[#262d3b]">
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
              {t('dataPreviewBarLabel')}
            </span>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={onPrevRecord}
                title={t('prevDataRow')}
                className="p-0.5 rounded bg-white dark:bg-[#212734] border border-slate-200 dark:border-[#374154] hover:bg-slate-200 dark:hover:bg-[#2c3445]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono-num text-[11px] font-semibold px-1 text-slate-800 dark:text-slate-100 whitespace-nowrap">
                {Math.min(previewRecordIdx + 1, batchCount)} / {batchCount}
              </span>
              <button
                type="button"
                onClick={onNextRecord}
                title={t('nextDataRow')}
                className="p-0.5 rounded bg-white dark:bg-[#212734] border border-slate-200 dark:border-[#374154] hover:bg-slate-200 dark:hover:bg-[#2c3445]"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {previewRowSummary && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400 max-w-[150px] truncate">
                {previewRowSummary}
              </span>
            )}
            {activeLabel && !hasMappedPlaceholders && (
              <button
                type="button"
                id="btnAutoMapColumns"
                onClick={onAutoMapColumns}
                className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap"
              >
                {t('btnAutoMapColumns')}
              </button>
            )}
            {activeLabel && hasMappedPlaceholders && dataPreviewActive && (
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium whitespace-nowrap">
                {t('dataPreviewLiveTag')}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Main Interactive Stage */}
      <div
        ref={boxRef}
        onDragOver={(e) => {
          if (e.dataTransfer?.types?.includes('Files')) {
            e.preventDefault();
            setDropActive(true);
          }
        }}
        onDragLeave={() => setDropActive(false)}
        onDrop={(e) => {
          if (!e.dataTransfer?.files?.length) return;
          e.preventDefault();
          e.stopPropagation();
          setDropActive(false);
          onDropImageOntoLabel(e.dataTransfer.files[0]);
        }}
        className={`relative min-h-[210px] rounded-md border flex items-center justify-center p-4 transition-colors overscroll-contain ${
          monitorZoom === 'fit' ? 'overflow-hidden' : 'overflow-auto'
        } ${
          cropMode
            ? 'bg-slate-900 border-amber-500'
            : dropActive
              ? 'bg-blue-100/60 dark:bg-blue-950/30 border-blue-500 border-dashed'
              : 'bg-[#d9dfe7] border-slate-300 dark:border-[#374154]'
        }`}
      >
        {!activeLabel ? (
          <div className="flex flex-col items-center gap-3 text-center max-w-md py-4">
            <p className="text-xs font-medium text-slate-700">{t('monitorEmptyCta')}</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => onCreateStarterLabel('qr_text')}
                className="px-3 py-1.5 rounded-md text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap"
              >
                {t('presetQrText')}
              </button>
              <button
                type="button"
                onClick={() => onCreateStarterLabel('text_only')}
                className="px-3 py-1.5 rounded-md text-xs font-medium bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 whitespace-nowrap"
              >
                {t('presetTextOnly')}
              </button>
              <button
                type="button"
                onClick={() => onCreateStarterLabel('xor_badge')}
                className="px-3 py-1.5 rounded-md text-xs font-medium bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 whitespace-nowrap"
              >
                {t('presetXorBadge')}
              </button>
              <button
                type="button"
                onClick={() => onCreateStarterLabel('blank')}
                className="px-3 py-1.5 rounded-md text-xs font-medium bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 whitespace-nowrap"
              >
                {t('presetBlank')}
              </button>
            </div>
          </div>
        ) : (
          <div
            className="relative inline-flex items-center justify-center"
            style={edgeVisualShiftPx ? { transform: `translateX(${edgeVisualShiftPx}px)` } : undefined}
          >
            {/* Draggable Left-Edge Label Margin/Width Resize Handle */}
            {!cropMode && (
              <div
                role="slider"
                aria-label={t('dragLeftEdgeResizeTip')}
                aria-valuenow={resizingWidthPx ?? labelDimsRef.current.w}
                aria-valuemin={32}
                aria-valuemax={2000}
                tabIndex={0}
                title={t('dragLeftEdgeResizeTip')}
                onPointerDown={(e) => handleEdgeResizePointerDown('left', e)}
                onPointerMove={handleEdgeResizePointerMove}
                onPointerUp={finishEdgeResize}
                onPointerCancel={finishEdgeResize}
                style={{ height: Math.max(36, stageDispH) }}
                className={`relative -mr-3.5 w-3.5 rounded-l-md border border-r-0 flex items-center justify-center cursor-ew-resize touch-none select-none transition-colors z-10 ${
                  resizingSide === 'left'
                    ? 'bg-blue-600 border-blue-700 text-white'
                    : 'bg-slate-200/95 hover:bg-blue-500 border-slate-400 hover:border-blue-600 text-slate-600 hover:text-white'
                }`}
              >
                <span className="flex flex-col gap-0.5 pointer-events-none">
                  <span className="w-0.5 h-3 rounded-full bg-current opacity-85" />
                </span>
                {resizingSide === 'left' && resizingWidthPx !== null && (
                  <span className="absolute -top-7 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-slate-900 text-white font-mono-num text-[10px] whitespace-nowrap shadow pointer-events-none">
                    {resizingWidthPx} px · {pxToMm(resizingWidthPx)} mm
                  </span>
                )}
              </div>
            )}

            <div className="relative inline-flex items-center justify-center" style={{ padding: cropMode ? 0 : 20 }}>
              <canvas
                ref={baseCanvasRef}
                className="pixelated bg-white shadow-md block"
              />
              <canvas
                ref={overlayCanvasRef}
                onPointerDown={handleOverlayPointerDown}
                onPointerMove={handleOverlayPointerMove}
                onPointerUp={finishOverlayDrag}
                onPointerCancel={finishOverlayDrag}
                onDoubleClick={handleOverlayDoubleClick}
                className={`absolute inset-0 touch-none ${inlineEditObjId ? 'cursor-text' : 'cursor-move'}`}
              />
              {/* Completely transparent hidden native input bridge for live 1-bit on-canvas typing */}
              {inlineEditObj && !cropMode && (
                <textarea
                  ref={inlineTextareaRef}
                  id="inlineLabelTextInput"
                  aria-label="Edit label text"
                  value={inlineEditObj.text ?? ''}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    const targetId = inlineEditObj.id;
                    const start = e.target.selectionStart ?? nextVal.length;
                    const end = e.target.selectionEnd ?? start;
                    onUpdateLabelObjects(
                      (objs) => objs.map((o) => (o.id === targetId ? { ...o, text: nextVal } : o)),
                      false
                    );
                    setInlineSel({ start, end });
                    setCaretVisible(true);
                  }}
                  onSelect={syncInlineSelectionFromEl}
                  onKeyUp={syncInlineSelectionFromEl}
                  onBlur={() => {
                    if (suppressInlineBlurRef.current) return;
                    commitInlineTextEditor();
                  }}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Escape' || ((e.ctrlKey || e.metaKey) && e.key === 'Enter')) {
                      e.preventDefault();
                      commitInlineTextEditor();
                      return;
                    }
                    window.requestAnimationFrame(syncInlineSelectionFromEl);
                  }}
                  className="absolute top-0 left-0 w-px h-px opacity-0 pointer-events-none resize-none overflow-hidden"
                />
              )}
            </div>

            {/* Draggable Right-Edge Label Width Resize Handle */}
            {!cropMode && (
              <div
                role="slider"
                aria-label={t('dragEdgeResizeTip')}
                aria-valuenow={resizingWidthPx ?? labelDimsRef.current.w}
                aria-valuemin={32}
                aria-valuemax={2000}
                tabIndex={0}
                title={t('dragEdgeResizeTip')}
                onPointerDown={(e) => handleEdgeResizePointerDown('right', e)}
                onPointerMove={handleEdgeResizePointerMove}
                onPointerUp={finishEdgeResize}
                onPointerCancel={finishEdgeResize}
                style={{ height: Math.max(36, stageDispH) }}
                className={`relative -ml-3.5 w-3.5 rounded-r-md border border-l-0 flex items-center justify-center cursor-ew-resize touch-none select-none transition-colors z-10 ${
                  resizingSide === 'right'
                    ? 'bg-blue-600 border-blue-700 text-white'
                    : 'bg-slate-200/95 hover:bg-blue-500 border-slate-400 hover:border-blue-600 text-slate-600 hover:text-white'
                }`}
              >
                <span className="flex flex-col gap-0.5 pointer-events-none">
                  <span className="w-0.5 h-3 rounded-full bg-current opacity-85" />
                </span>
                {resizingSide === 'right' && resizingWidthPx !== null && (
                  <span className="absolute -top-7 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-slate-900 text-white font-mono-num text-[10px] whitespace-nowrap shadow pointer-events-none">
                    {resizingWidthPx} px · {pxToMm(resizingWidthPx)} mm
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {activeLabel && (
          <span className="absolute right-2.5 bottom-2 px-2 py-0.5 rounded bg-slate-900/80 text-slate-100 font-mono-num text-[11px] pointer-events-none">
            {dimsText}
          </span>
        )}
      </div>

      {/* Quick Layer & Label Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          {activeLabel ? (
            <>
              <button
                type="button"
                onClick={() => onAddObject('text')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap"
              >
                <Type className="w-3.5 h-3.5" />
                <span>{t('addLayerText')}</span>
              </button>
              <button
                type="button"
                onClick={() => onAddObject('qr')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2c3445] text-slate-800 dark:text-slate-100 whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{t('addLayerQr')}</span>
              </button>
              <button
                type="button"
                onClick={() => onAddObject('image')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2c3445] text-slate-800 dark:text-slate-100 whitespace-nowrap"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{t('addLayerImg')}</span>
              </button>

              {/* Quick Shapes & Symbols Popover */}
              <div className="relative" ref={shapesMenuRef}>
                <button
                  type="button"
                  id="btnQuickShapes"
                  onClick={() => setShapesMenuOpen((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-colors ${
                    shapesMenuOpen
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2c3445] text-slate-800 dark:text-slate-100'
                  }`}
                >
                  <Shapes className="w-3.5 h-3.5" />
                  <span>{t('addLayerShape')}</span>
                </button>

                {shapesMenuOpen && (
                  <div className="absolute left-0 top-full mt-1.5 z-40 w-[308px] rounded-lg bg-white dark:bg-[#141820] border border-slate-200 dark:border-[#323b4e] shadow-xl p-2.5 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {t('quickShapesTitle')}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShapesMenuOpen(false);
                          onOpenShapesCatalog();
                        }}
                        className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                      >
                        {t('browseAllShapes')}
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {QUICK_SHAPE_IDS.map((sid) => {
                        const entry = getShapeCatalogEntry(sid);
                        return (
                          <button
                            key={sid}
                            type="button"
                            title={entry.name}
                            onClick={() => {
                              onAddShape(sid);
                              setShapesMenuOpen(false);
                            }}
                            className="flex flex-col items-center justify-center gap-1 p-1.5 rounded-md border border-slate-200 dark:border-[#2a3242] bg-slate-50 dark:bg-[#1a202c] hover:border-blue-500 dark:hover:border-blue-500 transition-colors"
                          >
                            <div className="h-7 w-full flex items-center justify-center bg-white rounded-[3px] px-1 border border-slate-200">
                              <ShapeThumb shapeId={sid} height={20} maxWidth={46} />
                            </div>
                            <span className="text-[10px] text-slate-700 dark:text-slate-200 truncate w-full text-center">
                              {entry.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <span className="h-4 w-px bg-slate-200 dark:bg-[#262d3b] mx-0.5" aria-hidden="true" />

              <button
                type="button"
                disabled={!canGroup}
                onClick={onGroupSelected}
                title="Ctrl+G"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2c3445] disabled:opacity-35 disabled:cursor-not-allowed text-slate-800 dark:text-slate-100 whitespace-nowrap"
              >
                <Group className="w-3.5 h-3.5" />
                <span>{t('btnGroup')}</span>
              </button>
              <button
                type="button"
                disabled={!hasGroupInSelection}
                onClick={onUngroupSelected}
                title="Ctrl+Shift+G"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2c3445] disabled:opacity-35 disabled:cursor-not-allowed text-slate-800 dark:text-slate-100 whitespace-nowrap"
              >
                <Ungroup className="w-3.5 h-3.5" />
                <span>{t('btnUngroup')}</span>
              </button>

              <span className="h-4 w-px bg-slate-200 dark:bg-[#262d3b] mx-0.5" aria-hidden="true" />

              {/* Label Width Mode, Auto-Fit & Hand Width */}
              <div className="inline-flex items-center gap-1">
                <select
                  value={editableWidthMode}
                  onChange={(e) =>
                    onUpdateLabelProps({ widthMode: e.target.value as 'auto' | 'fixed' })
                  }
                  className="studio-input px-1.5 py-1 text-xs"
                >
                  <option value="fixed">{t('widthModeFixed')}</option>
                  <option value="auto">{t('widthModeAuto')}</option>
                </select>
                {editableWidthMode === 'fixed' ? (
                  <input
                    type="number"
                    min={32}
                    max={2000}
                    step={4}
                    value={editableFixedW}
                    onChange={(e) =>
                      onUpdateLabelProps({
                        fixedWidthPx: Math.max(32, Math.min(2000, parseInt(e.target.value, 10) || 120)),
                      })
                    }
                    title="Fixed label width (px)"
                    className="studio-input w-16 px-1.5 py-1 font-mono-num text-right"
                  />
                ) : (
                  <div className="inline-flex items-center gap-1" title={t('autoPadTip')}>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {t('autoPadShort')}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      step={1}
                      value={editableAutoPad}
                      onChange={(e) =>
                        onUpdateLabelProps({
                          autoPadPx: Math.max(0, Math.min(60, parseInt(e.target.value, 10) || 0)),
                        })
                      }
                      className="studio-input w-12 px-1 py-1 font-mono-num text-right"
                    />
                  </div>
                )}
                <button
                  type="button"
                  id="btnAutoFitWidth"
                  onClick={onAutoFitWidth}
                  title={t('btnAutoFitTip')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2c3445] text-slate-800 dark:text-slate-100 whitespace-nowrap"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>{t('btnAutoFit')}</span>
                </button>
              </div>

              <span className="h-4 w-px bg-slate-200 dark:bg-[#262d3b] mx-0.5" aria-hidden="true" />

              {/* Configurable Label Outer Border */}
              <div className="inline-flex items-center gap-1.5">
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={editableBorder}
                    onChange={(e) => onUpdateLabelProps({ border: e.target.checked })}
                    className="accent-blue-600"
                  />
                  <span className="whitespace-nowrap">{t('frameLabel')}</span>
                </label>
                {editableBorder && (
                  <>
                    <select
                      aria-label={t('borderThicknessLabel')}
                      title={t('borderThicknessLabel')}
                      value={editableBorderThickness}
                      onChange={(e) =>
                        onUpdateLabelProps({
                          borderThicknessPx: Math.max(1, Math.min(8, parseInt(e.target.value, 10) || 1)),
                        })
                      }
                      className="studio-input px-1 py-0.5 text-[11px] font-mono-num"
                    >
                      {[1, 2, 3, 4, 5, 6, 8].map((px) => (
                        <option key={px} value={px}>
                          {px} px
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={t('borderStyleLabel')}
                      title={t('borderStyleLabel')}
                      value={editableBorderStyle}
                      onChange={(e) =>
                        onUpdateLabelProps({ borderStyle: e.target.value as BorderStyle })
                      }
                      className="studio-input px-1 py-0.5 text-[11px]"
                    >
                      <option value="solid">{t('borderSolid')}</option>
                      <option value="dashed">{t('borderDashed')}</option>
                      <option value="double">{t('borderDouble')}</option>
                      <option value="rounded">{t('borderRounded')}</option>
                    </select>
                  </>
                )}
              </div>
            </>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onCreateStarterLabel('qr_text')}
            className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2c3445] text-slate-800 dark:text-slate-100 whitespace-nowrap"
          >
            {t('presetQrText')}
          </button>
          <button
            type="button"
            onClick={() => onCreateStarterLabel('text_only')}
            className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-[#212734] hover:bg-slate-200 dark:hover:bg-[#2c3445] text-slate-800 dark:text-slate-100 whitespace-nowrap"
          >
            {t('presetTextOnly')}
          </button>
        </div>
      </div>

      {activeLabel && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {t('monitorHint')}
        </p>
      )}
    </div>
  );
};
