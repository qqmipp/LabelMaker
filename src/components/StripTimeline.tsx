import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, Minus, Plus } from 'lucide-react';
import { PX_PER_MM, getTapeSpecs, pxToMm } from '../types';
import type {
  CutStyle,
  LinkedTemplate,
  StripItem,
  StripSettings,
  TapeWidthKey,
} from '../types';
import { buildContentStripBitmap } from '../engine/renderer';
import type { StripHitBox, VariableContext } from '../engine/renderer';
import type { DictKey } from '../i18n/translations';

interface StripTimelineProps {
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  height: number;
  items: StripItem[];
  templates: Record<string, LinkedTemplate>;
  stripSettings: StripSettings;
  selectedIds: Set<string>;
  quickSpacerPx: number;
  quickCutStyle: CutStyle;
  fallbackCtx?: VariableContext;
  defThreshold: number;
  renderTick: number;
  sessionId: string;
  scrollToItemRequest: { id: string; nonce: number } | null;
  onChangeTapeWidth: (tape: TapeWidthKey) => void;
  onChangeMargin: (which: 'startMarginPx' | 'endMarginPx', px: number) => void;
  onChangeQuickSpacer: (px: number, style: CutStyle) => void;
  onAddSpacer: () => void;
  onInsertSpacersBetween: () => void;
  onSelectAllSpacers: () => void;
  onApplyAllSpacers: () => void;
  onRemoveAllSpacers: () => void;
  onSelectChange: (next: Set<string>, anchorIdx: number) => void;
  onMoveItem: (fromIdx: number, toIdx: number) => void;
  onDeleteSelected: () => void;
  onDropFilesAt: (files: FileList, insertAt: number) => void;
}

export const StripTimeline: React.FC<StripTimelineProps> = ({
  t,
  height,
  items,
  templates,
  stripSettings,
  selectedIds,
  quickSpacerPx,
  quickCutStyle,
  fallbackCtx,
  defThreshold,
  renderTick,
  sessionId,
  scrollToItemRequest,
  onChangeTapeWidth,
  onChangeMargin,
  onChangeQuickSpacer,
  onAddSpacer,
  onInsertSpacersBetween,
  onSelectAllSpacers,
  onApplyAllSpacers,
  onRemoveAllSpacers,
  onSelectChange,
  onMoveItem,
  onDeleteSelected,
  onDropFilesAt,
}) => {
  const [stripZoom, setStripZoom] = useState<number | 'fit' | 'fitH'>('fit');
  const [zoomPct, setZoomPct] = useState(100);
  const [dimSummary, setDimSummary] = useState('');
  const [spacerMenuOpen, setSpacerMenuOpen] = useState(false);
  const [dropActive, setDropActive] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const rulerCanvasRef = useRef<HTMLCanvasElement>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement>(null);

  const hitBoxesRef = useRef<StripHitBox[]>([]);
  const scaleRef = useRef(1);
  const totalWRef = useRef(320);
  const hoverIdxRef = useRef(-1);
  const dragIdxRef = useRef(-1);
  const dropTargetIdxRef = useRef(-1);
  const fileDropSlotRef = useRef(-1);
  const downXRef = useRef(0);
  const movedRef = useRef(false);
  const isPanningRef = useRef(false);
  const panStartXRef = useRef(0);
  const panStartScrollRef = useRef(0);
  const lastAnchorRef = useRef(-1);
  const miniDragRef = useRef(false);

  useEffect(() => {
    const close = () => setSpacerMenuOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const renderRulerAndMinimap = useCallback(() => {
    const wrap = wrapRef.current;
    const ruler = rulerCanvasRef.current;
    const mini = minimapCanvasRef.current;
    if (!wrap || !ruler || !mini) return;

    const totalW = totalWRef.current;
    const viewW = Math.max(100, wrap.clientWidth);
    const scrollX = wrap.scrollLeft;
    const scale = scaleRef.current || 1;
    const padLeft = 12;

    if (ruler.width !== viewW) ruler.width = viewW;
    const rCtx = ruler.getContext('2d')!;
    rCtx.fillStyle = '#171b24';
    rCtx.fillRect(0, 0, viewW, 22);
    rCtx.strokeStyle = '#4b5563';
    rCtx.fillStyle = '#9ca3af';
    rCtx.font = '10px "JetBrains Mono", ui-monospace, monospace';
    rCtx.textBaseline = 'top';

    const pxPerMmScaled = PX_PER_MM * scale;
    const stepMm = pxPerMmScaled >= 28 ? 1 : pxPerMmScaled >= 12 ? 5 : pxPerMmScaled >= 4 ? 10 : 25;
    const startPxWorld = Math.max(0, (scrollX - padLeft) / scale);
    const endPxWorld = Math.min(totalW, (scrollX + viewW) / scale);
    const firstMm = Math.floor(startPxWorld / PX_PER_MM / stepMm) * stepMm;
    const lastMm = Math.ceil(endPxWorld / PX_PER_MM);

    rCtx.beginPath();
    for (let mm = firstMm; mm <= lastMm; mm += stepMm) {
      const worldX = mm * PX_PER_MM;
      const screenX = Math.round(padLeft + worldX * scale - scrollX) + 0.5;
      if (screenX < 0 || screenX > viewW) continue;
      const major = mm % (stepMm * 2) === 0 || stepMm >= 10;
      rCtx.moveTo(screenX, major ? 6 : 13);
      rCtx.lineTo(screenX, 22);
      if (major) rCtx.fillText(`${mm}mm`, screenX + 3, 2);
    }
    rCtx.stroke();

    if (mini.width !== viewW) mini.width = viewW;
    const mCtx = mini.getContext('2d')!;
    mCtx.fillStyle = '#12161f';
    mCtx.fillRect(0, 0, viewW, 20);

    const safeTotalW = Math.max(1, totalW);
    const mapScale = (viewW - 8) / safeTotalW;
    const xOff = 4;

    if (stripSettings.startMarginPx > 0) {
      mCtx.fillStyle = 'rgba(59, 130, 246, 0.35)';
      mCtx.fillRect(xOff, 4, Math.max(1, stripSettings.startMarginPx * mapScale), 12);
    }
    for (const box of hitBoxesRef.current) {
      const it = items[box.itemIndex];
      const bx = xOff + box.x0 * mapScale;
      const bw = Math.max(2, (box.x1 - box.x0) * mapScale);
      if (it && selectedIds.has(it.id)) mCtx.fillStyle = '#3b82f6';
      else if (it && it.type === 'spacer') mCtx.fillStyle = '#4b5563';
      else mCtx.fillStyle = '#9ca3af';
      mCtx.fillRect(bx, 5, bw, 10);
    }
    if (stripSettings.endMarginPx > 0) {
      const ex = xOff + (totalW - stripSettings.endMarginPx) * mapScale;
      mCtx.fillStyle = 'rgba(245, 158, 11, 0.35)';
      mCtx.fillRect(ex, 4, Math.max(1, stripSettings.endMarginPx * mapScale), 12);
    }

    const contentScreenW = totalW * scale + 24;
    const visRatio = Math.min(1, viewW / Math.max(viewW, contentScreenW));
    const maxScroll = Math.max(1, contentScreenW - viewW);
    const posRatio = Math.min(1, Math.max(0, scrollX / maxScroll));
    const thumbW = Math.max(28, Math.round((viewW - 8) * visRatio));
    const thumbX = xOff + Math.round((viewW - 8 - thumbW) * posRatio);

    mCtx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    mCtx.fillRect(thumbX, 1, thumbW, 18);
    mCtx.strokeStyle = '#93c5fd';
    mCtx.lineWidth = 1.5;
    mCtx.strokeRect(thumbX + 0.5, 1.5, thumbW - 1, 17);
  }, [items, selectedIds, stripSettings.startMarginPx, stripSettings.endMarginPx]);

  const drawTimeline = useCallback(() => {
    const canvas = previewCanvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const { heightPx } = getTapeSpecs(stripSettings.tapeWidth);
    const { contentCanvas, contentW, boxes } = buildContentStripBitmap(
      items,
      stripSettings.tapeWidth,
      templates,
      fallbackCtx,
      defThreshold
    );

    const applyZoom = (w: number, h: number) => {
      const availW = Math.max(120, wrap.clientWidth - 28);
      const availH = Math.max(42, wrap.clientHeight - 16);
      let scale = 1;
      if (stripZoom === 'fit') {
        scale = Math.max(0.25, Math.min(8, Math.min(availW / Math.max(1, w), availH / Math.max(1, h))));
      } else if (stripZoom === 'fitH') {
        scale = Math.max(0.5, Math.min(8, availH / Math.max(1, h)));
      } else {
        scale = Math.max(0.25, Math.min(10, Number(stripZoom) || 1));
      }
      scaleRef.current = scale;
      setZoomPct(Math.round(scale * 100));
      canvas.style.width = `${Math.max(1, Math.round(w * scale))}px`;
      canvas.style.height = `${Math.max(32, Math.round(h * scale))}px`;
    };

    if (items.length === 0) {
      canvas.width = 320;
      canvas.height = heightPx;
      totalWRef.current = 320;
      applyZoom(320, heightPx);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 320, heightPx);
      hitBoxesRef.current = [];
      setDimSummary(t('dimEmpty'));
      renderRulerAndMinimap();
      return;
    }

    const startPx = stripSettings.startMarginPx;
    const endPx = stripSettings.endMarginPx;
    const totalW = startPx + contentW + endPx;
    totalWRef.current = totalW;
    canvas.width = totalW;
    canvas.height = heightPx;
    applyZoom(totalW, heightPx);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, totalW, heightPx);

    if (startPx > 0) {
      ctx.fillStyle = 'rgba(59, 130, 246, 0.12)';
      ctx.fillRect(0, 0, startPx, heightPx);
      ctx.fillStyle = 'rgba(59, 130, 246, 0.55)';
      ctx.fillRect(startPx - 1, 0, 1, heightPx);
    }
    if (endPx > 0) {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
      ctx.fillRect(startPx + contentW, 0, endPx, heightPx);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.fillRect(startPx + contentW, 0, 1, heightPx);
    }

    ctx.drawImage(contentCanvas, startPx, 0);

    const shifted: StripHitBox[] = boxes.map((b) => ({
      ...b,
      x0: b.x0 + startPx,
      x1: b.x1 + startPx,
    }));
    hitBoxesRef.current = shifted;

    for (const b of shifted) {
      const it = items[b.itemIndex];
      if (it && it.type === 'spacer' && (!it.cutMark || it.cutStyle === 'blank')) {
        ctx.fillStyle = 'rgba(156, 163, 175, 0.22)';
        ctx.fillRect(b.x0, 0, b.x1 - b.x0, heightPx);
      }
      if (it && selectedIds.has(it.id)) {
        ctx.fillStyle = 'rgba(59, 130, 246, 0.16)';
        ctx.fillRect(b.x0, 0, b.x1 - b.x0, heightPx);
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(b.x0, 0, b.x1 - b.x0, 1);
        ctx.fillRect(b.x0, heightPx - 1, b.x1 - b.x0, 1);
      }
    }

    // Magnetic grab handle highlight for spacers
    for (const b of shifted) {
      const it = items[b.itemIndex];
      if (!it || it.type !== 'spacer') continue;
      if (b.itemIndex === hoverIdxRef.current || selectedIds.has(it.id)) {
        const midX = Math.floor((b.x0 + b.x1) / 2);
        ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
        ctx.fillRect(Math.max(0, midX - 2), 0, 5, heightPx);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(Math.max(0, midX - 3), 0, 7, 4);
        ctx.fillRect(Math.max(0, midX - 3), heightPx - 4, 7, 4);
      }
    }

    if (dragIdxRef.current >= 0 && dropTargetIdxRef.current >= 0) {
      const targetBoxes = shifted.filter((b) => b.itemIndex === dropTargetIdxRef.current);
      if (targetBoxes.length) {
        const markerX =
          dropTargetIdxRef.current > dragIdxRef.current
            ? targetBoxes[targetBoxes.length - 1].x1 - 2
            : targetBoxes[0].x0;
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(Math.max(0, markerX), 0, 3, heightPx);
      }
    }

    if (fileDropSlotRef.current >= 0) {
      let mx = startPx;
      if (fileDropSlotRef.current >= items.length) {
        mx = Math.max(startPx, totalW - endPx - 2);
      } else if (fileDropSlotRef.current > 0) {
        const bxs = shifted.filter((b) => b.itemIndex === fileDropSlotRef.current);
        if (bxs.length) mx = bxs[0].x0;
      }
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(Math.max(0, mx - 1), 0, 3, heightPx);
    }

    setDimSummary(
      t('dimSummary', {
        w: contentW,
        h: heightPx,
        mm: pxToMm(contentW),
        totalW,
        totalMm: pxToMm(totalW),
        blocks: items.length,
      })
    );
    renderRulerAndMinimap();
  }, [
    items,
    templates,
    stripSettings,
    selectedIds,
    stripZoom,
    fallbackCtx,
    defThreshold,
    t,
    renderRulerAndMinimap,
  ]);

  useEffect(() => {
    void renderTick;
    drawTimeline();
  }, [drawTimeline, renderTick, height]);

  useEffect(() => {
    setStripZoom('fit');
  }, [sessionId]);

  useEffect(() => {
    const onResize = () => drawTimeline();
    window.addEventListener('resize', onResize);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && wrapRef.current) {
      ro = new ResizeObserver(() => drawTimeline());
      ro.observe(wrapRef.current);
    }
    return () => {
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
    };
  }, [drawTimeline]);

  useEffect(() => {
    if (!scrollToItemRequest || !wrapRef.current) return;
    const idx = items.findIndex((it) => it.id === scrollToItemRequest.id);
    if (idx < 0) return;
    const boxes = hitBoxesRef.current.filter((b) => b.itemIndex === idx);
    if (!boxes.length) return;
    const wrap = wrapRef.current;
    const x0 = boxes[0].x0 * scaleRef.current;
    const x1 = boxes[boxes.length - 1].x1 * scaleRef.current + 24;
    if (x0 < wrap.scrollLeft) wrap.scrollLeft = Math.max(0, x0 - 20);
    else if (x1 > wrap.scrollLeft + wrap.clientWidth) {
      wrap.scrollLeft = Math.max(0, x1 - wrap.clientWidth + 20);
    }
  }, [scrollToItemRequest, items]);

  const getCanvasPxX = (clientX: number) => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return 0;
    const rect = canvas.getBoundingClientRect();
    return rect.width ? ((clientX - rect.left) / rect.width) * canvas.width : 0;
  };

  const hitTestBlock = (canvasPx: number): StripHitBox | null => {
    const padCanvasPx = Math.max(1.5, 8 / (scaleRef.current || 1));
    let bestSpacer: StripHitBox | null = null;
    let bestDist = Infinity;
    for (const b of hitBoxesRef.current) {
      if (b.type === 'spacer') {
        const mid = (b.x0 + b.x1) / 2;
        if (canvasPx >= b.x0 - padCanvasPx && canvasPx <= b.x1 + padCanvasPx) {
          const dist = Math.abs(canvasPx - mid);
          if (dist < bestDist) {
            bestDist = dist;
            bestSpacer = b;
          }
        }
      }
    }
    if (bestSpacer) return bestSpacer;
    return hitBoxesRef.current.find((b) => canvasPx >= b.x0 && canvasPx <= b.x1) || null;
  };

  const findInsertSlot = (canvasPx: number) => {
    for (let i = 0; i < items.length; i++) {
      const boxes = hitBoxesRef.current.filter((b) => b.itemIndex === i);
      if (!boxes.length) continue;
      const mid = (boxes[0].x0 + boxes[boxes.length - 1].x1) / 2;
      if (canvasPx < mid) return i;
    }
    return items.length;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    stageRef.current?.focus({ preventScroll: true });
    if (e.button === 1) {
      e.preventDefault();
      isPanningRef.current = true;
      panStartXRef.current = e.clientX;
      panStartScrollRef.current = wrapRef.current?.scrollLeft || 0;
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    const hit = hitTestBlock(getCanvasPxX(e.clientX));
    if (!hit) return;
    downXRef.current = e.clientX;
    movedRef.current = false;
    dragIdxRef.current = hit.itemIndex;
    dropTargetIdxRef.current = hit.itemIndex;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPanningRef.current && wrapRef.current) {
      wrapRef.current.scrollLeft = panStartScrollRef.current - (e.clientX - panStartXRef.current);
      return;
    }
    if (dragIdxRef.current < 0) {
      const hit = hitTestBlock(getCanvasPxX(e.clientX));
      const nextHover = hit ? hit.itemIndex : -1;
      if (nextHover !== hoverIdxRef.current) {
        hoverIdxRef.current = nextHover;
        e.currentTarget.style.cursor = hit && hit.type === 'spacer' ? 'ew-resize' : 'grab';
        drawTimeline();
      }
      return;
    }
    if (!movedRef.current && Math.abs(e.clientX - downXRef.current) >= 4) {
      movedRef.current = true;
      e.currentTarget.style.cursor = 'grabbing';
    }
    if (!movedRef.current || items.length < 2) return;
    const px = getCanvasPxX(e.clientX);
    let target = items.length - 1;
    for (let i = 0; i < items.length; i++) {
      const boxes = hitBoxesRef.current.filter((b) => b.itemIndex === i);
      if (!boxes.length) continue;
      const mid = (boxes[0].x0 + boxes[boxes.length - 1].x1) / 2;
      if (px < mid) {
        target = i;
        break;
      }
    }
    if (target !== dropTargetIdxRef.current) {
      dropTargetIdxRef.current = target;
      drawTimeline();
    }
  };

  const finishCanvasDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPanningRef.current) {
      isPanningRef.current = false;
      return;
    }
    if (dragIdxRef.current < 0) return;
    const idx = dragIdxRef.current;
    const from = dragIdxRef.current;
    const to = dropTargetIdxRef.current;
    const wasDrag = movedRef.current;
    dragIdxRef.current = -1;
    dropTargetIdxRef.current = -1;
    movedRef.current = false;
    e.currentTarget.style.cursor = 'grab';

    if (wasDrag) {
      if (from !== to && to >= 0) onMoveItem(from, to);
      else drawTimeline();
      return;
    }

    const item = items[idx];
    if (!item) return;
    const next = new Set(selectedIds);
    if (e.shiftKey && lastAnchorRef.current >= 0) {
      const a = Math.min(lastAnchorRef.current, idx);
      const b = Math.max(lastAnchorRef.current, idx);
      for (let i = a; i <= b; i++) next.add(items[i].id);
    } else if (e.ctrlKey || e.metaKey) {
      if (next.has(item.id)) next.delete(item.id);
      else next.add(item.id);
    } else {
      next.clear();
      next.add(item.id);
    }
    lastAnchorRef.current = idx;
    onSelectChange(next, idx);
  };

  const handleWrapWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    e.preventDefault();
    const rect = wrap.getBoundingClientRect();
    const mouseOffsetX = e.clientX - rect.left;
    const oldScale = scaleRef.current || 1;
    const worldX = (wrap.scrollLeft + mouseOffsetX - 12) / oldScale;
    const factor = e.deltaY < 0 ? 1.2 : 1 / 1.2;
    const newScale = Math.max(0.25, Math.min(10, +(oldScale * factor).toFixed(3)));
    setStripZoom(newScale);
    requestAnimationFrame(() => {
      if (wrapRef.current) {
        wrapRef.current.scrollLeft = Math.max(0, worldX * newScale + 12 - mouseOffsetX);
      }
    });
  };

  const scrubMinimap = (clientX: number) => {
    const wrap = wrapRef.current;
    const mini = minimapCanvasRef.current;
    if (!wrap || !mini) return;
    const rect = mini.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
    const maxScroll = Math.max(0, wrap.scrollWidth - wrap.clientWidth);
    wrap.scrollLeft = ratio * maxScroll;
  };

  const handleStageKeyDown = (e: React.KeyboardEvent) => {
    if (items.length === 0) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const dir = e.key === 'ArrowLeft' ? -1 : 1;
      if (e.altKey && selectedIds.size === 1) {
        const idx = items.findIndex((it) => selectedIds.has(it.id));
        if (idx >= 0) {
          const target = Math.max(0, Math.min(items.length - 1, idx + dir));
          onMoveItem(idx, target);
          lastAnchorRef.current = target;
        }
        return;
      }
      let cur = lastAnchorRef.current;
      if (cur < 0 || cur >= items.length) cur = items.findIndex((it) => selectedIds.has(it.id));
      const nextIdx = cur < 0 ? 0 : Math.max(0, Math.min(items.length - 1, cur + dir));
      const next = e.shiftKey ? new Set(selectedIds) : new Set<string>();
      next.add(items[nextIdx].id);
      lastAnchorRef.current = nextIdx;
      onSelectChange(next, nextIdx);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      onDeleteSelected();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      onSelectChange(new Set(items.map((it) => it.id)), items.length - 1);
    }
  };

  return (
    <section
      style={{ height: `${height}px` }}
      className="min-h-[152px] max-h-[52vh] shrink-0 bg-white dark:bg-[#141820] border-b border-slate-200 dark:border-[#262d3b] flex flex-col px-3 py-2 gap-2"
    >
      <div
        ref={stageRef}
        tabIndex={0}
        onKeyDown={handleStageKeyDown}
        aria-label="Label Strip Timeline"
        className="flex-1 min-h-[72px] flex flex-col rounded-md overflow-hidden border border-slate-300 dark:border-[#2e3545] bg-[#d9dfe7] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
      >
        <canvas ref={rulerCanvasRef} height={22} className="w-full h-[22px] block shrink-0 bg-[#171b24]" />
        <div
          ref={wrapRef}
          onWheel={handleWrapWheel}
          onScroll={renderRulerAndMinimap}
          onDragOver={(e) => {
            if (!e.dataTransfer?.types?.includes('Files')) return;
            e.preventDefault();
            setDropActive(true);
            const slot = findInsertSlot(getCanvasPxX(e.clientX));
            if (slot !== fileDropSlotRef.current) {
              fileDropSlotRef.current = slot;
              drawTimeline();
            }
          }}
          onDragLeave={(e) => {
            if (!wrapRef.current?.contains(e.relatedTarget as Node)) {
              setDropActive(false);
              fileDropSlotRef.current = -1;
              drawTimeline();
            }
          }}
          onDrop={(e) => {
            if (!e.dataTransfer?.files?.length) return;
            e.preventDefault();
            e.stopPropagation();
            const slot = fileDropSlotRef.current >= 0 ? fileDropSlotRef.current : findInsertSlot(getCanvasPxX(e.clientX));
            fileDropSlotRef.current = -1;
            setDropActive(false);
            onDropFilesAt(e.dataTransfer.files, slot);
          }}
          className={`flex-1 overflow-x-auto overflow-y-hidden flex items-center px-3 py-2 bg-[#d9dfe7] ${
            dropActive ? 'ring-2 ring-inset ring-blue-500' : ''
          }`}
        >
          <canvas
            ref={previewCanvasRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={finishCanvasDrag}
            onPointerCancel={finishCanvasDrag}
            onPointerLeave={() => {
              if (hoverIdxRef.current !== -1) {
                hoverIdxRef.current = -1;
                drawTimeline();
              }
            }}
            className="pixelated bg-white shadow-sm shrink-0 cursor-grab"
          />
        </div>
        <canvas
          ref={minimapCanvasRef}
          height={20}
          onWheel={(e) => {
            e.preventDefault();
            if (wrapRef.current) wrapRef.current.scrollLeft += (e.deltaY || e.deltaX) * 1.4;
          }}
          onPointerDown={(e) => {
            miniDragRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            scrubMinimap(e.clientX);
          }}
          onPointerMove={(e) => {
            if (miniDragRef.current) scrubMinimap(e.clientX);
          }}
          onPointerUp={() => {
            miniDragRef.current = false;
          }}
          onPointerCancel={() => {
            miniDragRef.current = false;
          }}
          className="w-full h-5 block shrink-0 bg-[#12161f] cursor-ew-resize"
        />
      </div>

      {/* Compact Single-Line Controls Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Zoom Group */}
          <div className="inline-flex items-center p-0.5 rounded-md bg-slate-100 dark:bg-[#191e28] border border-slate-200 dark:border-[#262d3b]">
            <button
              type="button"
              onClick={() => setStripZoom(Math.max(0.25, +((scaleRef.current || 1) / 1.25).toFixed(2)))}
              title="Zoom out"
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-[#262e3d]"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="font-mono-num text-[11px] px-1.5 text-slate-600 dark:text-slate-300 min-w-[42px] text-center">
              {zoomPct}%
            </span>
            <button
              type="button"
              onClick={() => setStripZoom(Math.min(10, +((scaleRef.current || 1) * 1.25).toFixed(2)))}
              title="Zoom in"
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-[#262e3d]"
            >
              <Plus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => setStripZoom(1)}
              className={`px-1.5 py-0.5 text-[11px] rounded font-medium ${
                stripZoom === 1 ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#262e3d]'
              }`}
            >
              100%
            </button>
            <button
              type="button"
              onClick={() => setStripZoom('fitH')}
              className={`px-1.5 py-0.5 text-[11px] rounded font-medium whitespace-nowrap ${
                stripZoom === 'fitH' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#262e3d]'
              }`}
            >
              {t('btnZoomFitH')}
            </button>
            <button
              type="button"
              onClick={() => setStripZoom('fit')}
              className={`px-1.5 py-0.5 text-[11px] rounded font-medium whitespace-nowrap ${
                stripZoom === 'fit' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#262e3d]'
              }`}
            >
              {t('btnZoomFit')}
            </button>
          </div>

          {/* Tape Width */}
          <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-100/80 dark:bg-[#191e28] border border-slate-200 dark:border-[#262d3b]">
            <span className="font-medium text-slate-600 dark:text-slate-300">{t('tapeWidthLabel')}</span>
            <select
              value={stripSettings.tapeWidth}
              onChange={(e) => onChangeTapeWidth(e.target.value as TapeWidthKey)}
              className="studio-input px-1.5 py-0.5 text-xs"
            >
              <option value="12">{t('tape12')}</option>
              <option value="19">{t('tape19')}</option>
              <option value="19full">{t('tape19full')}</option>
              <option value="9">{t('tape9')}</option>
              <option value="6">{t('tape6')}</option>
            </select>
          </label>

          {/* Start & End Margins */}
          <label className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100/80 dark:bg-[#191e28] border border-slate-200 dark:border-[#262d3b]">
            <span className="font-medium text-slate-600 dark:text-slate-300">{t('startMarginLabel')}</span>
            <input
              type="number"
              min={0}
              max={300}
              value={stripSettings.startMarginPx}
              onChange={(e) => onChangeMargin('startMarginPx', Math.max(0, Math.min(300, parseInt(e.target.value, 10) || 0)))}
              className="studio-input w-12 px-1 py-0.5 font-mono-num text-right"
            />
            <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
              px ({pxToMm(stripSettings.startMarginPx)}mm)
            </span>
          </label>

          {/* Quick Spacer (between Start and End margins) */}
          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100/80 dark:bg-[#191e28] border border-slate-200 dark:border-[#262d3b]">
            <span className="font-medium text-slate-600 dark:text-slate-300">{t('spacerQuickLabel')}</span>
            <input
              type="number"
              min={1}
              max={300}
              value={quickSpacerPx}
              onChange={(e) =>
                onChangeQuickSpacer(Math.max(1, Math.min(300, parseInt(e.target.value, 10) || 1)), quickCutStyle)
              }
              className="studio-input w-12 px-1 py-0.5 font-mono-num text-right"
            />
            <select
              value={quickCutStyle}
              onChange={(e) => onChangeQuickSpacer(quickSpacerPx, e.target.value as CutStyle)}
              className="studio-input px-1.5 py-0.5 text-xs"
            >
              <option value="dashed">{t('cutDashed')}</option>
              <option value="solid">{t('cutSolid')}</option>
              <option value="ticks">{t('cutTicks')}</option>
              <option value="dot">{t('cutDot')}</option>
              <option value="blank">{t('cutBlank')}</option>
            </select>
            <button
              type="button"
              onClick={onAddSpacer}
              className="px-2 py-0.5 rounded bg-slate-200 dark:bg-[#262e3d] hover:bg-slate-300 dark:hover:bg-[#323d50] text-slate-800 dark:text-slate-100 font-medium whitespace-nowrap"
            >
              {t('btnAddSpacer')}
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSpacerMenuOpen((v) => !v);
                }}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-[#262e3d] text-slate-600 dark:text-slate-300"
                title={t('menuSpacerActions')}
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              {spacerMenuOpen && (
                <div className="absolute right-0 bottom-full mb-1 w-48 p-1 rounded-lg bg-white dark:bg-[#191e28] border border-slate-200 dark:border-[#374154] shadow-lg z-40 flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSpacerMenuOpen(false);
                      onInsertSpacersBetween();
                    }}
                    className="px-2 py-1.5 rounded text-xs text-left text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#262e3d]"
                  >
                    {t('btnInsertSpacers')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSpacerMenuOpen(false);
                      onSelectAllSpacers();
                    }}
                    className="px-2 py-1.5 rounded text-xs text-left text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#262e3d]"
                  >
                    {t('btnSelSpacers')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSpacerMenuOpen(false);
                      onApplyAllSpacers();
                    }}
                    className="px-2 py-1.5 rounded text-xs text-left text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#262e3d]"
                  >
                    {t('btnApplyAllSpacers')}
                  </button>
                  <hr className="my-1 border-slate-200 dark:border-[#262d3b]" />
                  <button
                    type="button"
                    onClick={() => {
                      setSpacerMenuOpen(false);
                      onRemoveAllSpacers();
                    }}
                    className="px-2 py-1.5 rounded text-xs text-left text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                  >
                    {t('btnRemoveSpacers')}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* End Margin */}
          <label className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100/80 dark:bg-[#191e28] border border-slate-200 dark:border-[#262d3b]">
            <span className="font-medium text-slate-600 dark:text-slate-300">{t('endMarginLabel')}</span>
            <input
              type="number"
              min={0}
              max={300}
              value={stripSettings.endMarginPx}
              onChange={(e) => onChangeMargin('endMarginPx', Math.max(0, Math.min(300, parseInt(e.target.value, 10) || 0)))}
              className="studio-input w-12 px-1 py-0.5 font-mono-num text-right"
            />
            <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
              px ({pxToMm(stripSettings.endMarginPx)}mm)
            </span>
          </label>
        </div>

        <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {dimSummary}
        </span>
      </div>
    </section>
  );
};
