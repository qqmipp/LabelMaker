import type { ShapeCategory, ShapePresetId } from '../types';

export interface ShapeCatalogEntry {
  id: ShapePresetId;
  name: string;
  category: ShapeCategory;
  tags: string[];
  aspectRatio: number; // width / height
  defaultStrokePx: number;
  supportsFill: boolean;
  defaultFilled: boolean;
  defaultBasePct: number;
}

export const SHAPE_CATEGORIES: Array<{ id: ShapeCategory; label: string }> = [
  { id: 'borders', label: 'Borders & Frames' },
  { id: 'lines', label: 'Lines & Dividers' },
  { id: 'arrows', label: 'Arrows' },
  { id: 'safety', label: 'Safety & Tech' },
  { id: 'plant', label: 'Plant & Garden' },
  { id: 'organization', label: 'Organization' },
];

export const SHAPES_CATALOG: ShapeCatalogEntry[] = [
  // Borders & Frames
  { id: 'rect_frame', name: 'Rectangle Frame', category: 'borders', tags: ['border', 'box', 'frame', 'outline'], aspectRatio: 2.6, defaultStrokePx: 2, supportsFill: true, defaultFilled: false, defaultBasePct: 86 },
  { id: 'rounded_frame', name: 'Rounded Frame', category: 'borders', tags: ['border', 'rounded', 'box', 'frame'], aspectRatio: 2.6, defaultStrokePx: 2, supportsFill: true, defaultFilled: false, defaultBasePct: 86 },
  { id: 'dashed_frame', name: 'Dashed Frame', category: 'borders', tags: ['border', 'dashed', 'cut', 'frame'], aspectRatio: 2.6, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 86 },
  { id: 'double_frame', name: 'Double Frame', category: 'borders', tags: ['border', 'double', 'formal', 'frame'], aspectRatio: 2.6, defaultStrokePx: 1, supportsFill: false, defaultFilled: false, defaultBasePct: 88 },
  { id: 'corner_brackets', name: 'Corner Brackets', category: 'borders', tags: ['border', 'corners', 'crop', 'frame'], aspectRatio: 2.6, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 88 },
  { id: 'pill_badge', name: 'Pill Badge', category: 'borders', tags: ['badge', 'capsule', 'pill', 'tag', 'xor'], aspectRatio: 2.4, defaultStrokePx: 2, supportsFill: true, defaultFilled: true, defaultBasePct: 78 },
  { id: 'solid_rect', name: 'Solid Block', category: 'borders', tags: ['bar', 'block', 'banner', 'invert', 'xor', 'rectangle'], aspectRatio: 2.8, defaultStrokePx: 2, supportsFill: true, defaultFilled: true, defaultBasePct: 75 },

  // Lines & Dividers
  { id: 'line_solid', name: 'Solid Line', category: 'lines', tags: ['line', 'divider', 'rule', 'separator'], aspectRatio: 6.0, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 26 },
  { id: 'line_dashed', name: 'Dashed Line', category: 'lines', tags: ['line', 'dashed', 'divider', 'cut'], aspectRatio: 6.0, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 26 },
  { id: 'line_dotted', name: 'Dotted Line', category: 'lines', tags: ['line', 'dotted', 'divider'], aspectRatio: 6.0, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 26 },
  { id: 'line_double', name: 'Double Line', category: 'lines', tags: ['line', 'double', 'divider', 'rule'], aspectRatio: 6.0, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 30 },

  // Arrows
  { id: 'arrow_right', name: 'Arrow Right', category: 'arrows', tags: ['arrow', 'right', 'direction', 'next'], aspectRatio: 2.0, defaultStrokePx: 2, supportsFill: true, defaultFilled: false, defaultBasePct: 60 },
  { id: 'arrow_left', name: 'Arrow Left', category: 'arrows', tags: ['arrow', 'left', 'direction', 'back'], aspectRatio: 2.0, defaultStrokePx: 2, supportsFill: true, defaultFilled: false, defaultBasePct: 60 },
  { id: 'arrow_up', name: 'Arrow Up', category: 'arrows', tags: ['arrow', 'up', 'this side up', 'top'], aspectRatio: 0.9, defaultStrokePx: 2, supportsFill: true, defaultFilled: false, defaultBasePct: 72 },
  { id: 'arrow_down', name: 'Arrow Down', category: 'arrows', tags: ['arrow', 'down', 'below'], aspectRatio: 0.9, defaultStrokePx: 2, supportsFill: true, defaultFilled: false, defaultBasePct: 72 },
  { id: 'arrow_both', name: 'Bidirectional Arrow', category: 'arrows', tags: ['arrow', 'both', 'double', 'left-right', 'width', 'bidirectional'], aspectRatio: 2.3, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 56 },
  { id: 'chevron_right', name: 'Chevron Right', category: 'arrows', tags: ['chevron', 'arrow', 'pointer', 'next'], aspectRatio: 1.0, defaultStrokePx: 3, supportsFill: false, defaultFilled: false, defaultBasePct: 64 },
  { id: 'arrow_turn_right', name: 'Up-Right Turn Arrow', category: 'arrows', tags: ['arrow', 'turn', 'route', 'corner', 'right'], aspectRatio: 1.3, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 68 },

  // Safety & Electrical Symbols
  { id: 'sym_bolt', name: 'High Voltage', category: 'safety', tags: ['bolt', 'lightning', 'electric', 'voltage', 'power', 'danger'], aspectRatio: 0.9, defaultStrokePx: 2, supportsFill: true, defaultFilled: true, defaultBasePct: 78 },
  { id: 'sym_warning', name: 'Warning Triangle', category: 'safety', tags: ['warning', 'caution', 'alert', 'hazard', 'exclamation', 'iso'], aspectRatio: 1.1, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 78 },
  { id: 'sym_flame', name: 'Flame / Hot', category: 'safety', tags: ['fire', 'flame', 'flammable', 'hot', 'heat', 'spicy'], aspectRatio: 0.9, defaultStrokePx: 2, supportsFill: true, defaultFilled: true, defaultBasePct: 78 },
  { id: 'sym_fragile', name: 'Fragile Glass', category: 'safety', tags: ['fragile', 'glass', 'handle with care', 'shipping'], aspectRatio: 0.85, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 80 },
  { id: 'sym_prohibited', name: 'Prohibited / No', category: 'safety', tags: ['no', 'ban', 'prohibited', 'stop', 'forbidden', 'iso'], aspectRatio: 1.0, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 78 },
  { id: 'sym_earth', name: 'Earth Ground', category: 'safety', tags: ['ground', 'earth', 'gnd', 'electrical', 'iec 5017'], aspectRatio: 1.0, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 76 },
  { id: 'sym_power', name: 'Standby', category: 'safety', tags: ['standby', 'power', 'sleep', 'iec 5009', 'button', 'switch'], aspectRatio: 1.0, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 76 },
  { id: 'sym_power_on_off', name: 'Power On/Off', category: 'safety', tags: ['power', 'on/off', 'on', 'off', 'toggle', 'iec 5010', 'switch', 'button'], aspectRatio: 1.0, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 76 },
  { id: 'sym_power_on', name: 'Power On (I)', category: 'safety', tags: ['power', 'on', 'start', 'iec 5007', 'line', 'switch'], aspectRatio: 0.55, defaultStrokePx: 3, supportsFill: false, defaultFilled: false, defaultBasePct: 74 },
  { id: 'sym_power_off', name: 'Power Off (O)', category: 'safety', tags: ['power', 'off', 'stop', 'iec 5008', 'circle', 'switch'], aspectRatio: 1.0, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 74 },
  { id: 'sym_power_io', name: 'Power I / O', category: 'safety', tags: ['power', 'on/off', 'rocker', 'i/o', 'switch', 'mains'], aspectRatio: 1.55, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 70 },
  { id: 'sym_recycle', name: 'Recycle Arrows', category: 'safety', tags: ['recycle', 'circular', 'eco', 'bin', 'waste'], aspectRatio: 1.05, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 78 },
  { id: 'sym_lock', name: 'Padlock Locked', category: 'safety', tags: ['lock', 'locked', 'secure', 'private', 'padlock'], aspectRatio: 0.9, defaultStrokePx: 2, supportsFill: true, defaultFilled: false, defaultBasePct: 78 },
  { id: 'sym_unlock', name: 'Padlock Unlocked', category: 'safety', tags: ['unlock', 'unlocked', 'open', 'padlock'], aspectRatio: 0.95, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 78 },

  // Plant & Garden Symbols
  { id: 'sym_leaf', name: 'Plant Leaf', category: 'plant', tags: ['plant', 'leaf', 'garden', 'herb', 'organic'], aspectRatio: 1.0, defaultStrokePx: 2, supportsFill: true, defaultFilled: false, defaultBasePct: 78 },
  { id: 'sym_sun', name: 'Full Sun', category: 'plant', tags: ['sun', 'light', 'bright', 'plant', 'garden'], aspectRatio: 1.0, defaultStrokePx: 2, supportsFill: true, defaultFilled: false, defaultBasePct: 78 },
  { id: 'sym_half_sun', name: 'Partial Shade', category: 'plant', tags: ['shade', 'half sun', 'partial sun', 'plant', 'garden'], aspectRatio: 1.0, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 78 },
  { id: 'sym_water', name: 'Water Drop', category: 'plant', tags: ['water', 'drop', 'moisture', 'plant', 'irrigation'], aspectRatio: 0.82, defaultStrokePx: 2, supportsFill: true, defaultFilled: false, defaultBasePct: 78 },
  { id: 'sym_scissors', name: 'Scissors / Cut', category: 'plant', tags: ['scissors', 'cut', 'prune', 'trim'], aspectRatio: 1.15, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 76 },
  { id: 'sym_temp', name: 'Thermometer', category: 'plant', tags: ['temp', 'temperature', 'climate', 'cold', 'warm'], aspectRatio: 0.65, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 82 },
  { id: 'sym_flower', name: 'Flower', category: 'plant', tags: ['flower', 'bloom', 'garden', 'seed'], aspectRatio: 1.0, defaultStrokePx: 2, supportsFill: true, defaultFilled: false, defaultBasePct: 78 },

  // Organization & Tech Symbols
  { id: 'sym_check', name: 'Checkmark', category: 'organization', tags: ['check', 'ok', 'done', 'verified', 'pass'], aspectRatio: 1.1, defaultStrokePx: 3, supportsFill: false, defaultFilled: false, defaultBasePct: 72 },
  { id: 'sym_cross', name: 'Cross / X', category: 'organization', tags: ['cross', 'x', 'fail', 'cancel', 'no'], aspectRatio: 1.0, defaultStrokePx: 3, supportsFill: false, defaultFilled: false, defaultBasePct: 70 },
  { id: 'sym_star', name: 'Star', category: 'organization', tags: ['star', 'favorite', 'priority', 'rating'], aspectRatio: 1.05, defaultStrokePx: 2, supportsFill: true, defaultFilled: true, defaultBasePct: 78 },
  { id: 'sym_heart', name: 'Heart', category: 'organization', tags: ['heart', 'love', 'favorite', 'gift'], aspectRatio: 1.05, defaultStrokePx: 2, supportsFill: true, defaultFilled: true, defaultBasePct: 76 },
  { id: 'sym_home', name: 'House / Home', category: 'organization', tags: ['home', 'house', 'room', 'storage'], aspectRatio: 1.05, defaultStrokePx: 2, supportsFill: true, defaultFilled: false, defaultBasePct: 78 },
  { id: 'sym_wrench', name: 'Wrench / Tool', category: 'organization', tags: ['tool', 'wrench', 'spanner', 'repair', 'workshop', 'maintenance'], aspectRatio: 1.0, defaultStrokePx: 2, supportsFill: true, defaultFilled: true, defaultBasePct: 78 },
  { id: 'sym_box', name: 'Shipping Box', category: 'organization', tags: ['box', 'cube', 'package', 'bin', 'inventory', 'storage'], aspectRatio: 1.0, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 78 },
  { id: 'sym_plug', name: 'Power Plug', category: 'organization', tags: ['plug', 'ac', 'cable', 'cord', 'power', 'wire'], aspectRatio: 0.9, defaultStrokePx: 2, supportsFill: true, defaultFilled: false, defaultBasePct: 78 },
  { id: 'sym_wifi', name: 'Wi-Fi Signal', category: 'organization', tags: ['wifi', 'network', 'router', 'wireless'], aspectRatio: 1.2, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 72 },
  { id: 'sym_usb', name: 'USB Symbol', category: 'organization', tags: ['usb', 'cable', 'port', 'dongle', 'data'], aspectRatio: 1.35, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 72 },
  { id: 'sym_folder', name: 'Folder', category: 'organization', tags: ['folder', 'archive', 'file', 'binder', 'office'], aspectRatio: 1.2, defaultStrokePx: 2, supportsFill: true, defaultFilled: false, defaultBasePct: 74 },
  { id: 'sym_clock', name: 'Clock', category: 'organization', tags: ['clock', 'time', 'date', 'expiry'], aspectRatio: 1.0, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 78 },
  { id: 'sym_phone', name: 'Telephone Handset', category: 'organization', tags: ['phone', 'telephone', 'call', 'contact', 'support'], aspectRatio: 0.95, defaultStrokePx: 2, supportsFill: true, defaultFilled: true, defaultBasePct: 76 },
  { id: 'sym_mail', name: 'Envelope / Mail', category: 'organization', tags: ['mail', 'email', 'envelope', 'letter'], aspectRatio: 1.35, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 70 },
  { id: 'sym_info', name: 'Information (i)', category: 'organization', tags: ['info', 'information', 'help', 'note', 'details'], aspectRatio: 1.0, defaultStrokePx: 2, supportsFill: false, defaultFilled: false, defaultBasePct: 78 },
  { id: 'sym_tag', name: 'ID / Price Tag', category: 'organization', tags: ['tag', 'label', 'price', 'asset', 'id'], aspectRatio: 1.25, defaultStrokePx: 2, supportsFill: true, defaultFilled: false, defaultBasePct: 76 },
];

export const QUICK_SHAPE_IDS: ShapePresetId[] = [
  'rect_frame',
  'rounded_frame',
  'dashed_frame',
  'pill_badge',
  'line_solid',
  'line_dashed',
  'arrow_right',
  'arrow_both',
  'sym_warning',
  'sym_bolt',
  'sym_power_on_off',
  'sym_power',
  'sym_leaf',
  'sym_water',
  'sym_sun',
  'sym_check',
  'sym_star',
  'sym_plug',
];

export function getShapeCatalogEntry(id?: ShapePresetId): ShapeCatalogEntry {
  return SHAPES_CATALOG.find((s) => s.id === id) || SHAPES_CATALOG[0];
}

const shapeBitmapCache = new Map<string, HTMLCanvasElement>();

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Renders any built-in border, line, arrow, or thermal symbol into a crisp
 * 1-bit monochrome (#000000 on #FFFFFF) canvas.
 */
export function renderShapeBitmap(
  shapeId: ShapePresetId,
  targetH: number,
  strokeWidthPx = 2,
  filled = false
): HTMLCanvasElement {
  const entry = getShapeCatalogEntry(shapeId);
  const safeH = Math.max(8, Math.min(256, Math.round(targetH)));
  const safeW = Math.max(8, Math.min(600, Math.round(safeH * entry.aspectRatio)));
  const sw = Math.max(1, Math.min(12, Math.round(strokeWidthPx || entry.defaultStrokePx)));
  const cacheKey = `${shapeId}|${safeW}x${safeH}|${sw}|${filled ? 1 : 0}`;
  const cached = shapeBitmapCache.get(cacheKey);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = safeW;
  c.height = safeH;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.clearRect(0, 0, safeW, safeH);

  ctx.strokeStyle = '#000000';
  ctx.fillStyle = '#000000';
  ctx.lineWidth = sw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const pad = Math.max(1, Math.ceil(sw / 2) + 1);
  const ix = pad;
  const iy = pad;
  const iw = Math.max(2, safeW - pad * 2);
  const ih = Math.max(2, safeH - pad * 2);
  const cx = safeW / 2;
  const cy = safeH / 2;
  const u = Math.min(iw, ih); // normalized unit

  switch (shapeId) {
    // ── Borders & Frames ──────────────────────────────────────────────
    case 'rect_frame': {
      ctx.lineCap = 'square';
      ctx.lineJoin = 'miter';
      if (filled) ctx.fillRect(0, 0, safeW, safeH);
      else {
        ctx.fillRect(0, 0, safeW, sw);
        ctx.fillRect(0, safeH - sw, safeW, sw);
        ctx.fillRect(0, 0, sw, safeH);
        ctx.fillRect(safeW - sw, 0, sw, safeH);
      }
      break;
    }
    case 'solid_rect': {
      if (filled) ctx.fillRect(0, 0, safeW, safeH);
      else {
        ctx.fillRect(0, 0, safeW, sw);
        ctx.fillRect(0, safeH - sw, safeW, sw);
        ctx.fillRect(0, 0, sw, safeH);
        ctx.fillRect(safeW - sw, 0, sw, safeH);
      }
      break;
    }
    case 'rounded_frame': {
      const r = Math.max(4, Math.round(ih * 0.22));
      drawRoundedRectPath(ctx, ix, iy, iw, ih, r);
      if (filled) ctx.fill();
      else ctx.stroke();
      break;
    }
    case 'pill_badge': {
      const r = ih / 2;
      drawRoundedRectPath(ctx, ix, iy, iw, ih, r);
      if (filled) ctx.fill();
      else ctx.stroke();
      break;
    }
    case 'dashed_frame': {
      const dash = Math.max(3, sw * 2.5);
      ctx.setLineDash([dash, Math.max(2, Math.round(dash * 0.75))]);
      ctx.lineCap = 'butt';
      ctx.strokeRect(ix, iy, iw, ih);
      ctx.setLineDash([]);
      break;
    }
    case 'double_frame': {
      const gap = Math.max(2, sw + 1);
      ctx.fillRect(0, 0, safeW, sw);
      ctx.fillRect(0, safeH - sw, safeW, sw);
      ctx.fillRect(0, 0, sw, safeH);
      ctx.fillRect(safeW - sw, 0, sw, safeH);
      const o = sw + gap;
      if (safeW > o * 2 + 2 && safeH > o * 2 + 2) {
        ctx.fillRect(o, o, safeW - o * 2, sw);
        ctx.fillRect(o, safeH - o - sw, safeW - o * 2, sw);
        ctx.fillRect(o, o, sw, safeH - o * 2);
        ctx.fillRect(safeW - o - sw, o, sw, safeH - o * 2);
      }
      break;
    }
    case 'corner_brackets': {
      const arm = Math.max(4, Math.round(Math.min(safeW, safeH) * 0.28));
      // TL
      ctx.fillRect(0, 0, arm, sw);
      ctx.fillRect(0, 0, sw, arm);
      // TR
      ctx.fillRect(safeW - arm, 0, arm, sw);
      ctx.fillRect(safeW - sw, 0, sw, arm);
      // BL
      ctx.fillRect(0, safeH - sw, arm, sw);
      ctx.fillRect(0, safeH - arm, sw, arm);
      // BR
      ctx.fillRect(safeW - arm, safeH - sw, arm, sw);
      ctx.fillRect(safeW - sw, safeH - arm, sw, arm);
      break;
    }

    // ── Lines & Dividers ──────────────────────────────────────────────
    case 'line_solid': {
      const y = Math.round(cy - sw / 2);
      ctx.fillRect(0, Math.max(0, y), safeW, sw);
      break;
    }
    case 'line_dashed': {
      const y = Math.round(cy - sw / 2);
      const dash = Math.max(4, sw * 3);
      const gap = Math.max(3, sw * 2);
      for (let x = 0; x < safeW; x += dash + gap) {
        ctx.fillRect(x, Math.max(0, y), Math.min(dash, safeW - x), sw);
      }
      break;
    }
    case 'line_dotted': {
      const y = Math.round(cy - sw / 2);
      const step = Math.max(3, sw * 2 + 1);
      for (let x = 0; x < safeW; x += step) {
        ctx.fillRect(x, Math.max(0, y), Math.min(sw, safeW - x), sw);
      }
      break;
    }
    case 'line_double': {
      const gap = Math.max(2, sw);
      const total = sw * 2 + gap;
      const y0 = Math.max(0, Math.round(cy - total / 2));
      ctx.fillRect(0, y0, safeW, sw);
      ctx.fillRect(0, Math.min(safeH - sw, y0 + sw + gap), safeW, sw);
      break;
    }

    // ── Arrows ────────────────────────────────────────────────────────
    case 'arrow_right': {
      const headW = Math.max(6, Math.round(ih * 0.48));
      if (filled) {
        const shaftH = Math.max(sw + 1, Math.round(ih * 0.34));
        ctx.beginPath();
        ctx.moveTo(ix, cy - shaftH / 2);
        ctx.lineTo(safeW - pad - headW, cy - shaftH / 2);
        ctx.lineTo(safeW - pad - headW, iy);
        ctx.lineTo(safeW - pad, cy);
        ctx.lineTo(safeW - pad - headW, iy + ih);
        ctx.lineTo(safeW - pad - headW, cy + shaftH / 2);
        ctx.lineTo(ix, cy + shaftH / 2);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(ix, cy);
        ctx.lineTo(safeW - pad, cy);
        ctx.moveTo(safeW - pad - headW, iy + ih * 0.14);
        ctx.lineTo(safeW - pad, cy);
        ctx.lineTo(safeW - pad - headW, iy + ih * 0.86);
        ctx.stroke();
      }
      break;
    }
    case 'arrow_left': {
      const headW = Math.max(6, Math.round(ih * 0.48));
      if (filled) {
        const shaftH = Math.max(sw + 1, Math.round(ih * 0.34));
        ctx.beginPath();
        ctx.moveTo(safeW - pad, cy - shaftH / 2);
        ctx.lineTo(ix + headW, cy - shaftH / 2);
        ctx.lineTo(ix + headW, iy);
        ctx.lineTo(ix, cy);
        ctx.lineTo(ix + headW, iy + ih);
        ctx.lineTo(ix + headW, cy + shaftH / 2);
        ctx.lineTo(safeW - pad, cy + shaftH / 2);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(safeW - pad, cy);
        ctx.lineTo(ix, cy);
        ctx.moveTo(ix + headW, iy + ih * 0.14);
        ctx.lineTo(ix, cy);
        ctx.lineTo(ix + headW, iy + ih * 0.86);
        ctx.stroke();
      }
      break;
    }
    case 'arrow_up': {
      const headH = Math.max(6, Math.round(iw * 0.48));
      if (filled) {
        const shaftW = Math.max(sw + 1, Math.round(iw * 0.34));
        ctx.beginPath();
        ctx.moveTo(cx - shaftW / 2, iy + ih);
        ctx.lineTo(cx - shaftW / 2, iy + headH);
        ctx.lineTo(ix, iy + headH);
        ctx.lineTo(cx, iy);
        ctx.lineTo(ix + iw, iy + headH);
        ctx.lineTo(cx + shaftW / 2, iy + headH);
        ctx.lineTo(cx + shaftW / 2, iy + ih);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(cx, iy + ih);
        ctx.lineTo(cx, iy);
        ctx.moveTo(ix + iw * 0.12, iy + headH);
        ctx.lineTo(cx, iy);
        ctx.lineTo(ix + iw * 0.88, iy + headH);
        ctx.stroke();
      }
      break;
    }
    case 'arrow_down': {
      const headH = Math.max(6, Math.round(iw * 0.48));
      if (filled) {
        const shaftW = Math.max(sw + 1, Math.round(iw * 0.34));
        ctx.beginPath();
        ctx.moveTo(cx - shaftW / 2, iy);
        ctx.lineTo(cx - shaftW / 2, iy + ih - headH);
        ctx.lineTo(ix, iy + ih - headH);
        ctx.lineTo(cx, iy + ih);
        ctx.lineTo(ix + iw, iy + ih - headH);
        ctx.lineTo(cx + shaftW / 2, iy + ih - headH);
        ctx.lineTo(cx + shaftW / 2, iy);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(cx, iy);
        ctx.lineTo(cx, iy + ih);
        ctx.moveTo(ix + iw * 0.12, iy + ih - headH);
        ctx.lineTo(cx, iy + ih);
        ctx.lineTo(ix + iw * 0.88, iy + ih - headH);
        ctx.stroke();
      }
      break;
    }
    case 'arrow_both': {
      const headW = Math.max(5, Math.round(ih * 0.4));
      ctx.beginPath();
      ctx.moveTo(ix, cy);
      ctx.lineTo(safeW - pad, cy);
      ctx.moveTo(ix + headW, iy + ih * 0.16);
      ctx.lineTo(ix, cy);
      ctx.lineTo(ix + headW, iy + ih * 0.84);
      ctx.moveTo(safeW - pad - headW, iy + ih * 0.16);
      ctx.lineTo(safeW - pad, cy);
      ctx.lineTo(safeW - pad - headW, iy + ih * 0.84);
      ctx.stroke();
      break;
    }
    case 'chevron_right': {
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.25, iy + ih * 0.1);
      ctx.lineTo(ix + iw * 0.78, cy);
      ctx.lineTo(ix + iw * 0.25, iy + ih * 0.9);
      ctx.stroke();
      break;
    }
    case 'arrow_turn_right': {
      const head = Math.max(5, Math.round(ih * 0.26));
      const topY = iy + ih * 0.34;
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.18, iy + ih * 0.92);
      ctx.lineTo(ix + iw * 0.18, topY);
      ctx.lineTo(ix + iw * 0.9, topY);
      ctx.moveTo(ix + iw * 0.9 - head, topY - head * 0.75);
      ctx.lineTo(ix + iw * 0.9, topY);
      ctx.lineTo(ix + iw * 0.9 - head, topY + head * 0.75);
      ctx.stroke();
      break;
    }

    // ── Safety & Electrical Symbols ───────────────────────────────────
    case 'sym_bolt': {
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.58, iy);
      ctx.lineTo(ix + iw * 0.14, iy + ih * 0.54);
      ctx.lineTo(ix + iw * 0.48, iy + ih * 0.54);
      ctx.lineTo(ix + iw * 0.36, iy + ih);
      ctx.lineTo(ix + iw * 0.88, iy + ih * 0.42);
      ctx.lineTo(ix + iw * 0.54, iy + ih * 0.42);
      ctx.closePath();
      if (filled) ctx.fill();
      else ctx.stroke();
      break;
    }
    case 'sym_warning': {
      ctx.beginPath();
      ctx.moveTo(cx, iy + 1);
      ctx.lineTo(ix + iw - 1, iy + ih - 1);
      ctx.lineTo(ix + 1, iy + ih - 1);
      ctx.closePath();
      ctx.stroke();
      // Exclamation mark
      ctx.beginPath();
      ctx.moveTo(cx, iy + ih * 0.36);
      ctx.lineTo(cx, iy + ih * 0.66);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, iy + ih * 0.81, Math.max(1.2, sw * 0.6), 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'sym_flame': {
      ctx.beginPath();
      ctx.moveTo(cx, iy);
      ctx.bezierCurveTo(ix + iw * 0.88, iy + ih * 0.28, ix + iw, iy + ih * 0.7, cx, iy + ih);
      ctx.bezierCurveTo(ix, iy + ih * 0.7, ix + iw * 0.12, iy + ih * 0.36, cx, iy);
      ctx.closePath();
      if (filled) {
        ctx.fill();
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.moveTo(cx, iy + ih * 0.48);
        ctx.bezierCurveTo(ix + iw * 0.68, iy + ih * 0.65, ix + iw * 0.68, iy + ih * 0.88, cx, iy + ih * 0.92);
        ctx.bezierCurveTo(ix + iw * 0.32, iy + ih * 0.88, ix + iw * 0.32, iy + ih * 0.65, cx, iy + ih * 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.stroke();
      }
      break;
    }
    case 'sym_fragile': {
      // Wine glass with crack
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.18, iy);
      ctx.lineTo(ix + iw * 0.82, iy);
      ctx.lineTo(ix + iw * 0.76, iy + ih * 0.44);
      ctx.quadraticCurveTo(cx, iy + ih * 0.66, ix + iw * 0.24, iy + ih * 0.44);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, iy + ih * 0.56);
      ctx.lineTo(cx, iy + ih * 0.96);
      ctx.moveTo(ix + iw * 0.24, iy + ih * 0.96);
      ctx.lineTo(ix + iw * 0.76, iy + ih * 0.96);
      // Crack
      ctx.moveTo(cx, iy + ih * 0.04);
      ctx.lineTo(cx - iw * 0.1, iy + ih * 0.22);
      ctx.lineTo(cx + iw * 0.08, iy + ih * 0.36);
      ctx.stroke();
      break;
    }
    case 'sym_prohibited': {
      const r = u * 0.46;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      const d = r * 0.7;
      ctx.beginPath();
      ctx.moveTo(cx - d, cy - d);
      ctx.lineTo(cx + d, cy + d);
      ctx.stroke();
      break;
    }
    case 'sym_earth': {
      ctx.beginPath();
      ctx.moveTo(cx, iy);
      ctx.lineTo(cx, iy + ih * 0.52);
      ctx.moveTo(ix + iw * 0.1, iy + ih * 0.52);
      ctx.lineTo(ix + iw * 0.9, iy + ih * 0.52);
      ctx.moveTo(ix + iw * 0.24, iy + ih * 0.74);
      ctx.lineTo(ix + iw * 0.76, iy + ih * 0.74);
      ctx.moveTo(ix + iw * 0.38, iy + ih * 0.94);
      ctx.lineTo(ix + iw * 0.62, iy + ih * 0.94);
      ctx.stroke();
      break;
    }
    case 'sym_power': {
      const r = u * 0.4;
      ctx.beginPath();
      ctx.arc(cx, cy + ih * 0.06, r, -Math.PI * 0.22, Math.PI * 1.22);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, iy + ih * 0.06);
      ctx.lineTo(cx, cy + ih * 0.02);
      ctx.stroke();
      break;
    }
    case 'sym_power_on_off': {
      // IEC 5010: Closed circle with vertical line inside
      const r = u * 0.45;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.54);
      ctx.lineTo(cx, cy + r * 0.54);
      ctx.stroke();
      break;
    }
    case 'sym_power_on': {
      // IEC 5007: Vertical line "I"
      ctx.beginPath();
      ctx.moveTo(cx, iy + ih * 0.08);
      ctx.lineTo(cx, iy + ih * 0.92);
      ctx.stroke();
      break;
    }
    case 'sym_power_off': {
      // IEC 5008: Closed circle "O"
      const r = u * 0.44;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'sym_power_io': {
      // Rocker switch "I / O"
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.16, iy + ih * 0.16);
      ctx.lineTo(ix + iw * 0.16, iy + ih * 0.84);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.34, iy + ih * 0.84);
      ctx.lineTo(ix + iw * 0.52, iy + ih * 0.16);
      ctx.stroke();
      const r = Math.min(ih * 0.34, iw * 0.2);
      ctx.beginPath();
      ctx.arc(ix + iw * 0.77, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'sym_recycle': {
      const r = u * 0.38;
      for (let k = 0; k < 3; k++) {
        const a0 = -Math.PI / 2 + (k * 2 * Math.PI) / 3 + 0.18;
        const a1 = a0 + (2 * Math.PI) / 3 - 0.52;
        ctx.beginPath();
        ctx.arc(cx, cy, r, a0, a1);
        ctx.stroke();
        const ex = cx + Math.cos(a1) * r;
        const ey = cy + Math.sin(a1) * r;
        const head = Math.max(3, u * 0.16);
        const tangent = a1 + Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - Math.cos(tangent - 0.5) * head, ey - Math.sin(tangent - 0.5) * head);
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - Math.cos(tangent + 0.5) * head, ey - Math.sin(tangent + 0.5) * head);
        ctx.stroke();
      }
      break;
    }
    case 'sym_lock': {
      const bodyY = iy + ih * 0.44;
      const bodyH = ih * 0.54;
      const shackleR = iw * 0.26;
      ctx.beginPath();
      ctx.arc(cx, bodyY, shackleR, Math.PI, 0);
      ctx.stroke();
      drawRoundedRectPath(ctx, ix + iw * 0.1, bodyY, iw * 0.8, bodyH, Math.max(2, u * 0.1));
      if (filled) {
        ctx.fill();
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(cx, bodyY + bodyH * 0.45, Math.max(1.5, u * 0.09), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, bodyY + bodyH * 0.48, Math.max(1.4, sw * 0.65), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'sym_unlock': {
      const bodyY = iy + ih * 0.44;
      const bodyH = ih * 0.54;
      const shackleR = iw * 0.24;
      ctx.beginPath();
      ctx.arc(cx + iw * 0.14, bodyY - ih * 0.12, shackleR, Math.PI, -0.2);
      ctx.stroke();
      drawRoundedRectPath(ctx, ix + iw * 0.08, bodyY, iw * 0.76, bodyH, Math.max(2, u * 0.1));
      ctx.stroke();
      break;
    }

    // ── Plant & Garden Symbols ────────────────────────────────────────
    case 'sym_leaf': {
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.12, iy + ih * 0.88);
      ctx.quadraticCurveTo(ix + iw * 0.1, iy + ih * 0.1, ix + iw * 0.9, iy + ih * 0.12);
      ctx.quadraticCurveTo(ix + iw * 0.88, iy + ih * 0.86, ix + iw * 0.12, iy + ih * 0.88);
      ctx.closePath();
      if (filled) {
        ctx.fill();
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = Math.max(1.5, sw * 0.8);
        ctx.beginPath();
        ctx.moveTo(ix + iw * 0.16, iy + ih * 0.84);
        ctx.lineTo(ix + iw * 0.76, iy + ih * 0.26);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ix + iw * 0.06, iy + ih * 0.94);
        ctx.lineTo(ix + iw * 0.72, iy + ih * 0.3);
        ctx.stroke();
      }
      break;
    }
    case 'sym_sun': {
      const r = u * 0.22;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      if (filled) ctx.fill();
      else ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (r + u * 0.09), cy + Math.sin(a) * (r + u * 0.09));
        ctx.lineTo(cx + Math.cos(a) * (u * 0.48), cy + Math.sin(a) * (u * 0.48));
        ctx.stroke();
      }
      break;
    }
    case 'sym_half_sun': {
      const r = u * 0.26;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2);
      ctx.closePath();
      ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (r + u * 0.07), cy + Math.sin(a) * (r + u * 0.07));
        ctx.lineTo(cx + Math.cos(a) * (u * 0.48), cy + Math.sin(a) * (u * 0.48));
        ctx.stroke();
      }
      break;
    }
    case 'sym_water': {
      ctx.beginPath();
      ctx.moveTo(cx, iy + 1);
      ctx.bezierCurveTo(ix + iw * 0.96, iy + ih * 0.5, ix + iw * 0.96, iy + ih, cx, iy + ih);
      ctx.bezierCurveTo(ix + iw * 0.04, iy + ih, ix + iw * 0.04, iy + ih * 0.5, cx, iy + 1);
      ctx.closePath();
      if (filled) ctx.fill();
      else ctx.stroke();
      break;
    }
    case 'sym_scissors': {
      const r = ih * 0.18;
      ctx.beginPath();
      ctx.arc(ix + iw * 0.22, iy + ih * 0.24, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ix + iw * 0.22, iy + ih * 0.76, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.36, iy + ih * 0.3);
      ctx.lineTo(ix + iw * 0.94, iy + ih * 0.74);
      ctx.moveTo(ix + iw * 0.36, iy + ih * 0.7);
      ctx.lineTo(ix + iw * 0.94, iy + ih * 0.26);
      ctx.stroke();
      break;
    }
    case 'sym_temp': {
      const bulbR = iw * 0.34;
      const bulbY = iy + ih - bulbR - 1;
      const stemW = Math.max(4, iw * 0.36);
      drawRoundedRectPath(ctx, cx - stemW / 2, iy + 1, stemW, bulbY - iy, stemW / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, bulbY, bulbR, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, iy + ih * 0.32);
      ctx.lineTo(cx, bulbY);
      ctx.stroke();
      break;
    }
    case 'sym_flower': {
      const pr = u * 0.18;
      const dist = u * 0.26;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, pr, 0, Math.PI * 2);
        if (filled) ctx.fill();
        else ctx.stroke();
      }
      if (filled) {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(cx, cy, u * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(cx, cy, u * 0.13, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    // ── Organization & Tech Symbols ───────────────────────────────────
    case 'sym_check': {
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.08, iy + ih * 0.54);
      ctx.lineTo(ix + iw * 0.38, iy + ih * 0.86);
      ctx.lineTo(ix + iw * 0.94, iy + ih * 0.16);
      ctx.stroke();
      break;
    }
    case 'sym_cross': {
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.14, iy + ih * 0.14);
      ctx.lineTo(ix + iw * 0.86, iy + ih * 0.86);
      ctx.moveTo(ix + iw * 0.86, iy + ih * 0.14);
      ctx.lineTo(ix + iw * 0.14, iy + ih * 0.86);
      ctx.stroke();
      break;
    }
    case 'sym_star': {
      const outerR = u * 0.48;
      const innerR = outerR * 0.42;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 === 0 ? outerR : innerR;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      if (filled) ctx.fill();
      else ctx.stroke();
      break;
    }
    case 'sym_heart': {
      ctx.beginPath();
      ctx.moveTo(cx, iy + ih * 0.92);
      ctx.bezierCurveTo(ix, iy + ih * 0.56, ix, iy + ih * 0.1, ix + iw * 0.28, iy + ih * 0.1);
      ctx.bezierCurveTo(cx - iw * 0.04, iy + ih * 0.1, cx, iy + ih * 0.28, cx, iy + ih * 0.32);
      ctx.bezierCurveTo(cx, iy + ih * 0.28, cx + iw * 0.04, iy + ih * 0.1, ix + iw * 0.72, iy + ih * 0.1);
      ctx.bezierCurveTo(ix + iw, iy + ih * 0.1, ix + iw, iy + ih * 0.56, cx, iy + ih * 0.92);
      ctx.closePath();
      if (filled) ctx.fill();
      else ctx.stroke();
      break;
    }
    case 'sym_home': {
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.06, iy + ih * 0.48);
      ctx.lineTo(cx, iy + ih * 0.06);
      ctx.lineTo(ix + iw * 0.94, iy + ih * 0.48);
      if (filled) {
        ctx.lineTo(ix + iw * 0.82, iy + ih * 0.48);
        ctx.lineTo(ix + iw * 0.82, iy + ih * 0.94);
        ctx.lineTo(ix + iw * 0.18, iy + ih * 0.94);
        ctx.lineTo(ix + iw * 0.18, iy + ih * 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillRect(cx - iw * 0.12, iy + ih * 0.58, iw * 0.24, ih * 0.36);
        ctx.restore();
      } else {
        ctx.stroke();
        ctx.strokeRect(ix + iw * 0.2, iy + ih * 0.46, iw * 0.6, ih * 0.48);
        ctx.strokeRect(cx - iw * 0.1, iy + ih * 0.64, iw * 0.2, ih * 0.3);
      }
      break;
    }
    case 'sym_wrench': {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-Math.PI / 4);
      const r = u * 0.22;
      const shaftW = Math.max(sw + 1, u * 0.16);
      ctx.fillRect(-shaftW / 2, -u * 0.18, shaftW, u * 0.62);
      ctx.beginPath();
      ctx.arc(0, -u * 0.22, r, Math.PI * 0.25, Math.PI * 1.75);
      ctx.closePath();
      if (filled) ctx.fill();
      else ctx.stroke();
      ctx.restore();
      break;
    }
    case 'sym_box': {
      ctx.beginPath();
      ctx.moveTo(cx, iy + ih * 0.06);
      ctx.lineTo(ix + iw * 0.92, iy + ih * 0.28);
      ctx.lineTo(ix + iw * 0.92, iy + ih * 0.74);
      ctx.lineTo(cx, iy + ih * 0.94);
      ctx.lineTo(ix + iw * 0.08, iy + ih * 0.74);
      ctx.lineTo(ix + iw * 0.08, iy + ih * 0.28);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.08, iy + ih * 0.28);
      ctx.lineTo(cx, iy + ih * 0.48);
      ctx.lineTo(ix + iw * 0.92, iy + ih * 0.28);
      ctx.moveTo(cx, iy + ih * 0.48);
      ctx.lineTo(cx, iy + ih * 0.94);
      ctx.stroke();
      break;
    }
    case 'sym_plug': {
      ctx.beginPath();
      ctx.moveTo(cx - iw * 0.18, iy + ih * 0.04);
      ctx.lineTo(cx - iw * 0.18, iy + ih * 0.34);
      ctx.moveTo(cx + iw * 0.18, iy + ih * 0.04);
      ctx.lineTo(cx + iw * 0.18, iy + ih * 0.34);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.14, iy + ih * 0.34);
      ctx.lineTo(ix + iw * 0.86, iy + ih * 0.34);
      ctx.lineTo(ix + iw * 0.82, iy + ih * 0.56);
      ctx.quadraticCurveTo(cx, iy + ih * 0.78, ix + iw * 0.18, iy + ih * 0.56);
      ctx.closePath();
      if (filled) ctx.fill();
      else ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, iy + ih * 0.68);
      ctx.lineTo(cx, iy + ih * 0.96);
      ctx.stroke();
      break;
    }
    case 'sym_wifi': {
      const baseY = iy + ih * 0.86;
      ctx.beginPath();
      ctx.arc(cx, baseY, Math.max(1.6, sw * 0.8), 0, Math.PI * 2);
      ctx.fill();
      for (const frac of [0.28, 0.52, 0.76]) {
        ctx.beginPath();
        ctx.arc(cx, baseY, ih * frac, -Math.PI * 0.78, -Math.PI * 0.22);
        ctx.stroke();
      }
      break;
    }
    case 'sym_usb': {
      // Horizontal USB trident
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.12, cy);
      ctx.lineTo(ix + iw * 0.88, cy);
      // Right arrowhead
      ctx.moveTo(ix + iw * 0.74, cy - ih * 0.16);
      ctx.lineTo(ix + iw * 0.9, cy);
      ctx.lineTo(ix + iw * 0.74, cy + ih * 0.16);
      // Upper branch (circle)
      ctx.moveTo(ix + iw * 0.34, cy);
      ctx.lineTo(ix + iw * 0.48, iy + ih * 0.24);
      ctx.lineTo(ix + iw * 0.66, iy + ih * 0.24);
      // Lower branch (square)
      ctx.moveTo(ix + iw * 0.46, cy);
      ctx.lineTo(ix + iw * 0.6, iy + ih * 0.76);
      ctx.lineTo(ix + iw * 0.72, iy + ih * 0.76);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ix + iw * 0.12, cy, Math.max(2, ih * 0.12), 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ix + iw * 0.7, iy + ih * 0.24, Math.max(1.8, ih * 0.1), 0, Math.PI * 2);
      ctx.fill();
      const sq = Math.max(3, Math.round(ih * 0.18));
      ctx.fillRect(ix + iw * 0.7, iy + ih * 0.76 - sq / 2, sq, sq);
      break;
    }
    case 'sym_folder': {
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.06, iy + ih * 0.2);
      ctx.lineTo(ix + iw * 0.4, iy + ih * 0.2);
      ctx.lineTo(ix + iw * 0.5, iy + ih * 0.34);
      ctx.lineTo(ix + iw * 0.94, iy + ih * 0.34);
      ctx.lineTo(ix + iw * 0.94, iy + ih * 0.88);
      ctx.lineTo(ix + iw * 0.06, iy + ih * 0.88);
      ctx.closePath();
      if (filled) ctx.fill();
      else ctx.stroke();
      break;
    }
    case 'sym_clock': {
      const r = u * 0.45;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.58);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + r * 0.46, cy + r * 0.24);
      ctx.stroke();
      break;
    }
    case 'sym_phone': {
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.24, iy + ih * 0.12);
      ctx.lineTo(ix + iw * 0.42, iy + ih * 0.32);
      ctx.lineTo(ix + iw * 0.32, iy + ih * 0.44);
      ctx.quadraticCurveTo(ix + iw * 0.44, iy + ih * 0.6, ix + iw * 0.58, iy + ih * 0.68);
      ctx.lineTo(ix + iw * 0.7, iy + ih * 0.58);
      ctx.lineTo(ix + iw * 0.88, iy + ih * 0.76);
      ctx.quadraticCurveTo(ix + iw * 0.76, iy + ih * 0.94, ix + iw * 0.54, iy + ih * 0.88);
      ctx.quadraticCurveTo(ix + iw * 0.14, iy + ih * 0.7, ix + iw * 0.12, iy + ih * 0.34);
      ctx.quadraticCurveTo(ix + iw * 0.12, iy + ih * 0.18, ix + iw * 0.24, iy + ih * 0.12);
      ctx.closePath();
      if (filled) ctx.fill();
      else ctx.stroke();
      break;
    }
    case 'sym_mail': {
      ctx.strokeRect(ix + 1, iy + ih * 0.1, iw - 2, ih * 0.8);
      ctx.beginPath();
      ctx.moveTo(ix + 1, iy + ih * 0.12);
      ctx.lineTo(cx, iy + ih * 0.56);
      ctx.lineTo(ix + iw - 1, iy + ih * 0.12);
      ctx.stroke();
      break;
    }
    case 'sym_info': {
      const r = u * 0.45;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.42, Math.max(1.3, sw * 0.65), 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.12);
      ctx.lineTo(cx, cy + r * 0.52);
      ctx.stroke();
      break;
    }
    case 'sym_tag': {
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.08, cy);
      ctx.lineTo(ix + iw * 0.32, iy + ih * 0.14);
      ctx.lineTo(ix + iw * 0.92, iy + ih * 0.14);
      ctx.lineTo(ix + iw * 0.92, iy + ih * 0.86);
      ctx.lineTo(ix + iw * 0.32, iy + ih * 0.86);
      ctx.closePath();
      if (filled) {
        ctx.fill();
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(ix + iw * 0.34, cy, Math.max(2, ih * 0.1), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ix + iw * 0.34, cy, Math.max(1.5, ih * 0.09), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }

  // Convert transparent + black alpha buffer into pure 1-bit #000000 / #FFFFFF thermal bitmap
  const idata = ctx.getImageData(0, 0, safeW, safeH);
  const d = idata.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = d[i + 3] >= 96 ? 0 : 255;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(idata, 0, 0);

  if (shapeBitmapCache.size >= 256) {
    const oldest = shapeBitmapCache.keys().next().value;
    if (oldest !== undefined) shapeBitmapCache.delete(oldest);
  }
  shapeBitmapCache.set(cacheKey, c);
  return c;
}
