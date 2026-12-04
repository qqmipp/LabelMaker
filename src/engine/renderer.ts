import { encodeQr } from './qrGen';
import { processImageToCanvas } from './imagePipeline';
import {
  isPixelBitmapFont,
  measureTextLayoutMetrics,
  renderPixelFontCanvas,
  renderVectorTextCanvas,
} from './pixelFonts';
import { getShapeCatalogEntry, renderShapeBitmap } from './shapesCatalog';
import { getTapeSpecs } from '../types';
import type {
  BlendMode,
  BorderStyle,
  FreeObject,
  LabelStripItem,
  LinkedTemplate,
  RenderedObjectBox,
  SnapGuide,
  SpacerStripItem,
  StripItem,
  TapeWidthKey,
} from '../types';

export interface VariableContext {
  recordMap?: Record<string, string> | null;
  previewHeaders?: string[];
  previewRow?: string[] | null;
  forcePreview?: boolean;
}

export function getFramePadPx(
  border: boolean,
  borderThicknessPx?: number,
  borderStyle?: BorderStyle
): number {
  if (!border) return 0;
  const t = Math.max(1, Math.min(8, Math.round(borderThicknessPx ?? 1)));
  if (borderStyle === 'double') {
    const gap = Math.max(1, Math.min(3, Math.ceil(t * 0.75)));
    return t * 2 + gap + 1;
  }
  return t + 1;
}

export function drawLabelFrameBorder(
  ctx: CanvasRenderingContext2D,
  totalW: number,
  heightPx: number,
  thicknessPx = 1,
  style: BorderStyle = 'solid'
): void {
  const t = Math.max(1, Math.min(8, Math.round(thicknessPx || 1)));
  ctx.fillStyle = '#000000';

  if (style === 'solid') {
    ctx.fillRect(0, 0, totalW, t);
    ctx.fillRect(0, Math.max(0, heightPx - t), totalW, t);
    ctx.fillRect(0, 0, t, heightPx);
    ctx.fillRect(Math.max(0, totalW - t), 0, t, heightPx);
    return;
  }

  if (style === 'double') {
    // Outer ring
    ctx.fillRect(0, 0, totalW, t);
    ctx.fillRect(0, Math.max(0, heightPx - t), totalW, t);
    ctx.fillRect(0, 0, t, heightPx);
    ctx.fillRect(Math.max(0, totalW - t), 0, t, heightPx);
    // Inner ring
    const gap = Math.max(1, Math.min(3, Math.ceil(t * 0.75)));
    const inset = t + gap;
    if (totalW > inset * 2 + t && heightPx > inset * 2 + t) {
      ctx.fillRect(inset, inset, totalW - inset * 2, t);
      ctx.fillRect(inset, heightPx - inset - t, totalW - inset * 2, t);
      ctx.fillRect(inset, inset, t, heightPx - inset * 2);
      ctx.fillRect(totalW - inset - t, inset, t, heightPx - inset * 2);
    }
    return;
  }

  if (style === 'dashed') {
    const dash = Math.max(3, t * 3);
    const step = dash + Math.max(2, t * 2);
    for (let x = 0; x < totalW; x += step) {
      const len = Math.min(dash, totalW - x);
      ctx.fillRect(x, 0, len, t);
      ctx.fillRect(x, Math.max(0, heightPx - t), len, t);
    }
    for (let y = 0; y < heightPx; y += step) {
      const len = Math.min(dash, heightPx - y);
      ctx.fillRect(0, y, t, len);
      ctx.fillRect(Math.max(0, totalW - t), y, t, len);
    }
    return;
  }

  // 'rounded': crisp 1-bit rounded frame composited ink-only
  const buf = document.createElement('canvas');
  buf.width = totalW;
  buf.height = heightPx;
  const bctx = buf.getContext('2d', { willReadFrequently: true })!;
  bctx.clearRect(0, 0, totalW, heightPx);
  bctx.strokeStyle = '#000000';
  bctx.lineWidth = t;
  const half = t / 2;
  const rw = Math.max(2, totalW - t);
  const rh = Math.max(2, heightPx - t);
  const r = Math.max(2, Math.min(Math.round(heightPx * 0.24), Math.round(totalW * 0.18), t * 2 + 5));
  bctx.beginPath();
  bctx.moveTo(half + r, half);
  bctx.lineTo(half + rw - r, half);
  bctx.quadraticCurveTo(half + rw, half, half + rw, half + r);
  bctx.lineTo(half + rw, half + rh - r);
  bctx.quadraticCurveTo(half + rw, half + rh, half + rw - r, half + rh);
  bctx.lineTo(half + r, half + rh);
  bctx.quadraticCurveTo(half, half + rh, half, half + rh - r);
  bctx.lineTo(half, half + r);
  bctx.quadraticCurveTo(half, half, half + r, half);
  bctx.closePath();
  bctx.stroke();

  const bData = bctx.getImageData(0, 0, totalW, heightPx).data;
  const dstImg = ctx.getImageData(0, 0, totalW, heightPx);
  const dd = dstImg.data;
  for (let i = 0; i < bData.length; i += 4) {
    if (bData[i + 3] >= 110) {
      dd[i] = 0;
      dd[i + 1] = 0;
      dd[i + 2] = 0;
      dd[i + 3] = 255;
    }
  }
  ctx.putImageData(dstImg, 0, 0);
}

export function lookupVariableValue(token: string, ctx?: VariableContext): string {
  const clean = (token || '').trim();
  if (!clean) return '';
  const lower = clean.toLowerCase();

  if (ctx?.recordMap && typeof ctx.recordMap === 'object') {
    if (ctx.recordMap[clean] !== undefined) return String(ctx.recordMap[clean]);
    for (const [k, v] of Object.entries(ctx.recordMap)) {
      if (k.trim().toLowerCase() === lower) return String(v ?? '');
    }
    const m = /^col\s*(\d+)$/i.exec(clean);
    if (m) {
      const vals = Object.values(ctx.recordMap);
      const idx = parseInt(m[1], 10) - 1;
      if (idx >= 0 && idx < vals.length) return String(vals[idx] ?? '');
    }
  }

  if (ctx?.previewRow && ctx.previewRow.length > 0) {
    if (ctx.previewHeaders && ctx.previewHeaders.length > 0) {
      const hIdx = ctx.previewHeaders.findIndex((h) => h.trim().toLowerCase() === lower);
      if (hIdx >= 0) return String(ctx.previewRow[hIdx] ?? '');
    }
    const m = /^col\s*(\d+)$/i.exec(clean);
    if (m) {
      const cIdx = parseInt(m[1], 10) - 1;
      if (cIdx >= 0 && cIdx < ctx.previewRow.length) return String(ctx.previewRow[cIdx] ?? '');
    }
  }

  return '';
}

export function interpolateTemplateString(str: string | undefined, ctx?: VariableContext): string {
  if (!str || !str.includes('{{')) return str || '';
  return str.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, tok) => lookupVariableValue(tok, ctx));
}

export function resolveLabelItem(
  item: LabelStripItem,
  templates: Record<string, LinkedTemplate>,
  fallbackCtx?: VariableContext
): {
  widthMode: 'auto' | 'fixed';
  fixedWidthPx: number;
  autoPadPx: number;
  border: boolean;
  borderThicknessPx: number;
  borderStyle: BorderStyle;
  freeObjects: FreeObject[];
  title: string;
} {
  const tpl = item.templateId ? templates[item.templateId] : undefined;
  const sourceObjects = tpl ? tpl.freeObjects : item.freeObjects;
  const ctx: VariableContext =
    fallbackCtx?.forcePreview && fallbackCtx.previewRow && fallbackCtx.previewRow.length > 0
      ? { previewHeaders: fallbackCtx.previewHeaders, previewRow: fallbackCtx.previewRow, forcePreview: true }
      : item.recordData
        ? { recordMap: item.recordData, ...fallbackCtx }
        : fallbackCtx || {};

  const resolvedObjects = sourceObjects.map((obj) => {
    if (obj.kind === 'text') {
      return { ...obj, text: interpolateTemplateString(obj.text, ctx) };
    }
    if (obj.kind === 'qr') {
      return { ...obj, qrPayload: interpolateTemplateString(obj.qrPayload, ctx) };
    }
    return obj;
  });

  const textSummary = resolvedObjects
    .filter((o) => o.visible && o.kind === 'text' && (o.text || '').trim())
    .map((o) => (o.text || '').trim().split('\n')[0])
    .join(' · ');

  const qrSummary = resolvedObjects
    .filter((o) => o.visible && o.kind === 'qr' && (o.qrPayload || '').trim())
    .map((o) => (o.qrPayload || '').trim())
    .join(' · ');

  const imgSummary = resolvedObjects
    .filter((o) => o.visible && o.kind === 'image')
    .map((o) => o.imageSpec?.title || o.name)
    .join(' · ');

  const shapeSummary = resolvedObjects
    .filter((o) => o.visible && o.kind === 'shape')
    .map((o) => o.name || getShapeCatalogEntry(o.shapeId).name)
    .join(' · ');

  const computedTitle = textSummary || qrSummary || imgSummary || shapeSummary || item.title || 'Label';

  const rawAutoPad = tpl ? tpl.autoPadPx : item.autoPadPx;
  const rawBorderThick = tpl ? tpl.borderThicknessPx : item.borderThicknessPx;
  const rawBorderStyle = tpl ? tpl.borderStyle : item.borderStyle;

  return {
    widthMode: tpl ? tpl.widthMode : item.widthMode,
    fixedWidthPx: tpl ? tpl.fixedWidthPx : item.fixedWidthPx,
    autoPadPx: Math.max(0, Math.min(60, Math.round(rawAutoPad ?? 8))),
    border: tpl ? tpl.border : item.border,
    borderThicknessPx: Math.max(1, Math.min(8, Math.round(rawBorderThick ?? 1))),
    borderStyle: rawBorderStyle || 'solid',
    freeObjects: resolvedObjects,
    title: computedTitle,
  };
}

export function computeTextObjectLayout(obj: FreeObject, innerH: number) {
  const raw = (obj.text ?? '').replace(/\r/g, '');
  const lines = raw.split('\n');
  const fixedPx =
    typeof obj.fontSize === 'number' && Number.isFinite(obj.fontSize)
      ? Math.max(6, Math.min(256, Math.round(obj.fontSize)))
      : null;
  const autoPx = Math.max(
    6,
    Math.floor((innerH / Math.max(1, lines.length)) * (lines.length === 1 ? 0.56 : 0.72))
  );
  const fontPx = fixedPx ?? autoPx;
  const align = obj.align || 'left';
  const isPixel = isPixelBitmapFont(obj.fontFamily);
  const bold = isPixel ? obj.bold === true : obj.bold !== false;
  return measureTextLayoutMetrics(raw, obj.fontFamily, fontPx, bold, align);
}

/**
 * Renders a single FreeObject into an unrotated, unscaled 1-bit source canvas
 * where black pixels are #000000 and background pixels are #FFFFFF.
 */
function renderObjectBaseBitmap(
  obj: FreeObject,
  innerH: number,
  fallbackThreshold = 160
): HTMLCanvasElement | null {
  if (obj.kind === 'text') {
    const raw = (obj.text ?? '').replace(/\r/g, '');
    const lines = raw.split('\n');
    if (lines.every((l) => l.trim().length === 0)) return null;

    const fixedPx =
      typeof obj.fontSize === 'number' && Number.isFinite(obj.fontSize)
        ? Math.max(6, Math.min(256, Math.round(obj.fontSize)))
        : null;
    const autoPx = Math.max(
      6,
      Math.floor((innerH / Math.max(1, lines.length)) * (lines.length === 1 ? 0.56 : 0.72))
    );
    const fontPx = fixedPx ?? autoPx;
    const align = obj.align || 'left';

    // Crisp 1-bit pixel bitmap fonts (with seamless inline emoji & Unicode fallback)
    if (isPixelBitmapFont(obj.fontFamily)) {
      return renderPixelFontCanvas(raw, obj.fontFamily!, fontPx, obj.bold === true, align);
    }

    // Thermal vector fonts with alpha-based 1-bit text & smart 1-bit emoji rendering
    return renderVectorTextCanvas(raw, obj.fontFamily, fontPx, obj.bold !== false, align);
  }

  if (obj.kind === 'qr') {
    const payload = (obj.qrPayload || '').trim();
    if (!payload) return null;
    try {
      const qr = encodeQr(payload, obj.ecc || 'M');
      const quiet = Math.max(0, Math.min(3, obj.quietZone ?? 1));
      const totalMod = Math.max(1, qr.size + quiet * 2);
      const pct = Math.max(25, Math.min(100, obj.qrBasePct ?? 90));
      const targetH = Math.max(totalMod, Math.round(innerH * (pct / 100)));
      const modPx = Math.max(1, Math.min(6, Math.round(targetH / totalMod)));
      const boxPx = totalMod * modPx;

      const c = document.createElement('canvas');
      c.width = boxPx;
      c.height = boxPx;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, boxPx, boxPx);
      ctx.fillStyle = '#000000';
      for (let r = 0; r < qr.size; r++) {
        for (let col = 0; col < qr.size; col++) {
          if (qr.modules[r][col]) {
            ctx.fillRect((col + quiet) * modPx, (r + quiet) * modPx, modPx, modPx);
          }
        }
      }
      return c;
    } catch {
      return null;
    }
  }

  if (obj.kind === 'image' && obj.imageSpec?.origDataUrl) {
    const pct = Math.max(25, Math.min(100, obj.imgBasePct ?? 95));
    const targetH = Math.max(8, Math.round(innerH * (pct / 100)));
    return processImageToCanvas(obj.imageSpec, targetH, null, fallbackThreshold);
  }

  if (obj.kind === 'shape') {
    const entry = getShapeCatalogEntry(obj.shapeId);
    const pct = Math.max(15, Math.min(100, obj.shapeBasePct ?? entry.defaultBasePct));
    const targetH = Math.max(8, Math.round(innerH * (pct / 100)));
    const strokePx = Math.max(1, Math.min(12, Math.round(obj.strokeWidthPx ?? entry.defaultStrokePx)));
    return renderShapeBitmap(entry.id, targetH, strokePx, Boolean(obj.shapeFilled));
  }

  return null;
}

/**
 * Computes a tight content-aware auto label width when widthMode === 'auto'.
 */
export function computeLabelWidthPx(
  objects: FreeObject[],
  widthMode: 'auto' | 'fixed',
  fixedWidthPx: number,
  heightPx: number,
  border: boolean,
  fallbackThreshold = 160,
  autoPadPx = 8,
  borderThicknessPx = 1,
  borderStyle: BorderStyle = 'solid'
): number {
  if (widthMode === 'fixed') {
    return Math.max(24, Math.min(2000, Math.round(fixedWidthPx || 200)));
  }

  const framePad = getFramePadPx(border, borderThicknessPx, borderStyle);
  const innerH = Math.max(12, heightPx - framePad * 2);
  const pad = Math.max(0, Math.min(60, Math.round(autoPadPx ?? 8)));
  let requiredInnerW = 0;
  let visibleCount = 0;

  for (const obj of objects) {
    if (!obj.visible) continue;
    const base = renderObjectBaseBitmap(obj, innerH, fallbackThreshold);
    if (!base) continue;
    visibleCount += 1;
    const sw = Math.max(2, Math.round(base.width * ((obj.scaleX || 100) / 100)));
    const sh = Math.max(2, Math.round(base.height * ((obj.scaleY || 100) / 100)));
    const rad = ((obj.angle || 0) * Math.PI) / 180;
    const rotW = Math.ceil(Math.abs(sw * Math.cos(rad)) + Math.abs(sh * Math.sin(rad)));

    let needed = rotW + pad * 2;
    const p = (obj.xPct ?? 50) / 100;
    if (p >= 0.08 && p <= 0.92) {
      const needLeft = Math.ceil((rotW / 2 + pad) / Math.max(0.18, p));
      const needRight = Math.ceil((rotW / 2 + pad) / Math.max(0.18, 1 - p));
      needed = Math.max(needed, needLeft, needRight);
    }
    requiredInnerW = Math.max(requiredInnerW, needed);
  }

  if (visibleCount === 0) {
    requiredInnerW = Math.max(64, Math.round(heightPx * 1.8));
  }

  return Math.max(32, Math.min(1800, requiredInnerW + framePad * 2));
}

/**
 * Composites a transformed object onto the 1-bit destination canvas
 * using exact per-pixel monochrome math (including XOR / Invert by Underlay).
 */
function compositeObjectOntoLabel(
  dstCtx: CanvasRenderingContext2D,
  dstW: number,
  dstH: number,
  srcCanvas: HTMLCanvasElement,
  cx: number,
  cy: number,
  scaleX: number,
  scaleY: number,
  angleDeg: number,
  blendMode: BlendMode
): { x: number; y: number; w: number; h: number; scaledW: number; scaledH: number } {
  const sw = Math.max(1, Math.round(srcCanvas.width * (Math.max(10, Math.min(400, scaleX)) / 100)));
  const sh = Math.max(1, Math.round(srcCanvas.height * (Math.max(10, Math.min(400, scaleY)) / 100)));
  const rad = ((angleDeg || 0) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));

  const padBox = blendMode === 'white_backing' || blendMode === 'black_backing' ? 2 : 0;
  const paddedW = sw + padBox * 2;
  const paddedH = sh + padBox * 2;

  const rotW = Math.max(1, Math.ceil(paddedW * cos + paddedH * sin));
  const rotH = Math.max(1, Math.ceil(paddedW * sin + paddedH * cos));

  // Build crisp transformed object buffer + alpha mask for exact rotated box bounds
  const buf = document.createElement('canvas');
  buf.width = rotW;
  buf.height = rotH;
  const bctx = buf.getContext('2d', { willReadFrequently: true })!;
  bctx.imageSmoothingEnabled = false;

  // Transparent background so we know exact rotated rectangle coverage (alpha > 128)
  bctx.clearRect(0, 0, rotW, rotH);
  bctx.save();
  bctx.translate(rotW / 2, rotH / 2);
  bctx.rotate(rad);
  bctx.fillStyle = '#ffffff';
  bctx.fillRect(-paddedW / 2, -paddedH / 2, paddedW, paddedH);
  bctx.drawImage(srcCanvas, -sw / 2, -sh / 2, sw, sh);
  bctx.restore();

  const srcData = bctx.getImageData(0, 0, rotW, rotH).data;

  const drawX0 = Math.round(cx - rotW / 2);
  const drawY0 = Math.round(cy - rotH / 2);

  const clipX0 = Math.max(0, drawX0);
  const clipY0 = Math.max(0, drawY0);
  const clipX1 = Math.min(dstW, drawX0 + rotW);
  const clipY1 = Math.min(dstH, drawY0 + rotH);

  if (clipX1 > clipX0 && clipY1 > clipY0) {
    const rw = clipX1 - clipX0;
    const rh = clipY1 - clipY0;
    const dstImg = dstCtx.getImageData(clipX0, clipY0, rw, rh);
    const dd = dstImg.data;

    for (let y = 0; y < rh; y++) {
      const sy = clipY0 + y - drawY0;
      for (let x = 0; x < rw; x++) {
        const sx = clipX0 + x - drawX0;
        const sp = (sy * rotW + sx) * 4;
        const alpha = srcData[sp + 3];
        if (alpha < 128) continue; // Outside rotated object footprint

        const isInk = srcData[sp] < 128;
        const dp = (y * rw + x) * 4;

        if (blendMode === 'normal') {
          if (isInk) {
            dd[dp] = dd[dp + 1] = dd[dp + 2] = 0;
            dd[dp + 3] = 255;
          }
        } else if (blendMode === 'xor') {
          if (isInk) {
            const underDark = dd[dp] < 128;
            const outVal = underDark ? 255 : 0;
            dd[dp] = dd[dp + 1] = dd[dp + 2] = outVal;
            dd[dp + 3] = 255;
          }
        } else if (blendMode === 'invert_self') {
          // Invert the object's own bitmap (black ink -> white, white field -> black)
          const outVal = isInk ? 255 : 0;
          dd[dp] = dd[dp + 1] = dd[dp + 2] = outVal;
          dd[dp + 3] = 255;
        } else if (blendMode === 'white_backing') {
          const outVal = isInk ? 0 : 255;
          dd[dp] = dd[dp + 1] = dd[dp + 2] = outVal;
          dd[dp + 3] = 255;
        } else if (blendMode === 'black_backing') {
          const outVal = isInk ? 255 : 0;
          dd[dp] = dd[dp + 1] = dd[dp + 2] = outVal;
          dd[dp + 3] = 255;
        }
      }
    }

    dstCtx.putImageData(dstImg, clipX0, clipY0);
  }

  return {
    x: drawX0,
    y: drawY0,
    w: rotW,
    h: rotH,
    scaledW: sw,
    scaledH: sh,
  };
}

export interface RenderedLabelResult {
  canvas: HTMLCanvasElement;
  boxes: RenderedObjectBox[];
  widthPx: number;
  heightPx: number;
}

export function renderFreeObjectsToCanvas(
  item: LabelStripItem,
  heightPx: number,
  templates: Record<string, LinkedTemplate>,
  fallbackCtx?: VariableContext,
  fallbackThreshold = 160
): RenderedLabelResult {
  const resolved = resolveLabelItem(item, templates, fallbackCtx);
  const totalW = computeLabelWidthPx(
    resolved.freeObjects,
    resolved.widthMode,
    resolved.fixedWidthPx,
    heightPx,
    resolved.border,
    fallbackThreshold,
    resolved.autoPadPx,
    resolved.borderThicknessPx,
    resolved.borderStyle
  );

  const out = document.createElement('canvas');
  out.width = totalW;
  out.height = heightPx;
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, totalW, heightPx);

  const framePad = getFramePadPx(resolved.border, resolved.borderThicknessPx, resolved.borderStyle);
  const innerW = Math.max(4, totalW - framePad * 2);
  const innerH = Math.max(8, heightPx - framePad * 2);

  const boxes: RenderedObjectBox[] = [];

  for (const obj of resolved.freeObjects) {
    if (!obj.visible) continue;
    const src = renderObjectBaseBitmap(obj, innerH, fallbackThreshold);
    if (!src) continue;

    const cx = framePad + (obj.xPct / 100) * innerW;
    const cy = framePad + (obj.yPct / 100) * innerH;

    const bounds = compositeObjectOntoLabel(
      ctx,
      totalW,
      heightPx,
      src,
      cx,
      cy,
      obj.scaleX || 100,
      obj.scaleY || 100,
      obj.angle || 0,
      obj.blendMode || 'normal'
    );

    boxes.push({
      objectId: obj.id,
      groupId: obj.groupId || null,
      kind: obj.kind,
      x: bounds.x,
      y: bounds.y,
      w: bounds.w,
      h: bounds.h,
      cx,
      cy,
      scaledW: bounds.scaledW,
      scaledH: bounds.scaledH,
      angle: obj.angle || 0,
    });
  }

  if (resolved.border) {
    drawLabelFrameBorder(ctx, totalW, heightPx, resolved.borderThicknessPx, resolved.borderStyle);
  }

  return { canvas: out, boxes, widthPx: totalW, heightPx };
}

/**
 * Computes a tight content-aware fixed width and re-anchors all object xPct
 * values so every object keeps its exact relative pixel spacing with symmetric
 * left/right padding (`autoPadPx`).
 */
export function computeAutoFitLabel(
  item: LabelStripItem,
  heightPx: number,
  templates: Record<string, LinkedTemplate>,
  fallbackCtx?: VariableContext,
  fallbackThreshold = 160
): { widthPx: number; freeObjects: FreeObject[] } {
  const resolved = resolveLabelItem(item, templates, fallbackCtx);
  const rendered = renderFreeObjectsToCanvas(item, heightPx, templates, fallbackCtx, fallbackThreshold);
  const tpl = item.templateId ? templates[item.templateId] : undefined;
  const rawObjects = tpl ? tpl.freeObjects : item.freeObjects;
  const framePad = getFramePadPx(resolved.border, resolved.borderThicknessPx, resolved.borderStyle);
  const pad = Math.max(0, Math.min(60, Math.round(resolved.autoPadPx ?? 8)));

  if (!rendered.boxes.length) {
    const emptyW = Math.max(64, Math.round(heightPx * 1.8)) + framePad * 2;
    return { widthPx: emptyW, freeObjects: rawObjects };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  for (const b of rendered.boxes) {
    if (b.x < minX) minX = b.x;
    if (b.x + b.w > maxX) maxX = b.x + b.w;
  }

  const contentSpan = Math.max(8, maxX - minX);
  const newInnerW = Math.max(24, Math.min(1800, Math.ceil(contentSpan + pad * 2)));
  const newTotalW = Math.max(32, Math.min(2000, newInnerW + framePad * 2));
  const oldInnerW = Math.max(4, rendered.widthPx - framePad * 2);

  const updatedObjects = rawObjects.map((obj) => {
    const oldCx = framePad + ((obj.xPct ?? 50) / 100) * oldInnerW;
    const newCx = framePad + pad + (oldCx - minX);
    const nextXPct = ((newCx - framePad) / newInnerW) * 100;
    return {
      ...obj,
      xPct: Number(Math.max(-25, Math.min(125, nextXPct)).toFixed(2)),
    };
  });

  return { widthPx: newTotalW, freeObjects: updatedObjects };
}

export function renderSpacerCanvas(item: SpacerStripItem, heightPx: number): HTMLCanvasElement {
  const w = Math.max(1, Math.min(300, Math.round(item.widthPx || 1)));
  const out = document.createElement('canvas');
  out.width = w;
  out.height = heightPx;
  const octx = out.getContext('2d')!;
  octx.fillStyle = '#ffffff';
  octx.fillRect(0, 0, w, heightPx);

  const hasMark = item.cutMark !== false && item.cutStyle && item.cutStyle !== 'blank';
  if (hasMark) {
    const cx = Math.floor(w / 2);
    octx.fillStyle = '#000000';
    if (item.cutStyle === 'solid') {
      octx.fillRect(cx, 0, 1, heightPx);
    } else if (item.cutStyle === 'dashed') {
      for (let y = 0; y < heightPx; y++) {
        if (y % 4 < 2) octx.fillRect(cx, y, 1, 1);
      }
    } else if (item.cutStyle === 'ticks') {
      const len = Math.max(4, Math.min(10, Math.round(heightPx * 0.16)));
      octx.fillRect(cx, 0, 1, len);
      octx.fillRect(cx, heightPx - len, 1, len);
    } else if (item.cutStyle === 'dot') {
      const cy = Math.floor(heightPx / 2);
      octx.fillRect(cx, Math.max(0, cy - 1), 1, 3);
    }
  }
  return out;
}

export function renderStripItemCanvas(
  item: StripItem,
  heightPx: number,
  templates: Record<string, LinkedTemplate>,
  fallbackCtx?: VariableContext,
  fallbackThreshold = 160
): HTMLCanvasElement {
  if (item.type === 'spacer') return renderSpacerCanvas(item, heightPx);
  return renderFreeObjectsToCanvas(item, heightPx, templates, fallbackCtx, fallbackThreshold).canvas;
}

export interface StripHitBox {
  itemIndex: number;
  itemId: string;
  type: StripItem['type'];
  x0: number;
  x1: number;
}

export function buildContentStripBitmap(
  items: StripItem[],
  tapeWidth: TapeWidthKey,
  templates: Record<string, LinkedTemplate>,
  fallbackCtx?: VariableContext,
  fallbackThreshold = 160
): {
  contentCanvas: HTMLCanvasElement;
  contentW: number;
  heightPx: number;
  boxes: StripHitBox[];
} {
  const { heightPx } = getTapeSpecs(tapeWidth);
  const parts: Array<{ itemIndex: number; itemId: string; type: StripItem['type']; canvas: HTMLCanvasElement }> = [];

  items.forEach((item, itemIndex) => {
    const c = renderStripItemCanvas(item, heightPx, templates, fallbackCtx, fallbackThreshold);
    const reps = item.type === 'spacer' ? 1 : Math.max(1, item.copies || 1);
    for (let r = 0; r < reps; r++) {
      parts.push({ itemIndex, itemId: item.id, type: item.type, canvas: c });
    }
  });

  const contentW = parts.reduce((s, p) => s + p.canvas.width, 0);
  const contentCanvas = document.createElement('canvas');
  contentCanvas.width = Math.max(1, contentW);
  contentCanvas.height = heightPx;
  const cctx = contentCanvas.getContext('2d', { willReadFrequently: true })!;
  cctx.fillStyle = '#ffffff';
  cctx.fillRect(0, 0, contentCanvas.width, heightPx);

  const boxes: StripHitBox[] = [];
  let x = 0;
  for (const p of parts) {
    cctx.drawImage(p.canvas, x, 0);
    boxes.push({ itemIndex: p.itemIndex, itemId: p.itemId, type: p.type, x0: x, x1: x + p.canvas.width });
    x += p.canvas.width;
  }

  return { contentCanvas, contentW, heightPx, boxes };
}

/**
 * Computes combined bounding box for a set of selected/grouped RenderedObjectBoxes.
 */
export function getCombinedBoundingBox(boxes: RenderedObjectBox[]): {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
} | null {
  if (!boxes.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const b of boxes) {
    if (b.x < minX) minX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.x + b.w > maxX) maxX = b.x + b.w;
    if (b.y + b.h > maxY) maxY = b.y + b.h;
  }
  const w = Math.max(2, maxX - minX);
  const h = Math.max(2, maxY - minY);
  return { x: minX, y: minY, w, h, cx: minX + w / 2, cy: minY + h / 2 };
}

/**
 * Snap-to-Grid + Label Margins/Center + Sibling Object Edge magnetic snapping.
 * Returns snapped delta (dx, dy) in label pixel space plus active visual guide lines.
 */
export function computeSnappedDelta(
  rawDx: number,
  rawDy: number,
  movingBox: { x: number; y: number; w: number; h: number },
  siblingBoxes: RenderedObjectBox[],
  labelW: number,
  labelH: number,
  gridSizePx: number,
  snapEnabled: boolean,
  border: boolean,
  borderThicknessPx = 1,
  borderStyle: BorderStyle = 'solid'
): { dx: number; dy: number; guides: SnapGuide[] } {
  if (!snapEnabled) return { dx: rawDx, dy: rawDy, guides: [] };

  const threshold = Math.min(3.5, Math.max(1.5, gridSizePx * 0.45));
  const framePad = getFramePadPx(border, borderThicknessPx, borderStyle);

  // Candidate edges/center of moving box after applying raw delta
  const mLeft = movingBox.x + rawDx;
  const mRight = mLeft + movingBox.w;
  const mCenterX = mLeft + movingBox.w / 2;

  const mTop = movingBox.y + rawDy;
  const mBottom = mTop + movingBox.h;
  const mCenterY = mTop + movingBox.h / 2;

  // Collect vertical targets (margins, center, sibling edges)
  const vTargets: Array<{ pos: number; kind: SnapGuide['kind'] }> = [
    { pos: framePad, kind: 'margin' },
    { pos: labelW - framePad, kind: 'margin' },
    { pos: labelW / 2, kind: 'center' },
  ];
  const hTargets: Array<{ pos: number; kind: SnapGuide['kind'] }> = [
    { pos: framePad, kind: 'margin' },
    { pos: labelH - framePad, kind: 'margin' },
    { pos: labelH / 2, kind: 'center' },
  ];

  for (const s of siblingBoxes) {
    vTargets.push(
      { pos: s.x, kind: 'object' },
      { pos: s.x + s.w, kind: 'object' },
      { pos: s.x + s.w / 2, kind: 'object' }
    );
    hTargets.push(
      { pos: s.y, kind: 'object' },
      { pos: s.y + s.h, kind: 'object' },
      { pos: s.y + s.h / 2, kind: 'object' }
    );
  }

  // Also add nearest grid intersections to left, center, right
  const step = Math.max(1, gridSizePx);
  for (const probe of [mLeft, mCenterX, mRight]) {
    vTargets.push({ pos: Math.round(probe / step) * step, kind: 'grid' });
  }
  for (const probe of [mTop, mCenterY, mBottom]) {
    hTargets.push({ pos: Math.round(probe / step) * step, kind: 'grid' });
  }

  let bestAdjX = 0;
  let bestDistX = threshold + 0.001;
  let bestGuideX: SnapGuide | null = null;

  for (const probe of [mLeft, mCenterX, mRight]) {
    for (const tgt of vTargets) {
      const dist = Math.abs(tgt.pos - probe);
      // Slight priority for margin/center/object over generic grid
      const priorityBias = tgt.kind === 'grid' ? 0.35 : 0;
      if (dist + priorityBias < bestDistX) {
        bestDistX = dist + priorityBias;
        bestAdjX = tgt.pos - probe;
        bestGuideX = { orientation: 'v', posPx: tgt.pos, kind: tgt.kind };
      }
    }
  }

  let bestAdjY = 0;
  let bestDistY = threshold + 0.001;
  let bestGuideY: SnapGuide | null = null;

  for (const probe of [mTop, mCenterY, mBottom]) {
    for (const tgt of hTargets) {
      const dist = Math.abs(tgt.pos - probe);
      const priorityBias = tgt.kind === 'grid' ? 0.35 : 0;
      if (dist + priorityBias < bestDistY) {
        bestDistY = dist + priorityBias;
        bestAdjY = tgt.pos - probe;
        bestGuideY = { orientation: 'h', posPx: tgt.pos, kind: tgt.kind };
      }
    }
  }

  const guides: SnapGuide[] = [];
  if (bestGuideX) guides.push(bestGuideX);
  if (bestGuideY) guides.push(bestGuideY);

  return {
    dx: rawDx + bestAdjX,
    dy: rawDy + bestAdjY,
    guides,
  };
}

/**
 * Applies proportional group scaling to all selected/grouped FreeObjects around an anchor point,
 * preserving relative positions and proportional scales.
 */
export function applyProportionalGroupScale(
  objects: FreeObject[],
  selectedIds: Set<string>,
  anchorXPct: number,
  anchorYPct: number,
  kx: number,
  ky: number
): FreeObject[] {
  const safeKx = Math.max(0.15, Math.min(4, kx));
  const safeKy = Math.max(0.15, Math.min(4, ky));

  return objects.map((obj) => {
    if (!selectedIds.has(obj.id)) return obj;
    const nextX = obj.lockX ? obj.xPct : anchorXPct + (obj.xPct - anchorXPct) * safeKx;
    const nextY = obj.lockY ? obj.yPct : anchorYPct + (obj.yPct - anchorYPct) * safeKy;
    const nextScaleX = Math.max(10, Math.min(400, Math.round((obj.scaleX || 100) * safeKx)));
    const nextScaleY = Math.max(10, Math.min(400, Math.round((obj.scaleY || 100) * safeKy)));
    return {
      ...obj,
      xPct: Number(Math.max(-25, Math.min(125, nextX)).toFixed(2)),
      yPct: Number(Math.max(-25, Math.min(125, nextY)).toFixed(2)),
      scaleX: nextScaleX,
      scaleY: nextScaleY,
    };
  });
}
