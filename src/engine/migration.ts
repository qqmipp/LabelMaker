import { APP_VERSION } from '../types';
import type {
  AppSettings,
  BlendMode,
  CutStyle,
  EccLevel,
  FreeObject,
  ImageSpec,
  LabelStripItem,
  LinkedTemplate,
  ProjectSnapshot,
  SerializedProjectV130,
  SpacerStripItem,
  StripItem,
  TapeWidthKey,
} from '../types';
import { createDefaultImageSpec, ensureDecodedImageAsync } from './imagePipeline';

let idCounter = 1;
export function genId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${(idCounter++).toString(36)}`;
}

export function createTextObject(overrides: Partial<FreeObject> = {}): FreeObject {
  return {
    id: genId('obj'),
    groupId: null,
    kind: 'text',
    name: overrides.name || 'Text',
    visible: true,
    xPct: 50,
    yPct: 50,
    scaleX: 100,
    scaleY: 100,
    angle: 0,
    blendMode: 'normal',
    text: 'Label Text',
    fontFamily: 'sans',
    fontSize: 'auto',
    bold: true,
    align: 'left',
    ...overrides,
  };
}

export function createQrObject(overrides: Partial<FreeObject> = {}): FreeObject {
  return {
    id: genId('obj'),
    groupId: null,
    kind: 'qr',
    name: overrides.name || 'QR Code',
    visible: true,
    xPct: 16,
    yPct: 50,
    scaleX: 100,
    scaleY: 100,
    angle: 0,
    blendMode: 'normal',
    qrPayload: 'https://example.com',
    ecc: 'M',
    quietZone: 1,
    qrBasePct: 92,
    ...overrides,
  };
}

export function createImageObject(
  imageSpec: ImageSpec,
  overrides: Partial<FreeObject> = {}
): FreeObject {
  return {
    id: genId('obj'),
    groupId: null,
    kind: 'image',
    name: overrides.name || imageSpec.title || 'Image',
    visible: true,
    xPct: 50,
    yPct: 50,
    scaleX: 100,
    scaleY: 100,
    angle: 0,
    blendMode: 'normal',
    imageSpec,
    imgBasePct: 95,
    ...overrides,
  };
}

export function createStarterLabel(
  preset: 'qr_text' | 'text_only' | 'xor_badge' | 'blank' = 'qr_text',
  customWidthPx = 220
): LabelStripItem {
  if (preset === 'text_only') {
    return {
      id: genId('lbl'),
      type: 'label',
      title: 'Text Label',
      copies: 1,
      widthMode: 'fixed',
      fixedWidthPx: customWidthPx,
      border: false,
      templateId: null,
      recordData: null,
      freeObjects: [
        createTextObject({
          name: 'Headline',
          text: 'CABLE A-01',
          xPct: 50,
          yPct: 35,
          fontSize: 20,
          bold: true,
          align: 'center',
        }),
        createTextObject({
          name: 'Subtitle',
          text: '24V DC · Rack 3',
          xPct: 50,
          yPct: 72,
          fontSize: 12,
          bold: false,
          align: 'center',
        }),
      ],
    };
  }

  if (preset === 'xor_badge') {
    return {
      id: genId('lbl'),
      type: 'label',
      title: 'XOR Overlay',
      copies: 1,
      widthMode: 'fixed',
      fixedWidthPx: 220,
      border: true,
      templateId: null,
      recordData: null,
      freeObjects: [
        createQrObject({
          name: 'QR Underlay',
          qrPayload: 'ASSET-2026-001',
          xPct: 22,
          yPct: 50,
          qrBasePct: 90,
        }),
        createTextObject({
          name: 'XOR Tag',
          text: 'INV-01',
          xPct: 55,
          yPct: 50,
          fontSize: 22,
          bold: true,
          align: 'center',
          blendMode: 'xor',
        }),
      ],
    };
  }

  if (preset === 'blank') {
    return {
      id: genId('lbl'),
      type: 'label',
      title: 'Blank Label',
      copies: 1,
      widthMode: 'fixed',
      fixedWidthPx: customWidthPx,
      border: false,
      templateId: null,
      recordData: null,
      freeObjects: [],
    };
  }

  // Default: QR + 2 Text lines
  return {
    id: genId('lbl'),
    type: 'label',
    title: 'QR + Text',
    copies: 1,
    widthMode: 'fixed',
    fixedWidthPx: 220,
    border: false,
    templateId: null,
    recordData: null,
    freeObjects: [
      createQrObject({
        name: 'QR Code',
        qrPayload: 'https://example.com/item-01',
        xPct: 16,
        yPct: 50,
        qrBasePct: 92,
      }),
      createTextObject({
        name: 'Title',
        text: 'ITEM-01',
        xPct: 62,
        yPct: 34,
        fontSize: 18,
        bold: true,
        align: 'left',
      }),
      createTextObject({
        name: 'Detail',
        text: 'Shelf B · Box 4',
        xPct: 62,
        yPct: 70,
        fontSize: 12,
        bold: false,
        align: 'left',
      }),
    ],
  };
}

export function createSpacerItem(
  widthPx = 1,
  cutStyle: CutStyle = 'ticks'
): SpacerStripItem {
  return {
    id: genId('spc'),
    type: 'spacer',
    widthPx: Math.max(1, Math.min(300, Math.round(widthPx))),
    cutMark: cutStyle !== 'blank',
    cutStyle,
  };
}

export function resetObjectTransform(obj: FreeObject): FreeObject {
  return {
    ...obj,
    xPct: 50,
    yPct: 50,
    scaleX: 100,
    scaleY: 100,
    angle: 0,
    blendMode: 'normal',
    visible: true,
  };
}

function parseLegacyFontSize(val: unknown): 'auto' | number {
  if (!val || val === 'auto') return 'auto';
  if (val === 'small') return 10;
  if (val === 'medium') return 14;
  if (val === 'large') return 20;
  const n = parseInt(String(val).replace(/px$/i, ''), 10);
  return Number.isFinite(n) && n >= 6 && n <= 256 ? n : 'auto';
}

interface LegacyLine {
  text?: string;
  showText?: boolean;
  inQr?: boolean;
  fontSize?: unknown;
  bold?: boolean;
  zone?: string;
  overlayBg?: string;
}

interface LegacyBlockLike {
  type?: string;
  title?: string;
  copies?: number;
  widthPx?: number;
  cutMark?: boolean;
  cutStyle?: CutStyle;
  templateId?: string | null;
  recordData?: Record<string, string> | null;
  lines?: LegacyLine[];
  qrSep?: string;
  qrPos?: string;
  qrScale?: number;
  layout?: string;
  ecc?: EccLevel;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
  border?: boolean;
  imageSpec?: Partial<ImageSpec> | null;
  dataUrl?: string;
  threshold?: number;
  autoCrop?: boolean;
  imgPos?: string;
  imgScale?: number;
  // v1.3.0 fields
  widthMode?: 'auto' | 'fixed';
  fixedWidthPx?: number;
  freeObjects?: FreeObject[];
}

function migrateLegacyLayoutToFreeObjects(
  raw: LegacyBlockLike,
  defThreshold: number,
  defAutoCrop: boolean
): { freeObjects: FreeObject[]; fixedWidthPx: number } {
  const objs: FreeObject[] = [];

  if (raw.type === 'img') {
    const origUrl = raw.imageSpec?.origDataUrl || raw.dataUrl || '';
    const spec = createDefaultImageSpec(
      origUrl,
      raw.title || raw.imageSpec?.title || 'Image',
      {
        ...raw.imageSpec,
        threshold: raw.imageSpec?.threshold ?? raw.threshold ?? defThreshold,
        autoTrim: raw.imageSpec?.autoTrim ?? raw.autoCrop ?? defAutoCrop,
      },
      defThreshold,
      defAutoCrop
    );
    objs.push(createImageObject(spec, { name: spec.title, xPct: 50, yPct: 50, imgBasePct: 100 }));
    return { freeObjects: objs, fixedWidthPx: 140 };
  }

  const lines = Array.isArray(raw.lines) ? raw.lines : [];
  const sep = raw.qrSep === '\\n' ? '\n' : raw.qrSep ?? '';
  const qrParts = lines.filter((l) => l.inQr && (l.text || '').trim()).map((l) => (l.text || '').trim());
  const qrPayload = qrParts.join(sep);

  let qrPos = raw.qrPos;
  if (!qrPos) {
    if (raw.layout === 'text_only') qrPos = 'none';
    else if (raw.layout === 'text_qr') qrPos = 'right';
    else if (raw.layout === 'qr_top') qrPos = 'top-center';
    else qrPos = 'left';
  }
  const wantQr = qrPos !== 'none' && qrPayload.length > 0;
  const wantImg = !!(raw.imageSpec?.origDataUrl && raw.imgPos !== 'none');

  if (wantImg && raw.imageSpec?.origDataUrl) {
    const spec = createDefaultImageSpec(
      raw.imageSpec.origDataUrl,
      raw.imageSpec.title || 'Image',
      raw.imageSpec,
      defThreshold,
      defAutoCrop
    );
    const imgPos = raw.imgPos || 'left';
    const xPct = imgPos.includes('right') ? 84 : 16;
    const yPct = imgPos.includes('top') ? 32 : 50;
    objs.push(
      createImageObject(spec, {
        name: spec.title,
        xPct,
        yPct,
        imgBasePct: raw.imgScale || 90,
      })
    );
  }

  if (wantQr) {
    const xPct =
      qrPos === 'right' || qrPos === 'top-right'
        ? 84
        : qrPos === 'top-center'
          ? 50
          : 16;
    const yPct = qrPos.startsWith('top') ? 34 : 50;
    objs.push(
      createQrObject({
        name: 'QR Code',
        qrPayload,
        ecc: raw.ecc || 'M',
        quietZone: 1,
        qrBasePct: raw.qrScale || 92,
        xPct,
        yPct,
      })
    );
  }

  const textLines = lines.filter((l) => l.showText !== false && (l.text || '').trim());
  const beside = textLines.filter((l) => !l.zone || l.zone === 'beside');
  const above = textLines.filter((l) => l.zone === 'above');
  const below = textLines.filter((l) => l.zone === 'below');
  const overlay = textLines.filter((l) => l.zone === 'overlay');

  const besideX =
    wantQr && (qrPos === 'left' || qrPos === 'top-left')
      ? 60
      : wantQr && (qrPos === 'right' || qrPos === 'top-right')
        ? 40
        : 50;

  beside.forEach((ln, i) => {
    const yPct = beside.length === 1 ? 50 : 25 + (i / (beside.length - 1)) * 50;
    objs.push(
      createTextObject({
        name: `Text ${i + 1}`,
        text: ln.text || '',
        fontSize: parseLegacyFontSize(ln.fontSize),
        bold: ln.bold !== undefined ? ln.bold : raw.bold !== false,
        align: raw.align || 'left',
        xPct: besideX,
        yPct: Math.round(yPct),
      })
    );
  });

  above.forEach((ln, i) => {
    objs.push(
      createTextObject({
        name: `Above ${i + 1}`,
        text: ln.text || '',
        fontSize: parseLegacyFontSize(ln.fontSize),
        bold: ln.bold !== undefined ? ln.bold : true,
        align: raw.align || 'center',
        xPct: 50,
        yPct: 16 + i * 16,
      })
    );
  });

  below.forEach((ln, i) => {
    objs.push(
      createTextObject({
        name: `Below ${i + 1}`,
        text: ln.text || '',
        fontSize: parseLegacyFontSize(ln.fontSize),
        bold: ln.bold !== undefined ? ln.bold : false,
        align: raw.align || 'center',
        xPct: 50,
        yPct: 82 - (below.length - 1 - i) * 16,
      })
    );
  });

  overlay.forEach((ln, i) => {
    const blendMode: BlendMode =
      ln.overlayBg === 'black'
        ? 'black_backing'
        : ln.overlayBg === 'clear'
          ? 'normal'
          : 'white_backing';
    objs.push(
      createTextObject({
        name: `Overlay ${i + 1}`,
        text: ln.text || '',
        fontSize: parseLegacyFontSize(ln.fontSize),
        bold: ln.bold !== undefined ? ln.bold : true,
        align: raw.align || 'center',
        xPct: 50,
        yPct: 50 + i * 18,
        blendMode,
      })
    );
  });

  const estW = wantQr && textLines.length ? 220 : textLines.length ? 190 : 88;
  return { freeObjects: objs, fixedWidthPx: estW };
}

function sanitizeFreeObject(raw: Partial<FreeObject>, defThreshold: number, defAutoCrop: boolean): FreeObject {
  const kind = raw.kind === 'qr' || raw.kind === 'image' ? raw.kind : 'text';
  const validBlend: BlendMode[] = ['normal', 'xor', 'invert_self', 'white_backing', 'black_backing'];
  const blendMode = validBlend.includes(raw.blendMode as BlendMode) ? (raw.blendMode as BlendMode) : 'normal';
  return {
    id: raw.id || genId('obj'),
    groupId: raw.groupId || null,
    kind,
    name: raw.name || (kind === 'qr' ? 'QR Code' : kind === 'image' ? 'Image' : 'Text'),
    visible: raw.visible !== false,
    xPct: Number.isFinite(raw.xPct) ? Number(raw.xPct) : 50,
    yPct: Number.isFinite(raw.yPct) ? Number(raw.yPct) : 50,
    scaleX: Number.isFinite(raw.scaleX) ? Math.max(10, Math.min(400, Number(raw.scaleX))) : 100,
    scaleY: Number.isFinite(raw.scaleY) ? Math.max(10, Math.min(400, Number(raw.scaleY))) : 100,
    angle: Number.isFinite(raw.angle) ? Math.max(-180, Math.min(180, Number(raw.angle))) : 0,
    blendMode,
    text: kind === 'text' ? (raw.text ?? '') : undefined,
    fontFamily: kind === 'text' ? (raw.fontFamily || 'sans') : undefined,
    fontSize: kind === 'text' ? (raw.fontSize === 'auto' ? 'auto' : parseLegacyFontSize(raw.fontSize)) : undefined,
    bold: kind === 'text' ? raw.bold !== false : undefined,
    align: kind === 'text' ? (raw.align || 'left') : undefined,
    qrPayload: kind === 'qr' ? (raw.qrPayload ?? '') : undefined,
    ecc: kind === 'qr' ? (raw.ecc || 'M') : undefined,
    quietZone: kind === 'qr' ? Math.max(0, Math.min(3, raw.quietZone ?? 1)) : undefined,
    qrBasePct: kind === 'qr' ? Math.max(25, Math.min(100, raw.qrBasePct ?? 90)) : undefined,
    imageSpec:
      kind === 'image' && raw.imageSpec?.origDataUrl
        ? createDefaultImageSpec(
            raw.imageSpec.origDataUrl,
            raw.imageSpec.title || raw.name || 'Image',
            raw.imageSpec,
            defThreshold,
            defAutoCrop
          )
        : undefined,
    imgBasePct: kind === 'image' ? Math.max(25, Math.min(100, raw.imgBasePct ?? 95)) : undefined,
  };
}

/**
 * Hydrates both v1.3.0 native projects and legacy v1.2.2 projects seamlessly.
 */
export async function hydrateProjectData(
  proj: unknown,
  settings: AppSettings
): Promise<ProjectSnapshot> {
  if (!proj || typeof proj !== 'object') {
    throw new Error('Invalid project file');
  }
  const p = proj as {
    strip?: Partial<ProjectSnapshot['strip']>;
    templates?: Record<string, LegacyBlockLike>;
    items?: LegacyBlockLike[];
  };
  if (!Array.isArray(p.items)) {
    throw new Error('Project file has no items array');
  }

  const validTapes: TapeWidthKey[] = ['6', '9', '12', '19', '19full'];
  const tapeWidth = validTapes.includes(p.strip?.tapeWidth as TapeWidthKey)
    ? (p.strip?.tapeWidth as TapeWidthKey)
    : '12';
  const strip = {
    tapeWidth,
    startMarginPx: Math.max(0, Math.min(300, parseInt(String(p.strip?.startMarginPx ?? 0), 10) || 0)),
    endMarginPx: Math.max(0, Math.min(300, parseInt(String(p.strip?.endMarginPx ?? 81), 10) || 81)),
  };

  const templates: Record<string, LinkedTemplate> = {};
  if (p.templates && typeof p.templates === 'object') {
    for (const [k, rawTpl] of Object.entries(p.templates)) {
      if (Array.isArray(rawTpl.freeObjects)) {
        const objs = rawTpl.freeObjects.map((o) =>
          sanitizeFreeObject(o, settings.defThreshold, settings.defAutoCrop)
        );
        for (const o of objs) {
          if (o.imageSpec?.origDataUrl) await ensureDecodedImageAsync(o.imageSpec.origDataUrl);
        }
        templates[k] = {
          id: k,
          name: (rawTpl as unknown as LinkedTemplate).name || k,
          widthMode: rawTpl.widthMode === 'auto' ? 'auto' : 'fixed',
          fixedWidthPx: rawTpl.fixedWidthPx || 220,
          border: !!rawTpl.border,
          freeObjects: objs,
        };
      } else {
        const migrated = migrateLegacyLayoutToFreeObjects(rawTpl, settings.defThreshold, settings.defAutoCrop);
        for (const o of migrated.freeObjects) {
          if (o.imageSpec?.origDataUrl) await ensureDecodedImageAsync(o.imageSpec.origDataUrl);
        }
        templates[k] = {
          id: k,
          name: `Migrated ${k}`,
          widthMode: 'fixed',
          fixedWidthPx: migrated.fixedWidthPx,
          border: !!rawTpl.border,
          freeObjects: migrated.freeObjects,
        };
      }
    }
  }

  const items: StripItem[] = [];
  for (const raw of p.items) {
    if (raw.type === 'spacer') {
      items.push({
        id: genId('spc'),
        type: 'spacer',
        widthPx: Math.max(1, Math.min(300, parseInt(String(raw.widthPx ?? settings.defSpacerPx), 10) || settings.defSpacerPx)),
        cutMark: raw.cutMark !== false && raw.cutStyle !== 'blank',
        cutStyle: raw.cutStyle || 'dashed',
      });
      continue;
    }

    if (raw.type === 'label' && Array.isArray(raw.freeObjects)) {
      const objs = raw.freeObjects.map((o) =>
        sanitizeFreeObject(o, settings.defThreshold, settings.defAutoCrop)
      );
      for (const o of objs) {
        if (o.imageSpec?.origDataUrl) await ensureDecodedImageAsync(o.imageSpec.origDataUrl);
      }
      items.push({
        id: genId('lbl'),
        type: 'label',
        title: raw.title || 'Label',
        copies: Math.max(1, parseInt(String(raw.copies ?? 1), 10) || 1),
        widthMode: raw.widthMode === 'auto' ? 'auto' : 'fixed',
        fixedWidthPx: Math.max(32, Math.min(2000, raw.fixedWidthPx || 220)),
        border: !!raw.border,
        freeObjects: objs,
        templateId: raw.templateId && templates[raw.templateId] ? raw.templateId : null,
        recordData: raw.recordData ? { ...raw.recordData } : null,
      });
      continue;
    }

    // Legacy v1.2.2 block (img, qr, txt)
    if (raw.templateId && templates[raw.templateId]) {
      items.push({
        id: genId('lbl'),
        type: 'label',
        title: raw.title || 'Linked Label',
        copies: Math.max(1, parseInt(String(raw.copies ?? 1), 10) || 1),
        widthMode: templates[raw.templateId].widthMode,
        fixedWidthPx: templates[raw.templateId].fixedWidthPx,
        border: templates[raw.templateId].border,
        freeObjects: [],
        templateId: raw.templateId,
        recordData: raw.recordData ? { ...raw.recordData } : {},
      });
      continue;
    }

    const migrated = migrateLegacyLayoutToFreeObjects(raw, settings.defThreshold, settings.defAutoCrop);
    for (const o of migrated.freeObjects) {
      if (o.imageSpec?.origDataUrl) await ensureDecodedImageAsync(o.imageSpec.origDataUrl);
    }
    items.push({
      id: genId('lbl'),
      type: 'label',
      title: raw.title || 'Migrated Label',
      copies: Math.max(1, parseInt(String(raw.copies ?? 1), 10) || 1),
      widthMode: raw.type === 'img' ? 'auto' : 'fixed',
      fixedWidthPx: migrated.fixedWidthPx,
      border: !!raw.border,
      freeObjects: migrated.freeObjects,
      templateId: null,
      recordData: raw.recordData ? { ...raw.recordData } : null,
    });
  }

  return { strip, templates, items };
}

export function serializeProjectData(snapshot: ProjectSnapshot): SerializedProjectV130 {
  return {
    app: 'LabelMaker',
    version: APP_VERSION,
    savedAt: new Date().toISOString(),
    strip: { ...snapshot.strip },
    templates: JSON.parse(JSON.stringify(snapshot.templates)),
    items: JSON.parse(JSON.stringify(snapshot.items)),
  };
}
