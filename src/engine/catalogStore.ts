import type {
  BatchDataState,
  CatalogCategory,
  CatalogEntry,
  LabelStripItem,
  LinkedTemplate,
  StripItem,
  StripSettings,
  TapeWidthKey,
  WorkspaceSession,
} from '../types';
import { createQrObject, createStarterLabel, createTextObject, genId } from './migration';
import {
  createDefaultDataSourceConfig,
  sanitizeBatchState,
  stripDataSourceSecrets,
} from './dataSync';

export const STORAGE_SESSIONS_KEY = 'labelmaker_sessions_v131';
export const STORAGE_CATALOG_KEY = 'labelmaker_catalog_v131';

export function createEmptyBatchState(): BatchDataState {
  return {
    rawText: '',
    rawMatrix: [],
    direction: 'rows',
    delimiter: 'auto',
    hasHeader: false,
    headers: [],
    records: [],
    checkedRows: [],
    previewRecordIdx: 0,
    statusMessage: '',
    statusIsError: false,
    sourceConfig: createDefaultDataSourceConfig(),
    printLedger: {},
  };
}

export function createNewSession(
  name: string,
  tapeWidth: TapeWidthKey = '12',
  preset: 'qr_text' | 'text_only' | 'xor_badge' | 'blank' = 'qr_text'
): WorkspaceSession {
  const defaultWidth = tapeWidth === '6' ? 160 : tapeWidth === '9' ? 180 : tapeWidth === '19' || tapeWidth === '19full' ? 280 : 220;
  return {
    id: genId('ses'),
    name: name.trim() || 'Untitled Session',
    updatedAt: new Date().toISOString(),
    strip: {
      tapeWidth,
      startMarginPx: 0,
      endMarginPx: 81,
    },
    templates: {},
    items: [createStarterLabel(preset, defaultWidth)],
    batch: createEmptyBatchState(),
  };
}

export function cloneLabelWithFreshIds(label: LabelStripItem): LabelStripItem {
  const cloned = JSON.parse(JSON.stringify(label)) as LabelStripItem;
  const groupMap = new Map<string, string>();
  cloned.id = genId('lbl');
  cloned.templateId = null;
  cloned.recordData = null;
  cloned.freeObjects = (cloned.freeObjects || []).map((o) => {
    let nextGroup: string | null = null;
    if (o.groupId) {
      if (!groupMap.has(o.groupId)) groupMap.set(o.groupId, genId('grp'));
      nextGroup = groupMap.get(o.groupId)!;
    }
    return { ...o, id: genId('obj'), groupId: nextGroup };
  });
  return cloned;
}

export function cloneSessionSetupWithFreshIds(setup: {
  strip: StripSettings;
  templates: Record<string, LinkedTemplate>;
  items: StripItem[];
}): {
  strip: StripSettings;
  templates: Record<string, LinkedTemplate>;
  items: StripItem[];
} {
  const tplIdMap = new Map<string, string>();
  const newTemplates: Record<string, LinkedTemplate> = {};

  for (const [oldId, tpl] of Object.entries(setup.templates || {})) {
    const freshId = genId('tpl');
    tplIdMap.set(oldId, freshId);
    const clonedTpl = JSON.parse(JSON.stringify(tpl)) as LinkedTemplate;
    clonedTpl.id = freshId;
    clonedTpl.freeObjects = (clonedTpl.freeObjects || []).map((o) => ({
      ...o,
      id: genId('obj'),
    }));
    newTemplates[freshId] = clonedTpl;
  }

  const newItems: StripItem[] = (setup.items || []).map((it) => {
    if (it.type === 'spacer') {
      return { ...it, id: genId('spc') };
    }
    const cloned = JSON.parse(JSON.stringify(it)) as LabelStripItem;
    cloned.id = genId('lbl');
    cloned.templateId = cloned.templateId ? tplIdMap.get(cloned.templateId) || null : null;
    cloned.freeObjects = (cloned.freeObjects || []).map((o) => ({
      ...o,
      id: genId('obj'),
    }));
    return cloned;
  });

  return {
    strip: { ...setup.strip },
    templates: newTemplates,
    items: newItems,
  };
}

export function getBuiltInCatalogEntries(): CatalogEntry[] {
  const now = '2026-01-01T00:00:00.000Z';
  return [
    {
      id: 'builtin_plant_12',
      name: 'Plant Label (12 mm)',
      category: 'plant',
      kind: 'label',
      tapeWidth: '12',
      savedAt: now,
      builtIn: true,
      label: {
        id: 'tpl_plant_12',
        type: 'label',
        title: 'Plant Label',
        copies: 1,
        widthMode: 'fixed',
        fixedWidthPx: 230,
        border: true,
        templateId: null,
        recordData: null,
        freeObjects: [
          createTextObject({
            name: 'Plant Name',
            text: 'BASIL · GENOVESE',
            fontFamily: 'sans',
            fontSize: 18,
            bold: true,
            align: 'center',
            xPct: 50,
            yPct: 33,
          }),
          createTextObject({
            name: 'Care Note',
            text: 'FULL SUN · WATER DAILY',
            fontFamily: 'pixel_5x7',
            fontSize: 14,
            bold: false,
            align: 'center',
            xPct: 50,
            yPct: 74,
          }),
        ],
      },
    },
    {
      id: 'builtin_name_19',
      name: 'Name Badge (19 mm)',
      category: 'name',
      kind: 'label',
      tapeWidth: '19',
      savedAt: now,
      builtIn: true,
      label: {
        id: 'tpl_name_19',
        type: 'label',
        title: 'Name Badge',
        copies: 1,
        widthMode: 'fixed',
        fixedWidthPx: 290,
        border: true,
        templateId: null,
        recordData: null,
        freeObjects: [
          createTextObject({
            name: 'Person Name',
            text: 'ALEX LINDHOLM',
            fontFamily: 'rounded',
            fontSize: 28,
            bold: true,
            align: 'center',
            xPct: 50,
            yPct: 36,
          }),
          createTextObject({
            name: 'Role / Dept',
            text: 'PRODUCT DESIGN · STUDIO',
            fontFamily: 'pixel_6x8',
            fontSize: 16,
            bold: false,
            align: 'center',
            xPct: 50,
            yPct: 74,
          }),
        ],
      },
    },
    {
      id: 'builtin_cable_9',
      name: 'Cable Wrap Tag (9 mm)',
      category: 'cable',
      kind: 'label',
      tapeWidth: '9',
      savedAt: now,
      builtIn: true,
      label: {
        id: 'tpl_cable_9',
        type: 'label',
        title: 'Cable Tag',
        copies: 1,
        widthMode: 'fixed',
        fixedWidthPx: 185,
        border: false,
        templateId: null,
        recordData: null,
        freeObjects: [
          createTextObject({
            name: 'Cable ID',
            text: 'USB-C HUB #01',
            fontFamily: 'pixel_7x9',
            fontSize: 18,
            bold: true,
            align: 'center',
            xPct: 50,
            yPct: 33,
          }),
          createTextObject({
            name: 'Port Detail',
            text: 'MACBOOK · 100W PD',
            fontFamily: 'pixel_5x7',
            fontSize: 14,
            bold: false,
            align: 'center',
            xPct: 50,
            yPct: 76,
          }),
        ],
      },
    },
    {
      id: 'builtin_micro_6',
      name: 'Micro Pixel Tag (6 mm)',
      category: 'cable',
      kind: 'label',
      tapeWidth: '6',
      savedAt: now,
      builtIn: true,
      label: {
        id: 'tpl_micro_6',
        type: 'label',
        title: 'Micro 6mm Tag',
        copies: 1,
        widthMode: 'fixed',
        fixedWidthPx: 155,
        border: false,
        templateId: null,
        recordData: null,
        freeObjects: [
          createTextObject({
            name: 'Top Micro Line',
            text: 'CH-01 SENSOR',
            fontFamily: 'pixel_5x7',
            fontSize: 7,
            bold: false,
            align: 'center',
            xPct: 50,
            yPct: 30,
          }),
          createTextObject({
            name: 'Bottom Micro Line',
            text: '5V GND TX RX',
            fontFamily: 'pixel_4x6',
            fontSize: 6,
            bold: false,
            align: 'center',
            xPct: 50,
            yPct: 74,
          }),
        ],
      },
    },
    {
      id: 'builtin_pantry_12',
      name: 'Pantry & QR Jar (12 mm)',
      category: 'home',
      kind: 'label',
      tapeWidth: '12',
      savedAt: now,
      builtIn: true,
      label: {
        id: 'tpl_pantry_12',
        type: 'label',
        title: 'Pantry QR',
        copies: 1,
        widthMode: 'fixed',
        fixedWidthPx: 230,
        border: false,
        templateId: null,
        recordData: null,
        freeObjects: [
          createQrObject({
            name: 'QR Link',
            qrPayload: 'PANTRY-OAT-2026',
            xPct: 16,
            yPct: 50,
            qrBasePct: 90,
          }),
          createTextObject({
            name: 'Jar Title',
            text: 'ROLLED OATS',
            fontFamily: 'condensed',
            fontSize: 20,
            bold: true,
            align: 'left',
            xPct: 62,
            yPct: 34,
          }),
          createTextObject({
            name: 'Date Line',
            text: 'BEST BEFORE 12/2026',
            fontFamily: 'pixel_5x7',
            fontSize: 14,
            bold: false,
            align: 'left',
            xPct: 62,
            yPct: 72,
          }),
        ],
      },
    },
  ];
}

export function loadCatalogFromStorage(): CatalogEntry[] {
  const builtIns = getBuiltInCatalogEntries();
  try {
    const raw = localStorage.getItem(STORAGE_CATALOG_KEY);
    if (!raw) return builtIns;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return builtIns;
    // Merge user entries with any missing built-ins only if catalog was empty
    return parsed.length > 0 ? parsed : builtIns;
  } catch {
    return builtIns;
  }
}

export function saveCatalogToStorage(entries: CatalogEntry[]): void {
  try {
    localStorage.setItem(STORAGE_CATALOG_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSessionsFromStorage(): {
  sessions: WorkspaceSession[];
  activeSessionId: string;
} | null {
  try {
    const raw = localStorage.getItem(STORAGE_SESSIONS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.sessions) || parsed.sessions.length === 0) {
      return null;
    }
    const sessions: WorkspaceSession[] = parsed.sessions.map((s: Partial<WorkspaceSession>) => ({
      id: s.id || genId('ses'),
      name: s.name || 'Session',
      updatedAt: s.updatedAt || new Date().toISOString(),
      strip: s.strip || { tapeWidth: '12', startMarginPx: 0, endMarginPx: 81 },
      templates: s.templates || {},
      items: Array.isArray(s.items) ? s.items : [],
      batch: sanitizeBatchState(s.batch),
    }));
    const activeId =
      sessions.some((s) => s.id === parsed.activeSessionId)
        ? parsed.activeSessionId
        : sessions[0].id;
    return { sessions, activeSessionId: activeId };
  } catch {
    return null;
  }
}

export function saveSessionsToStorage(
  sessions: WorkspaceSession[],
  activeSessionId: string
): void {
  try {
    const safeSessions = sessions.map((s) => ({
      ...s,
      batch: stripDataSourceSecrets(s.batch),
    }));
    localStorage.setItem(
      STORAGE_SESSIONS_KEY,
      JSON.stringify({ activeSessionId, sessions: safeSessions })
    );
  } catch {
    // Ignore quota errors gracefully
  }
}

export const CATALOG_CATEGORIES: CatalogCategory[] = [
  'plant',
  'name',
  'cable',
  'home',
  'custom',
];
