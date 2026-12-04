import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APP_FILE_BASE,
  APP_VERSION,
  DEFAULT_SETTINGS,
  MAX_HEAD_BYTES,
  getTapeSpecs,
} from './types';
import type {
  AppSettings,
  BatchDataState,
  CatalogCategory,
  CatalogEntry,
  CutStyle,
  FreeObject,
  GridSettings,
  LabelStripItem,
  Language,
  LinkedTemplate,
  ProjectSnapshot,
  SerializedWorkspaceBundle,
  SpacerStripItem,
  StripItem,
  StripSettings,
  TapeWidthKey,
  WorkspaceSession,
} from './types';
import {
  createImageObject,
  createQrObject,
  createSpacerItem,
  createStarterLabel,
  createTextObject,
  genId,
  hydrateProjectData,
  serializeProjectData,
} from './engine/migration';
import {
  cloneLabelWithFreshIds,
  cloneSessionSetupWithFreshIds,
  createEmptyBatchState,
  createNewSession,
  loadCatalogFromStorage,
  loadSessionsFromStorage,
  saveCatalogToStorage,
  saveSessionsToStorage,
} from './engine/catalogStore';
import {
  createDefaultImageSpec,
  ensureDecodedImageAsync,
  isImageFile,
  onImageDecoded,
  readFileAsDataUrl,
} from './engine/imagePipeline';
import { buildContentStripBitmap, resolveLabelItem } from './engine/renderer';
import type { VariableContext } from './engine/renderer';
import {
  computeBatchRecords,
  parseMatrixWithMode,
  parseXlsxFile,
} from './engine/xlsxParser';
import {
  connectDymoWebHid,
  connectDymoWebUsb,
  detectPlatform,
  exportStripAsPng,
  formatHardwareError,
  printBitmapWithConnection,
  printStripViaMacOsSystemPrint,
  subscribePrinterDisconnect,
  tryReconnectPreviousHid,
} from './engine/dymoPrinter';
import type { ActivePrinterConnection } from './engine/dymoPrinter';
import { buildHelpMarkdown, translate } from './i18n/translations';
import type { DictKey } from './i18n/translations';
import { TopBar } from './components/TopBar';
import { SessionTabsBar } from './components/SessionTabsBar';
import { CatalogDrawer } from './components/CatalogDrawer';
import { PrinterModal } from './components/PrinterModal';
import { StripSidebar } from './components/StripSidebar';
import { StripTimeline } from './components/StripTimeline';
import { ProgramMonitor } from './components/ProgramMonitor';
import { InspectorPanel } from './components/InspectorPanel';
import { BatchDataPanel } from './components/BatchDataPanel';
import { SettingsModal } from './components/SettingsModal';
import { HelpModal } from './components/HelpModal';

const STORAGE_SETTINGS_KEY = 'labelmaker_settings_v1';
const STORAGE_SPACER_MIGRATED_KEY = 'labelmaker_spacer_v131_migrated';
const STORAGE_DRAFT_KEY = 'labelmaker_draft_v1';
const STORAGE_LAYOUT_KEY = 'labelmaker_layout_v130';
const MAX_HISTORY = 50;

function downloadBlob(filename: string, content: string | Blob, mimeType?: string) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType || 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function loadInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const merged: AppSettings = { ...DEFAULT_SETTINGS, ...parsed };
      // Migrate untouched v1.3.0 factory spacer default (35px dashed) once to v1.3.1 default (1px edge ticks)
      if (!localStorage.getItem(STORAGE_SPACER_MIGRATED_KEY)) {
        if (merged.defSpacerPx === 35 && merged.defCutStyle === 'dashed') {
          merged.defSpacerPx = 1;
          merged.defCutStyle = 'ticks';
          merged.defCutMark = true;
        }
        localStorage.setItem(STORAGE_SPACER_MIGRATED_KEY, '1');
      }
      return merged;
    }
  } catch {}
  try {
    localStorage.setItem(STORAGE_SPACER_MIGRATED_KEY, '1');
  } catch {}
  return { ...DEFAULT_SETTINGS };
}

function createInitialSessions(): { sessions: WorkspaceSession[]; activeId: string } {
  const stored = loadSessionsFromStorage();
  if (stored) {
    return { sessions: stored.sessions, activeId: stored.activeSessionId };
  }
  const initial = createNewSession('Main Labels', '12', 'qr_text');
  return { sessions: [initial], activeId: initial.id };
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(loadInitialSettings);

  // Multi-Session Workspace + Saved Catalog
  const initSesRef = useRef<{ sessions: WorkspaceSession[]; activeId: string } | null>(null);
  if (!initSesRef.current) initSesRef.current = createInitialSessions();

  const [sessions, setSessions] = useState<WorkspaceSession[]>(initSesRef.current.sessions);
  const [activeSessionId, setActiveSessionId] = useState<string>(initSesRef.current.activeId);
  const activeSessionInit =
    initSesRef.current.sessions.find((s) => s.id === initSesRef.current!.activeId) ||
    initSesRef.current.sessions[0];

  const [stripSettings, setStripSettings] = useState<StripSettings>(activeSessionInit.strip);
  const [templates, setTemplates] = useState<Record<string, LinkedTemplate>>(activeSessionInit.templates);
  const [items, setItems] = useState<StripItem[]>(activeSessionInit.items);
  const [batch, setBatch] = useState<BatchDataState>(activeSessionInit.batch);

  const [catalog, setCatalog] = useState<CatalogEntry[]>(loadCatalogFromStorage);
  const [catalogOpen, setCatalogOpen] = useState(false);

  const [selectedBlockIds, setSelectedBlockIds] = useState<Set<string>>(() => {
    const firstLabel = activeSessionInit.items.find((i) => i.type === 'label') || activeSessionInit.items[0];
    return firstLabel ? new Set([firstLabel.id]) : new Set();
  });
  const [selectedObjectIds, setSelectedObjectIds] = useState<Set<string>>(() => new Set());

  // Quick spacer toolbar controls (defaults to 1 px with Edge Ticks)
  const [quickSpacerPx, setQuickSpacerPx] = useState<number>(settings.defSpacerPx);
  const [quickCutStyle, setQuickCutStyle] = useState<CutStyle>(settings.defCutStyle);

  // Batch Data Studio options + live preview override
  const [linkBatch, setLinkBatch] = useState(true);
  const [addSpacersBatch, setAddSpacersBatch] = useState(true);
  const [forceDataPreview, setForceDataPreview] = useState(false);

  // Hardware & macOS Chrome/Safari Printer Connection
  const [printerConn, setPrinterConn] = useState<ActivePrinterConnection | null>(() => {
    const plat = detectPlatform();
    if (plat.isSafari || (!plat.hasWebHid && !plat.hasWebUsb)) {
      return { transport: 'macos_print', name: 'macOS System Print (Safari / CUPS 1:1)' };
    }
    return null;
  });
  const [printerModalOpen, setPrinterModalOpen] = useState(false);
  const [connStatus, setConnStatus] = useState<{ msg: string; tone: 'muted' | 'ok' | 'err' }>(() => {
    const plat = detectPlatform();
    if (plat.isSafari) {
      return { msg: 'Safari · macOS 1:1 System Print ready', tone: 'ok' };
    }
    return { msg: '', tone: 'muted' };
  });
  const [printStatus, setPrintStatus] = useState<{ msg: string; tone: 'muted' | 'ok' | 'err' | 'info' }>({
    msg: '',
    tone: 'muted',
  });
  const [isPrinting, setIsPrinting] = useState(false);

  // Modals & Layout
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [listUnderTimeline, setListUnderTimeline] = useState(false);
  const [layoutSizes, setLayoutSizes] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_LAYOUT_KEY) || '{}');
      return {
        timelineH: Number(saved.timelineH) || 215,
        listW: Number(saved.listW) || 255,
        inspW: Number(saved.inspW) || 320,
      };
    } catch {
      return { timelineH: 215, listW: 255, inspW: 320 };
    }
  });

  // Render tick for async image decodes & timeline scroll request
  const [renderTick, setRenderTick] = useState(0);
  const [scrollToItemReq, setScrollToItemReq] = useState<{ id: string; nonce: number } | null>(null);

  // Undo / Redo Stacks
  const undoStackRef = useRef<string[]>([]);
  const redoStackRef = useRef<string[]>([]);
  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false });
  const lastFocusedInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  const imgFileInputRef = useRef<HTMLInputElement>(null);
  const layerImgFileInputRef = useRef<HTMLInputElement>(null);
  const projFileInputRef = useRef<HTMLInputElement>(null);
  const workspaceBackupInputRef = useRef<HTMLInputElement>(null);

  const t = useCallback(
    (key: DictKey, vars?: Record<string, string | number>) => translate(settings.lang, key, vars),
    [settings.lang]
  );

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [settings.theme]);

  // Persist settings
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {}
  }, [settings]);

  // Persist catalog
  useEffect(() => {
    saveCatalogToStorage(catalog);
  }, [catalog]);

  // Persist layout sizes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LAYOUT_KEY, JSON.stringify(layoutSizes));
    } catch {}
  }, [layoutSizes]);

  // Subscribe to async image decode completions
  useEffect(() => {
    return onImageDecoded(() => setRenderTick((n) => n + 1));
  }, []);

  // Auto-reconnect previously authorized WebHID printer on Chrome (Windows / macOS)
  useEffect(() => {
    let mounted = true;
    (async () => {
      const plat = detectPlatform();
      if (!plat.hasWebHid) return;
      const reconnected = await tryReconnectPreviousHid();
      if (mounted && reconnected) {
        setPrinterConn(reconnected);
        setConnStatus({ msg: t('statusConnected', { name: reconnected.name }), tone: 'ok' });
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // One-time migration from legacy single-session v1.3.0 draft if no v1.3.1 sessions existed yet
  useEffect(() => {
    if (loadSessionsFromStorage()) return;
    let active = true;
    (async () => {
      try {
        const raw = localStorage.getItem(STORAGE_DRAFT_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        const hydrated = await hydrateProjectData(parsed, settings);
        if (!active) return;
        setStripSettings(hydrated.strip);
        setTemplates(hydrated.templates);
        setItems(hydrated.items);
        const firstLabel = hydrated.items.find((i) => i.type === 'label') || hydrated.items[0];
        if (firstLabel) setSelectedBlockIds(new Set([firstLabel.id]));
      } catch {
        // Keep starter session
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Sync live session edits back into sessions[] and persist to localStorage (debounced)
  useEffect(() => {
    const timer = setTimeout(() => {
      setSessions((prev) => {
        const updated = prev.map((s) =>
          s.id === activeSessionId
            ? {
                ...s,
                updatedAt: new Date().toISOString(),
                strip: stripSettings,
                templates,
                items,
                batch,
              }
            : s
        );
        saveSessionsToStorage(updated, activeSessionId);
        return updated;
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [activeSessionId, stripSettings, templates, items, batch]);

  // Hardware disconnect listener (WebHID + WebUSB)
  useEffect(() => {
    return subscribePrinterDisconnect((dev) => {
      setPrinterConn((cur) => {
        if (cur && cur.transport !== 'macos_print' && cur.device === dev) {
          setConnStatus({ msg: t('statusDisconnectedEvt'), tone: 'err' });
          return null;
        }
        return cur;
      });
    });
  }, [t]);

  // Helper to get an up-to-date snapshot of all sessions including current live edits
  const getCurrentSessionsSnapshot = useCallback((): WorkspaceSession[] => {
    return sessions.map((s) =>
      s.id === activeSessionId
        ? {
            ...s,
            updatedAt: new Date().toISOString(),
            strip: stripSettings,
            templates,
            items,
            batch,
          }
        : s
    );
  }, [sessions, activeSessionId, stripSettings, templates, items, batch]);

  const loadSessionIntoWorkspace = useCallback((ses: WorkspaceSession) => {
    setActiveSessionId(ses.id);
    setStripSettings(ses.strip);
    setTemplates(ses.templates);
    setItems(ses.items);
    setBatch(ses.batch || createEmptyBatchState());
    setForceDataPreview(false);
    undoStackRef.current = [];
    redoStackRef.current = [];
    setHistoryMeta({ canUndo: false, canRedo: false });
    const firstLabel = ses.items.find((i) => i.type === 'label') || ses.items[0];
    setSelectedBlockIds(firstLabel ? new Set([firstLabel.id]) : new Set());
    setSelectedObjectIds(new Set());
    const specs = getTapeSpecs(ses.strip.tapeWidth);
    const maxTab = MAX_HEAD_BYTES - specs.bytesPerLine;
    setSettings((prev) => ({ ...prev, dotTab: Math.min(specs.defaultDotTab, maxTab) }));
  }, []);

  const handleSelectSession = useCallback(
    (targetId: string) => {
      if (targetId === activeSessionId) return;
      const flushed = getCurrentSessionsSnapshot();
      const target = flushed.find((s) => s.id === targetId);
      if (!target) return;
      setSessions(flushed);
      saveSessionsToStorage(flushed, targetId);
      loadSessionIntoWorkspace(target);
    },
    [activeSessionId, getCurrentSessionsSnapshot, loadSessionIntoWorkspace]
  );

  const handleCreateSession = useCallback(
    (name: string, tapeWidth: TapeWidthKey, preset: 'qr_text' | 'text_only' | 'blank') => {
      const flushed = getCurrentSessionsSnapshot();
      const fresh = createNewSession(name, tapeWidth, preset);
      const nextSessions = [...flushed, fresh];
      setSessions(nextSessions);
      saveSessionsToStorage(nextSessions, fresh.id);
      loadSessionIntoWorkspace(fresh);
    },
    [getCurrentSessionsSnapshot, loadSessionIntoWorkspace]
  );

  const handleRenameSession = useCallback((id: string, name: string) => {
    setSessions((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, name } : s));
      saveSessionsToStorage(next, activeSessionId);
      return next;
    });
  }, [activeSessionId]);

  const handleDuplicateSession = useCallback(
    (id: string) => {
      const flushed = getCurrentSessionsSnapshot();
      const source = flushed.find((s) => s.id === id);
      if (!source) return;
      const clonedSetup = cloneSessionSetupWithFreshIds({
        strip: source.strip,
        templates: source.templates,
        items: source.items,
      });
      const dup: WorkspaceSession = {
        id: genId('ses'),
        name: `${source.name} (Copy)`,
        updatedAt: new Date().toISOString(),
        strip: clonedSetup.strip,
        templates: clonedSetup.templates,
        items: clonedSetup.items,
        batch: JSON.parse(JSON.stringify(source.batch || createEmptyBatchState())),
      };
      const nextSessions = [...flushed, dup];
      setSessions(nextSessions);
      saveSessionsToStorage(nextSessions, dup.id);
      loadSessionIntoWorkspace(dup);
    },
    [getCurrentSessionsSnapshot, loadSessionIntoWorkspace]
  );

  const handleCloseSession = useCallback(
    (id: string) => {
      const flushed = getCurrentSessionsSnapshot();
      if (flushed.length <= 1) return;
      const idx = flushed.findIndex((s) => s.id === id);
      const remaining = flushed.filter((s) => s.id !== id);
      if (id === activeSessionId) {
        const nextActive = remaining[Math.max(0, Math.min(idx, remaining.length - 1))];
        setSessions(remaining);
        saveSessionsToStorage(remaining, nextActive.id);
        loadSessionIntoWorkspace(nextActive);
      } else {
        setSessions(remaining);
        saveSessionsToStorage(remaining, activeSessionId);
      }
    },
    [activeSessionId, getCurrentSessionsSnapshot, loadSessionIntoWorkspace]
  );

  const activeSessionName = useMemo(
    () => sessions.find((s) => s.id === activeSessionId)?.name || 'Session',
    [sessions, activeSessionId]
  );

  // Undo / Redo helpers
  const currentSnapshotJson = useCallback(
    () =>
      JSON.stringify({
        strip: stripSettings,
        templates,
        items,
      }),
    [stripSettings, templates, items]
  );

  const pushHistory = useCallback(() => {
    const snap = currentSnapshotJson();
    const stack = undoStackRef.current;
    if (stack.length && stack[stack.length - 1] === snap) return;
    stack.push(snap);
    if (stack.length > MAX_HISTORY) stack.shift();
    redoStackRef.current = [];
    setHistoryMeta({ canUndo: stack.length > 0, canRedo: false });
  }, [currentSnapshotJson]);

  const applySnapshot = useCallback(async (snapJson: string) => {
    const parsed: ProjectSnapshot = JSON.parse(snapJson);
    setStripSettings(parsed.strip);
    setTemplates(parsed.templates);
    setItems(parsed.items);
    setSelectedObjectIds(new Set());
  }, []);

  const performUndo = useCallback(() => {
    const stack = undoStackRef.current;
    if (!stack.length) return;
    redoStackRef.current.push(currentSnapshotJson());
    const prev = stack.pop()!;
    applySnapshot(prev);
    setHistoryMeta({ canUndo: stack.length > 0, canRedo: redoStackRef.current.length > 0 });
  }, [currentSnapshotJson, applySnapshot]);

  const performRedo = useCallback(() => {
    const rStack = redoStackRef.current;
    if (!rStack.length) return;
    undoStackRef.current.push(currentSnapshotJson());
    const next = rStack.pop()!;
    applySnapshot(next);
    setHistoryMeta({ canUndo: undoStackRef.current.length > 0, canRedo: rStack.length > 0 });
  }, [currentSnapshotJson, applySnapshot]);

  // Derived active label
  const activeLabel = useMemo<LabelStripItem | null>(() => {
    if (selectedBlockIds.size !== 1) return null;
    const id = Array.from(selectedBlockIds)[0];
    const found = items.find((it) => it.id === id);
    return found && found.type === 'label' ? found : null;
  }, [items, selectedBlockIds]);

  const activeLabelIndex = useMemo(() => {
    if (!activeLabel) return -1;
    const labelsOnly = items.filter((it) => it.type === 'label');
    return labelsOnly.findIndex((it) => it.id === activeLabel.id);
  }, [items, activeLabel]);

  const linkedSiblingCount = useMemo(() => {
    if (!activeLabel?.templateId) return 0;
    return items.filter((it) => it.type === 'label' && it.templateId === activeLabel.templateId).length;
  }, [items, activeLabel]);

  // Clear stale object selections & exit forced data preview when switching active label
  const prevActiveLabelIdRef = useRef<string | null>(null);
  useEffect(() => {
    const curId = activeLabel?.id || null;
    if (curId !== prevActiveLabelIdRef.current) {
      prevActiveLabelIdRef.current = curId;
      setForceDataPreview(false);
      if (activeLabel) {
        const objs =
          activeLabel.templateId && templates[activeLabel.templateId]
            ? templates[activeLabel.templateId].freeObjects
            : activeLabel.freeObjects;
        setSelectedObjectIds(objs.length ? new Set([objs[objs.length - 1].id]) : new Set());
      } else {
        setSelectedObjectIds(new Set());
      }
    }
  }, [activeLabel, templates]);

  // Batch preview context: timeline uses normal recordData; Program Monitor honors forceDataPreview so < / > always previews rows!
  const timelineFallbackCtx = useMemo<VariableContext | undefined>(() => {
    if (!batch.records.length) return undefined;
    const idx = Math.min(batch.previewRecordIdx, batch.records.length - 1);
    return {
      previewHeaders: batch.headers,
      previewRow: batch.records[idx],
      forcePreview: false,
    };
  }, [batch.headers, batch.records, batch.previewRecordIdx]);

  const monitorFallbackCtx = useMemo<VariableContext | undefined>(() => {
    if (!batch.records.length) return undefined;
    const idx = Math.min(batch.previewRecordIdx, batch.records.length - 1);
    return {
      previewHeaders: batch.headers,
      previewRow: batch.records[idx],
      forcePreview: forceDataPreview,
    };
  }, [batch.headers, batch.records, batch.previewRecordIdx, forceDataPreview]);

  const hasMappedPlaceholders = useMemo(() => {
    if (!activeLabel) return false;
    const objs =
      activeLabel.templateId && templates[activeLabel.templateId]
        ? templates[activeLabel.templateId].freeObjects
        : activeLabel.freeObjects;
    return objs.some(
      (o) =>
        (o.kind === 'text' && (o.text || '').includes('{{')) ||
        (o.kind === 'qr' && (o.qrPayload || '').includes('{{'))
    );
  }, [activeLabel, templates]);

  const previewRowSummary = useMemo(() => {
    if (!batch.records.length) return '';
    const idx = Math.min(batch.previewRecordIdx, batch.records.length - 1);
    const row = batch.records[idx] || [];
    return row
      .filter((cell) => (cell || '').trim().length > 0)
      .slice(0, 2)
      .join(' · ');
  }, [batch.records, batch.previewRecordIdx]);

  // Mutate active label's (or its linked template's) freeObjects
  const updateActiveLabelObjects = useCallback(
    (updater: (objs: FreeObject[]) => FreeObject[], commitHistory: boolean) => {
      if (!activeLabel) return;
      if (commitHistory) pushHistory();

      if (activeLabel.templateId && templates[activeLabel.templateId]) {
        const tplId = activeLabel.templateId;
        setTemplates((prev) => {
          const tpl = prev[tplId];
          if (!tpl) return prev;
          return { ...prev, [tplId]: { ...tpl, freeObjects: updater(tpl.freeObjects) } };
        });
      } else {
        const lblId = activeLabel.id;
        setItems((prev) =>
          prev.map((it) =>
            it.id === lblId && it.type === 'label' ? { ...it, freeObjects: updater(it.freeObjects) } : it
          )
        );
      }
    },
    [activeLabel, templates, pushHistory]
  );

  const updateActiveLabelProps = useCallback(
    (patch: Partial<Pick<LabelStripItem, 'widthMode' | 'fixedWidthPx' | 'border'>>) => {
      if (!activeLabel) return;
      pushHistory();
      if (activeLabel.templateId && templates[activeLabel.templateId]) {
        const tplId = activeLabel.templateId;
        setTemplates((prev) => ({
          ...prev,
          [tplId]: { ...prev[tplId], ...patch },
        }));
      } else {
        const lblId = activeLabel.id;
        setItems((prev) =>
          prev.map((it) => (it.id === lblId && it.type === 'label' ? { ...it, ...patch } : it))
        );
      }
    },
    [activeLabel, templates, pushHistory]
  );

  // One-click Auto-Map Columns onto the active label's Text / QR layers so < / > previews immediately!
  const handleAutoMapColumns = useCallback(() => {
    if (!batch.headers.length) return;
    if (!activeLabel) {
      pushHistory();
      const h0 = batch.headers[0];
      const h1 = batch.headers[1];
      const lbl = createStarterLabel('text_only', 220);
      lbl.freeObjects = [
        createTextObject({
          name: h0,
          text: `{{${h0}}}`,
          xPct: 50,
          yPct: h1 ? 35 : 50,
          fontSize: h1 ? 18 : 22,
          bold: true,
          align: 'center',
        }),
      ];
      if (h1) {
        lbl.freeObjects.push(
          createTextObject({
            name: h1,
            text: `{{${h1}}}`,
            xPct: 50,
            yPct: 72,
            fontFamily: 'pixel_5x7',
            fontSize: 14,
            bold: false,
            align: 'center',
          })
        );
      }
      setItems((prev) => [...prev, lbl]);
      setSelectedBlockIds(new Set([lbl.id]));
      setForceDataPreview(true);
      return;
    }

    updateActiveLabelObjects((objs) => {
      const headers = batch.headers;
      const textIndices: number[] = [];
      const qrIndices: number[] = [];
      objs.forEach((o, i) => {
        if (o.kind === 'text') textIndices.push(i);
        else if (o.kind === 'qr') qrIndices.push(i);
      });

      const next = objs.map((o) => ({ ...o }));

      // Map QR layer if present: pick a URL/code column or first column
      if (qrIndices.length > 0) {
        const urlCol = headers.find((h) => /url|link|qr|http|code|id/i.test(h)) || headers[0];
        next[qrIndices[0]].qrPayload = `{{${urlCol}}}`;
      }

      if (textIndices.length > 0) {
        // Assign headers across existing text objects in order
        textIndices.forEach((objIdx, slotIdx) => {
          const header = headers[Math.min(slotIdx, headers.length - 1)];
          next[objIdx].text = `{{${header}}}`;
        });
        // If there are additional columns (up to 3 total) beyond existing text objects, append extra line(s)
        const extraStart = textIndices.length;
        const maxCols = Math.min(headers.length, 3);
        for (let c = extraStart; c < maxCols; c++) {
          next.push(
            createTextObject({
              name: headers[c],
              text: `{{${headers[c]}}}`,
              xPct: qrIndices.length > 0 ? 62 : 50,
              yPct: Math.min(84, 34 + c * 24),
              fontFamily: 'pixel_5x7',
              fontSize: 14,
              bold: false,
              align: qrIndices.length > 0 ? 'left' : 'center',
            })
          );
        }
      } else {
        // No text layers yet — create clean stacked text layers for up to 3 columns
        const count = Math.min(headers.length, 3);
        for (let c = 0; c < count; c++) {
          next.push(
            createTextObject({
              name: headers[c],
              text: `{{${headers[c]}}}`,
              xPct: qrIndices.length > 0 ? 62 : 50,
              yPct: count === 1 ? 50 : Math.round(28 + (c * 44) / (count - 1)),
              fontFamily: c === 0 ? 'sans' : 'pixel_5x7',
              fontSize: c === 0 ? 18 : 14,
              bold: c === 0,
              align: qrIndices.length > 0 ? 'left' : 'center',
            })
          );
        }
      }
      return next;
    }, true);
    setForceDataPreview(true);
  }, [batch.headers, activeLabel, pushHistory, updateActiveLabelObjects]);

  // Catalog actions
  const handleSaveCurrentLabelToCatalog = useCallback(
    (name: string, category: CatalogCategory) => {
      if (!activeLabel) return;
      const resolved = resolveLabelItem(activeLabel, templates, timelineFallbackCtx);
      const snapshotLabel: LabelStripItem = {
        id: genId('catlbl'),
        type: 'label',
        title: name,
        copies: 1,
        widthMode: resolved.widthMode,
        fixedWidthPx: resolved.fixedWidthPx,
        border: resolved.border,
        freeObjects: JSON.parse(
          JSON.stringify(
            activeLabel.templateId && templates[activeLabel.templateId]
              ? templates[activeLabel.templateId].freeObjects
              : activeLabel.freeObjects
          )
        ),
        templateId: null,
        recordData: null,
      };
      const entry: CatalogEntry = {
        id: genId('cat'),
        name,
        category,
        kind: 'label',
        tapeWidth: stripSettings.tapeWidth,
        savedAt: new Date().toISOString(),
        label: snapshotLabel,
      };
      setCatalog((prev) => [entry, ...prev]);
      setPrintStatus({ msg: t('catalogSavedMsg'), tone: 'ok' });
    },
    [activeLabel, templates, timelineFallbackCtx, stripSettings.tapeWidth, t]
  );

  const handleSaveCurrentSessionToCatalog = useCallback(
    (name: string, category: CatalogCategory) => {
      const clonedSetup = cloneSessionSetupWithFreshIds({
        strip: stripSettings,
        templates,
        items,
      });
      const entry: CatalogEntry = {
        id: genId('cat'),
        name,
        category,
        kind: 'session',
        tapeWidth: stripSettings.tapeWidth,
        savedAt: new Date().toISOString(),
        sessionSetup: clonedSetup,
      };
      setCatalog((prev) => [entry, ...prev]);
      setPrintStatus({ msg: t('catalogSavedMsg'), tone: 'ok' });
    },
    [stripSettings, templates, items, t]
  );

  const handleInsertCatalogEntry = useCallback(
    (entry: CatalogEntry) => {
      pushHistory();
      if (entry.kind === 'label' && entry.label) {
        const fresh = cloneLabelWithFreshIds(entry.label);
        fresh.title = entry.name;
        setItems((prev) => [...prev, fresh]);
        setSelectedBlockIds(new Set([fresh.id]));
        setScrollToItemReq({ id: fresh.id, nonce: Date.now() });
      } else if (entry.kind === 'session' && entry.sessionSetup) {
        const cloned = cloneSessionSetupWithFreshIds(entry.sessionSetup);
        setTemplates((prev) => ({ ...prev, ...cloned.templates }));
        setItems((prev) => [...prev, ...cloned.items]);
        const firstLbl = cloned.items.find((i) => i.type === 'label') || cloned.items[0];
        if (firstLbl) {
          setSelectedBlockIds(new Set([firstLbl.id]));
          setScrollToItemReq({ id: firstLbl.id, nonce: Date.now() });
        }
      }
    },
    [pushHistory]
  );

  const handleOpenCatalogEntryAsSession = useCallback(
    (entry: CatalogEntry) => {
      const flushed = getCurrentSessionsSnapshot();
      let newSes: WorkspaceSession;
      if (entry.kind === 'session' && entry.sessionSetup) {
        const cloned = cloneSessionSetupWithFreshIds(entry.sessionSetup);
        newSes = {
          id: genId('ses'),
          name: entry.name,
          updatedAt: new Date().toISOString(),
          strip: cloned.strip,
          templates: cloned.templates,
          items: cloned.items,
          batch: createEmptyBatchState(),
        };
      } else {
        const freshLbl = entry.label
          ? cloneLabelWithFreshIds(entry.label)
          : createStarterLabel('text_only');
        newSes = {
          id: genId('ses'),
          name: entry.name,
          updatedAt: new Date().toISOString(),
          strip: { tapeWidth: entry.tapeWidth, startMarginPx: 0, endMarginPx: 81 },
          templates: {},
          items: [freshLbl],
          batch: createEmptyBatchState(),
        };
      }
      const nextSessions = [...flushed, newSes];
      setSessions(nextSessions);
      saveSessionsToStorage(nextSessions, newSes.id);
      loadSessionIntoWorkspace(newSes);
    },
    [getCurrentSessionsSnapshot, loadSessionIntoWorkspace]
  );

  const handleExportCatalog = useCallback(() => {
    const payload = {
      app: 'LabelMakerCatalog',
      version: APP_VERSION,
      savedAt: new Date().toISOString(),
      entries: catalog,
    };
    downloadBlob(`${APP_FILE_BASE}_Catalog.json`, JSON.stringify(payload, null, 2), 'application/json');
    setPrintStatus({ msg: t('savedProjectMsg'), tone: 'ok' });
  }, [catalog, t]);

  const handleImportCatalogFile = useCallback(async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text());
      const incoming: CatalogEntry[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.entries)
          ? parsed.entries
          : Array.isArray(parsed.catalog)
            ? parsed.catalog
            : [];
      if (!incoming.length) throw new Error('No catalog entries found');
      setCatalog((prev) => {
        const existingIds = new Set(prev.map((e) => e.id));
        const merged = [...prev];
        for (const item of incoming) {
          if (!existingIds.has(item.id)) {
            merged.unshift(item);
          }
        }
        return merged;
      });
      setPrintStatus({ msg: t('catalogSavedMsg'), tone: 'ok' });
    } catch (err) {
      setPrintStatus({ msg: err instanceof Error ? err.message : String(err), tone: 'err' });
    }
  }, [t]);

  const handleExportWorkspaceBackup = useCallback(() => {
    const flushed = getCurrentSessionsSnapshot();
    const bundle: SerializedWorkspaceBundle = {
      app: 'LabelMaker',
      bundleType: 'workspace_backup',
      version: APP_VERSION,
      savedAt: new Date().toISOString(),
      activeSessionId,
      sessions: flushed,
      catalog,
    };
    downloadBlob(
      `${APP_FILE_BASE}_Workspace_Backup.json`,
      JSON.stringify(bundle, null, 2),
      'application/json'
    );
    setPrintStatus({ msg: t('savedProjectMsg'), tone: 'ok' });
  }, [getCurrentSessionsSnapshot, activeSessionId, catalog, t]);

  const handleImportWorkspaceBackupFile = useCallback(
    async (file: File) => {
      try {
        const parsed = JSON.parse(await file.text());
        if (parsed?.bundleType === 'workspace_backup' && Array.isArray(parsed.sessions) && parsed.sessions.length) {
          const restoredSessions: WorkspaceSession[] = parsed.sessions;
          const nextActive =
            restoredSessions.find((s) => s.id === parsed.activeSessionId) || restoredSessions[0];
          setSessions(restoredSessions);
          saveSessionsToStorage(restoredSessions, nextActive.id);
          loadSessionIntoWorkspace(nextActive);
          if (Array.isArray(parsed.catalog) && parsed.catalog.length) {
            setCatalog(parsed.catalog);
          }
          setPrintStatus({
            msg: t('workspaceRestoredMsg', { n: restoredSessions.length }),
            tone: 'ok',
          });
        } else {
          // Graceful fallback: open as single-session project
          const hydrated = await hydrateProjectData(parsed, settings);
          pushHistory();
          setStripSettings(hydrated.strip);
          setTemplates(hydrated.templates);
          setItems(hydrated.items);
          const firstLbl = hydrated.items.find((i) => i.type === 'label') || hydrated.items[0];
          setSelectedBlockIds(firstLbl ? new Set([firstLbl.id]) : new Set());
          setPrintStatus({ msg: t('loadedProjectMsg', { n: hydrated.items.length }), tone: 'ok' });
        }
      } catch (err) {
        setPrintStatus({ msg: err instanceof Error ? err.message : String(err), tone: 'err' });
      }
    },
    [loadSessionIntoWorkspace, settings, pushHistory, t]
  );

  // Group / Ungroup selected FreeObjects
  const handleGroupSelected = useCallback(() => {
    if (!activeLabel || selectedObjectIds.size < 2) return;
    const newGroupId = genId('grp');
    updateActiveLabelObjects(
      (objs) => objs.map((o) => (selectedObjectIds.has(o.id) ? { ...o, groupId: newGroupId } : o)),
      true
    );
  }, [activeLabel, selectedObjectIds, updateActiveLabelObjects]);

  const handleUngroupSelected = useCallback(() => {
    if (!activeLabel || selectedObjectIds.size === 0) return;
    updateActiveLabelObjects((objs) => {
      const targetGroupIds = new Set(
        objs.filter((o) => selectedObjectIds.has(o.id) && o.groupId).map((o) => o.groupId!)
      );
      if (targetGroupIds.size === 0) return objs;
      return objs.map((o) => (o.groupId && targetGroupIds.has(o.groupId) ? { ...o, groupId: null } : o));
    }, true);
  }, [activeLabel, selectedObjectIds, updateActiveLabelObjects]);

  // Global Keyboard Shortcuts (Ctrl+Z, Ctrl+Y, Ctrl+G, Ctrl+Shift+G, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSettingsOpen(false);
        setHelpOpen(false);
        setCatalogOpen(false);
        setPrinterModalOpen(false);
        return;
      }
      const tag = document.activeElement?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (inInput) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        performUndo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))
      ) {
        e.preventDefault();
        performRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g' && !e.shiftKey) {
        e.preventDefault();
        handleGroupSelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g' && e.shiftKey) {
        e.preventDefault();
        handleUngroupSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [performUndo, performRedo, handleGroupSelected, handleUngroupSelected]);

  // Add new starter label to strip
  const handleCreateStarterLabel = useCallback(
    (preset: 'qr_text' | 'text_only' | 'xor_badge' | 'blank') => {
      pushHistory();
      const lbl = createStarterLabel(preset);
      setItems((prev) => [...prev, lbl]);
      setSelectedBlockIds(new Set([lbl.id]));
      setSelectedObjectIds(lbl.freeObjects.length ? new Set([lbl.freeObjects[lbl.freeObjects.length - 1].id]) : new Set());
      setScrollToItemReq({ id: lbl.id, nonce: Date.now() });
    },
    [pushHistory]
  );

  // Add FreeObject layer onto active label
  const handleAddObjectToLabel = useCallback(
    (kind: 'text' | 'qr' | 'image') => {
      if (!activeLabel) return;
      if (kind === 'image') {
        layerImgFileInputRef.current?.click();
        return;
      }
      const newObj =
        kind === 'qr'
          ? createQrObject({ xPct: 22, yPct: 50 })
          : createTextObject({ text: 'New Text', xPct: 55, yPct: 50, fontSize: 16 });
      updateActiveLabelObjects((objs) => [...objs, newObj], true);
      setSelectedObjectIds(new Set([newObj.id]));
    },
    [activeLabel, updateActiveLabelObjects]
  );

  const attachImageFileAsLayer = useCallback(
    async (file: File) => {
      if (!isImageFile(file)) return;
      const dataUrl = await readFileAsDataUrl(file);
      await ensureDecodedImageAsync(dataUrl);
      const spec = createDefaultImageSpec(
        dataUrl,
        file.name || 'Image',
        { autoTrim: false },
        settings.defThreshold,
        false
      );
      if (activeLabel) {
        const imgObj = createImageObject(spec, { name: file.name || 'Image', xPct: 24, yPct: 50, imgBasePct: 90 });
        updateActiveLabelObjects((objs) => [...objs, imgObj], true);
        setSelectedObjectIds(new Set([imgObj.id]));
      } else {
        pushHistory();
        const imgObj = createImageObject(spec, { name: file.name || 'Image', xPct: 50, yPct: 50, imgBasePct: 100 });
        const lbl: LabelStripItem = {
          id: genId('lbl'),
          type: 'label',
          title: file.name || 'Image',
          copies: 1,
          widthMode: 'auto',
          fixedWidthPx: 140,
          border: false,
          freeObjects: [imgObj],
          templateId: null,
          recordData: null,
        };
        setItems((prev) => [...prev, lbl]);
        setSelectedBlockIds(new Set([lbl.id]));
        setSelectedObjectIds(new Set([imgObj.id]));
      }
    },
    [activeLabel, settings.defThreshold, updateActiveLabelObjects, pushHistory]
  );

  // Batch Data helpers
  const updateBatchFromMatrix = useCallback(
    (
      rawText: string,
      rawMatrix: string[][],
      direction: 'rows' | 'cols',
      delimiter: BatchDataState['delimiter'],
      hasHeader: boolean
    ) => {
      const { headers, records } = computeBatchRecords(rawMatrix, direction, hasHeader);
      const statusMessage = records.length
        ? t('parsedRows', { rows: records.length, cols: headers.length })
        : '';
      setBatch({
        rawText,
        rawMatrix,
        direction,
        delimiter,
        hasHeader,
        headers,
        records,
        checkedRows: records.map((_, i) => i),
        previewRecordIdx: 0,
        statusMessage,
        statusIsError: false,
      });
      if (records.length > 0) setForceDataPreview(true);
    },
    [t]
  );

  const handleDataFile = useCallback(
    async (file: File) => {
      try {
        if (file.name.toLowerCase().endsWith('.xlsx')) {
          const mat = await parseXlsxFile(await file.arrayBuffer());
          const txt = mat.map((r) => r.join('\t')).join('\n');
          updateBatchFromMatrix(txt, mat, batch.direction, batch.delimiter, batch.hasHeader);
        } else {
          const txt = await file.text();
          const mat = parseMatrixWithMode(txt, batch.delimiter);
          updateBatchFromMatrix(txt, mat, batch.direction, batch.delimiter, batch.hasHeader);
        }
      } catch (err) {
        setBatch((prev) => ({
          ...prev,
          statusMessage: t('parseError', { msg: err instanceof Error ? err.message : String(err) }),
          statusIsError: true,
        }));
      }
    },
    [batch.direction, batch.delimiter, batch.hasHeader, updateBatchFromMatrix, t]
  );

  // Drop files onto timeline / sidebar / window
  const handleDropFilesAt = useCallback(
    async (fileList: FileList | File[], insertAt: number) => {
      const files = Array.from(fileList);
      const dataFile = files.find((f) => /\.(xlsx|csv|tsv|txt)$/i.test(f.name));
      if (dataFile) {
        await handleDataFile(dataFile);
        return;
      }

      const jsonFile = files.find((f) => f.name.toLowerCase().endsWith('.json'));
      if (jsonFile) {
        await handleImportWorkspaceBackupFile(jsonFile);
        return;
      }

      const imgFiles = files.filter(isImageFile);
      if (!imgFiles.length) return;
      pushHistory();
      const newLabels: LabelStripItem[] = [];
      for (const file of imgFiles) {
        const dataUrl = await readFileAsDataUrl(file);
        await ensureDecodedImageAsync(dataUrl);
        const spec = createDefaultImageSpec(
          dataUrl,
          file.name || 'Image',
          { threshold: settings.defThreshold, autoTrim: settings.defAutoCrop },
          settings.defThreshold,
          settings.defAutoCrop
        );
        const imgObj = createImageObject(spec, { name: file.name || 'Image', xPct: 50, yPct: 50, imgBasePct: 100 });
        newLabels.push({
          id: genId('lbl'),
          type: 'label',
          title: file.name || 'Image',
          copies: 1,
          widthMode: 'auto',
          fixedWidthPx: 140,
          border: false,
          freeObjects: [imgObj],
          templateId: null,
          recordData: null,
        });
      }

      setItems((prev) => {
        const copy = [...prev];
        const pos = insertAt >= 0 && insertAt <= copy.length ? insertAt : copy.length;
        copy.splice(pos, 0, ...newLabels);
        return copy;
      });
      if (newLabels.length) {
        setSelectedBlockIds(new Set([newLabels[newLabels.length - 1].id]));
      }
    },
    [handleDataFile, handleImportWorkspaceBackupFile, settings, pushHistory]
  );

  // Global paste (images or Excel spreadsheet)
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      const active = document.activeElement;
      const tag = active?.tagName;
      const cd = e.clipboardData;
      if (!cd) return;

      const plainTxt = cd.getData('text/plain') || '';
      const htmlTxt = cd.getData('text/html') || '';
      const isTableOrMulti = plainTxt.includes('\t') || plainTxt.includes('\n') || htmlTxt.includes('<table');

      if (active && active.id === 'importPasteArea') return;

      const directFiles = Array.from(cd.files || []).filter(isImageFile);
      const itemFiles = Array.from(cd.items || [])
        .filter((i) => i.kind === 'file' && (i.type.startsWith('image/') || !i.type))
        .map((i) => i.getAsFile())
        .filter((f): f is File => isImageFile(f));
      const imgFiles = directFiles.length ? directFiles : itemFiles;

      if (imgFiles.length > 0 && !isTableOrMulti) {
        e.preventDefault();
        await handleDropFilesAt(imgFiles, -1);
        return;
      }

      if (isTableOrMulti && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        const mat = parseMatrixWithMode(plainTxt, batch.delimiter);
        updateBatchFromMatrix(plainTxt, mat, batch.direction, batch.delimiter, batch.hasHeader);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleDropFilesAt, batch.delimiter, batch.direction, batch.hasHeader, updateBatchFromMatrix]);

  // Global window file drag-over / drop
  useEffect(() => {
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      if (e.dataTransfer?.files?.length) {
        e.preventDefault();
        handleDropFilesAt(e.dataTransfer.files, -1);
      }
    };
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [handleDropFilesAt]);

  // Batch Add Rows using current active label as master template
  const handleBatchAddRows = useCallback(() => {
    if (!batch.records.length) return;
    const checked = new Set(batch.checkedRows);
    const chosenIndices = batch.records.map((_, i) => i).filter((i) => checked.has(i));
    if (!chosenIndices.length) return;

    pushHistory();

    let baseObjs: FreeObject[];
    let baseWidthMode: 'auto' | 'fixed' = 'fixed';
    let baseFixedW = 220;
    let baseBorder = false;

    if (activeLabel) {
      const src = activeLabel.templateId && templates[activeLabel.templateId] ? templates[activeLabel.templateId] : activeLabel;
      baseObjs = JSON.parse(JSON.stringify(src.freeObjects));
      baseWidthMode = src.widthMode;
      baseFixedW = src.fixedWidthPx;
      baseBorder = src.border;
    } else {
      const h0 = batch.headers[0] || 'Col 1';
      const h1 = batch.headers[1];
      baseObjs = [
        createQrObject({ name: 'QR Code', qrPayload: `{{${h0}}}`, xPct: 16, yPct: 50 }),
        createTextObject({
          name: 'Line 1',
          text: `{{${h1 || h0}}}`,
          xPct: 60,
          yPct: h1 && batch.headers[2] ? 34 : 50,
          fontSize: 16,
          bold: true,
        }),
      ];
      if (batch.headers[2]) {
        baseObjs.push(
          createTextObject({
            name: 'Line 2',
            text: `{{${batch.headers[2]}}}`,
            xPct: 60,
            yPct: 70,
            fontFamily: 'pixel_5x7',
            fontSize: 14,
            bold: false,
          })
        );
      }
    }

    let tplId: string | null = null;
    if (linkBatch) {
      tplId = genId('tpl');
      const newTpl: LinkedTemplate = {
        id: tplId,
        name: `Batch ${Object.keys(templates).length + 1}`,
        widthMode: baseWidthMode,
        fixedWidthPx: baseFixedW,
        border: baseBorder,
        freeObjects: baseObjs,
      };
      setTemplates((prev) => ({ ...prev, [tplId!]: newTpl }));
    }

    setItems((prev) => {
      const next = [...prev];
      chosenIndices.forEach((rIdx) => {
        const row = batch.records[rIdx];
        const recordData: Record<string, string> = {};
        batch.headers.forEach((h, cIdx) => {
          recordData[h] = row[cIdx] ?? '';
        });

        if (addSpacersBatch && next.length > 0 && next[next.length - 1].type !== 'spacer') {
          next.push(createSpacerItem(quickSpacerPx, quickCutStyle));
        }

        if (linkBatch && tplId) {
          next.push({
            id: genId('lbl'),
            type: 'label',
            title: row[0] || `Row ${rIdx + 1}`,
            copies: 1,
            widthMode: baseWidthMode,
            fixedWidthPx: baseFixedW,
            border: baseBorder,
            freeObjects: [],
            templateId: tplId,
            recordData,
          });
        } else {
          const tempLabel: LabelStripItem = {
            id: genId('lbl'),
            type: 'label',
            title: row[0] || `Row ${rIdx + 1}`,
            copies: 1,
            widthMode: baseWidthMode,
            fixedWidthPx: baseFixedW,
            border: baseBorder,
            freeObjects: JSON.parse(JSON.stringify(baseObjs)),
            templateId: null,
            recordData,
          };
          const resolved = resolveLabelItem(tempLabel, {});
          next.push({
            ...tempLabel,
            title: resolved.title,
            freeObjects: resolved.freeObjects,
            recordData: null,
          });
        }
      });
      return next;
    });
    setForceDataPreview(false);
  }, [
    batch,
    activeLabel,
    templates,
    linkBatch,
    addSpacersBatch,
    quickSpacerPx,
    quickCutStyle,
    pushHistory,
  ]);

  // Insert variable chip into last focused Text/QR input
  const handleInsertVariableChip = (header: string) => {
    const token = `{{${header}}}`;
    const el = lastFocusedInputRef.current;
    if (el && document.contains(el)) {
      const start = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? el.value.length;
      const nextVal = el.value.slice(0, start) + token + el.value.slice(end);
      const nativeSetter = Object.getOwnPropertyDescriptor(
        el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype,
        'value'
      )?.set;
      nativeSetter?.call(el, nextVal);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.focus();
      setForceDataPreview(true);
      return;
    }
    if (activeLabel && selectedObjectIds.size === 1) {
      const id = Array.from(selectedObjectIds)[0];
      updateActiveLabelObjects(
        (objs) =>
          objs.map((o) => {
            if (o.id !== id) return o;
            if (o.kind === 'text') return { ...o, text: `${o.text || ''}${token}` };
            if (o.kind === 'qr') return { ...o, qrPayload: `${o.qrPayload || ''}${token}` };
            return o;
          }),
        true
      );
      setForceDataPreview(true);
    }
  };

  // Multi-transport Printer Handlers (Chrome WebHID, Chrome WebUSB, Safari/macOS 1:1 Print, PNG Export)
  const handleConnectWebHid = async (): Promise<boolean> => {
    try {
      const conn = await connectDymoWebHid();
      if (!conn) return false;
      setPrinterConn(conn);
      setConnStatus({ msg: t('statusConnected', { name: conn.name }), tone: 'ok' });
      return true;
    } catch (err) {
      setConnStatus({ msg: formatHardwareError(err, 'WebHID'), tone: 'err' });
      return false;
    }
  };

  const handleConnectWebUsb = async (): Promise<boolean> => {
    try {
      const conn = await connectDymoWebUsb();
      if (!conn) return false;
      setPrinterConn(conn);
      setConnStatus({ msg: t('statusConnected', { name: conn.name }), tone: 'ok' });
      return true;
    } catch (err) {
      setConnStatus({ msg: formatHardwareError(err, 'WebUSB'), tone: 'err' });
      return false;
    }
  };

  const handleSelectMacOsPrint = () => {
    const conn: ActivePrinterConnection = {
      transport: 'macos_print',
      name: 'macOS System Print (Safari / CUPS 1:1)',
    };
    setPrinterConn(conn);
    setConnStatus({ msg: conn.name, tone: 'ok' });
  };

  const handlePrintMacOsNow = async () => {
    if (items.length === 0 || isPrinting) return;
    setIsPrinting(true);
    try {
      const { contentCanvas, contentW } = buildContentStripBitmap(
        items,
        stripSettings.tapeWidth,
        templates,
        timelineFallbackCtx,
        settings.defThreshold
      );
      const totalCols = stripSettings.startMarginPx + contentW + stripSettings.endMarginPx;
      setPrintStatus({ msg: t('printing', { px: totalCols }), tone: 'info' });
      await printStripViaMacOsSystemPrint(contentCanvas, stripSettings);
      setPrintStatus({ msg: t('printDone'), tone: 'ok' });
    } catch (err) {
      setPrintStatus({ msg: err instanceof Error ? err.message : String(err), tone: 'err' });
    } finally {
      setIsPrinting(false);
    }
  };

  const handleExportStripPng = () => {
    if (items.length === 0) return;
    const { contentCanvas } = buildContentStripBitmap(
      items,
      stripSettings.tapeWidth,
      templates,
      timelineFallbackCtx,
      settings.defThreshold
    );
    exportStripAsPng(contentCanvas, stripSettings, activeSessionName);
    setPrintStatus({ msg: t('savedProjectMsg'), tone: 'ok' });
  };

  const handlePrintStrip = async () => {
    if (!printerConn || items.length === 0 || isPrinting) return;
    setIsPrinting(true);
    try {
      const { contentCanvas, contentW } = buildContentStripBitmap(
        items,
        stripSettings.tapeWidth,
        templates,
        timelineFallbackCtx,
        settings.defThreshold
      );
      const totalCols = stripSettings.startMarginPx + contentW + stripSettings.endMarginPx;
      setPrintStatus({ msg: t('printing', { px: totalCols }), tone: 'info' });
      await printBitmapWithConnection(printerConn, contentCanvas, stripSettings, settings);
      setPrintStatus({ msg: t('printDone'), tone: 'ok' });
    } catch (err) {
      setPrintStatus({
        msg: `Print error: ${err instanceof Error ? err.message : String(err)}`,
        tone: 'err',
      });
    } finally {
      setIsPrinting(false);
    }
  };

  const isPrinterReady = useMemo(() => {
    if (!printerConn) return false;
    if (printerConn.transport === 'macos_print') return true;
    return !!printerConn.device.opened;
  }, [printerConn]);

  // Download self-contained offline HTML
  const handleDownloadOfflineHtml = async () => {
    try {
      if (window.location.protocol === 'file:') {
        const html = `<!doctype html>\n${document.documentElement.outerHTML}`;
        downloadBlob(`${APP_FILE_BASE}.html`, html, 'text/html;charset=utf-8');
        setPrintStatus({ msg: t('offlineHtmlReady'), tone: 'ok' });
        return;
      }
      const res = await fetch(`/${APP_FILE_BASE}.html`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Offline bundle not found');
      const htmlText = await res.text();
      downloadBlob(`${APP_FILE_BASE}.html`, htmlText, 'text/html;charset=utf-8');
      setPrintStatus({ msg: t('offlineHtmlReady'), tone: 'ok' });
    } catch (err) {
      setPrintStatus({
        msg: err instanceof Error ? err.message : String(err),
        tone: 'err',
      });
    }
  };

  // Resizable splitters
  const startSplitterDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    axis: 'h' | 'vLeft' | 'vRight'
  ) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const onMove = (ev: PointerEvent) => {
      if (axis === 'h') {
        const headerH = 84; // TopBar (48) + SessionTabsBar (36)
        const h = Math.max(152, Math.min(window.innerHeight * 0.52, ev.clientY - headerH));
        setLayoutSizes((prev) => ({ ...prev, timelineH: Math.round(h) }));
      } else if (axis === 'vLeft') {
        const w = Math.max(190, Math.min(window.innerWidth * 0.42, ev.clientX));
        setLayoutSizes((prev) => ({ ...prev, listW: Math.round(w) }));
      } else {
        const w = Math.max(230, Math.min(window.innerWidth * 0.44, window.innerWidth - ev.clientX));
        setLayoutSizes((prev) => ({ ...prev, inspW: Math.round(w) }));
      }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleDeleteSelectedBlocks = () => {
    if (selectedBlockIds.size === 0) return;
    pushHistory();
    const firstIdx = items.findIndex((it) => selectedBlockIds.has(it.id));
    const remaining = items.filter((it) => !selectedBlockIds.has(it.id));
    setItems(remaining);
    if (remaining.length > 0 && firstIdx >= 0) {
      setSelectedBlockIds(new Set([remaining[Math.min(firstIdx, remaining.length - 1)].id]));
    } else {
      setSelectedBlockIds(new Set());
    }
  };

  const gridSettings: GridSettings = {
    gridEnabled: settings.gridEnabled,
    snapEnabled: settings.snapEnabled,
    gridSizePx: settings.gridSizePx,
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#f4f6f9] dark:bg-[#0e1116] text-slate-900 dark:text-slate-100">
      <TopBar
        t={t}
        lang={settings.lang}
        theme={settings.theme}
        canUndo={historyMeta.canUndo}
        canRedo={historyMeta.canRedo}
        canPrint={isPrinterReady && items.length > 0 && !isPrinting}
        isConnected={isPrinterReady}
        connMessage={connStatus.msg || t('statusDisconnected')}
        connTone={isPrinterReady ? 'ok' : connStatus.tone}
        printMessage={printStatus.msg}
        printTone={printStatus.tone}
        onConnect={() => setPrinterModalOpen(true)}
        onPrint={handlePrintStrip}
        onUndo={performUndo}
        onRedo={performRedo}
        onQuickAddImage={() => imgFileInputRef.current?.click()}
        onOpenProject={() => projFileInputRef.current?.click()}
        onSaveProject={() => {
          const json = JSON.stringify(serializeProjectData({ strip: stripSettings, templates, items }), null, 2);
          const safe = activeSessionName.replace(/[^a-z0-9_-]+/gi, '_');
          downloadBlob(`${APP_FILE_BASE}_${safe}.json`, json, 'application/json');
          setPrintStatus({ msg: t('savedProjectMsg'), tone: 'ok' });
        }}
        onExportWorkspaceBackup={handleExportWorkspaceBackup}
        onImportWorkspaceBackup={() => workspaceBackupInputRef.current?.click()}
        onDownloadOfflineHtml={handleDownloadOfflineHtml}
        onClearStrip={() => {
          pushHistory();
          setItems([]);
          setSelectedBlockIds(new Set());
          setSelectedObjectIds(new Set());
        }}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        onDownloadMd={() =>
          downloadBlob(`${APP_FILE_BASE}.md`, buildHelpMarkdown(settings.lang), 'text/markdown;charset=utf-8')
        }
        onToggleTheme={() =>
          setSettings((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }))
        }
        onChangeLang={(lang: Language) => setSettings((prev) => ({ ...prev, lang }))}
      />

      {/* Multi-Session Tabs Bar + Saved Catalog Drawer Trigger */}
      <SessionTabsBar
        t={t}
        sessions={sessions.map((s) =>
          s.id === activeSessionId ? { ...s, strip: stripSettings } : s
        )}
        activeSessionId={activeSessionId}
        catalogCount={catalog.length}
        onSelectSession={handleSelectSession}
        onCreateSession={handleCreateSession}
        onRenameSession={handleRenameSession}
        onDuplicateSession={handleDuplicateSession}
        onCloseSession={handleCloseSession}
        onOpenCatalog={() => setCatalogOpen(true)}
      />

      {/* Hidden File Inputs */}
      <input
        ref={imgFileInputRef}
        type="file"
        accept="image/*,.json"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) handleDropFilesAt(e.target.files, -1);
          e.target.value = '';
        }}
      />
      <input
        ref={layerImgFileInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) attachImageFileAsLayer(f);
          e.target.value = '';
        }}
      />
      <input
        ref={projFileInputRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          if (e.target.files?.length) handleDropFilesAt(e.target.files, -1);
          e.target.value = '';
        }}
      />
      <input
        ref={workspaceBackupInputRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImportWorkspaceBackupFile(f);
          e.target.value = '';
        }}
      />

      {/* Main Workspace */}
      <div className={`flex-1 min-h-0 flex overflow-hidden ${listUnderTimeline ? 'flex-col' : 'flex-row'}`}>
        <StripSidebar
          t={t}
          items={items}
          templates={templates}
          selectedIds={selectedBlockIds}
          listWidth={layoutSizes.listW}
          listUnderTimeline={listUnderTimeline}
          fallbackCtx={timelineFallbackCtx}
          defThreshold={settings.defThreshold}
          renderTick={renderTick}
          onToggleListPosition={() => setListUnderTimeline((v) => !v)}
          onSelectChange={(next) => setSelectedBlockIds(next)}
          onSelectPreset={(mode) => {
            if (mode === 'all') setSelectedBlockIds(new Set(items.map((i) => i.id)));
            else if (mode === 'spacers') setSelectedBlockIds(new Set(items.filter((i) => i.type === 'spacer').map((i) => i.id)));
            else if (mode === 'labels') setSelectedBlockIds(new Set(items.filter((i) => i.type === 'label').map((i) => i.id)));
            else setSelectedBlockIds(new Set());
          }}
          onMoveItem={(fromIdx, toIdx) => {
            if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= items.length || toIdx >= items.length) return;
            pushHistory();
            setItems((prev) => {
              const copy = [...prev];
              const [moved] = copy.splice(fromIdx, 1);
              copy.splice(toIdx, 0, moved);
              return copy;
            });
          }}
          onDeleteItem={(itemId) => {
            pushHistory();
            setItems((prev) => prev.filter((it) => it.id !== itemId));
            setSelectedBlockIds((prev) => {
              const next = new Set(prev);
              next.delete(itemId);
              return next;
            });
          }}
          onDeleteSelected={handleDeleteSelectedBlocks}
          onDropFilesAt={(files, slot) => handleDropFilesAt(files, slot)}
          onScrollTimelineToItem={(id) => setScrollToItemReq({ id, nonce: Date.now() })}
        />

        {!listUnderTimeline && (
          <div
            onPointerDown={(e) => startSplitterDrag(e, 'vLeft')}
            onDoubleClick={() => setLayoutSizes((prev) => ({ ...prev, listW: 255 }))}
            title="Drag to resize list width (double-click to reset)"
            className="w-1.5 shrink-0 cursor-col-resize bg-transparent hover:bg-blue-500/60 transition-colors"
          />
        )}

        {/* Right Stage: Timeline + Bottom Studio/Inspector */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          <StripTimeline
            t={t}
            height={layoutSizes.timelineH}
            items={items}
            templates={templates}
            stripSettings={stripSettings}
            selectedIds={selectedBlockIds}
            quickSpacerPx={quickSpacerPx}
            quickCutStyle={quickCutStyle}
            fallbackCtx={timelineFallbackCtx}
            defThreshold={settings.defThreshold}
            renderTick={renderTick}
            sessionId={activeSessionId}
            scrollToItemRequest={scrollToItemReq}
            onChangeTapeWidth={(tape: TapeWidthKey) => {
              pushHistory();
              setStripSettings((prev) => ({ ...prev, tapeWidth: tape }));
              const specs = getTapeSpecs(tape);
              const maxTab = MAX_HEAD_BYTES - specs.bytesPerLine;
              setSettings((prev) => ({ ...prev, dotTab: Math.min(specs.defaultDotTab, maxTab) }));
            }}
            onChangeMargin={(which, px) => {
              pushHistory();
              setStripSettings((prev) => ({ ...prev, [which]: px }));
            }}
            onChangeQuickSpacer={(px, style) => {
              setQuickSpacerPx(px);
              setQuickCutStyle(style);
            }}
            onAddSpacer={() => {
              pushHistory();
              const sp = createSpacerItem(quickSpacerPx, quickCutStyle);
              setItems((prev) => [...prev, sp]);
              setSelectedBlockIds(new Set([sp.id]));
            }}
            onInsertSpacersBetween={() => {
              const labelsOnly = items.filter((it) => it.type !== 'spacer');
              if (labelsOnly.length < 2) return;
              pushHistory();
              const rebuilt: StripItem[] = [];
              labelsOnly.forEach((it, idx) => {
                rebuilt.push(it);
                if (idx < labelsOnly.length - 1) rebuilt.push(createSpacerItem(quickSpacerPx, quickCutStyle));
              });
              setItems(rebuilt);
            }}
            onSelectAllSpacers={() => {
              setSelectedBlockIds(new Set(items.filter((i) => i.type === 'spacer').map((i) => i.id)));
            }}
            onApplyAllSpacers={() => {
              pushHistory();
              setItems((prev) =>
                prev.map((it) =>
                  it.type === 'spacer'
                    ? { ...it, widthPx: quickSpacerPx, cutStyle: quickCutStyle, cutMark: quickCutStyle !== 'blank' }
                    : it
                )
              );
            }}
            onRemoveAllSpacers={() => {
              pushHistory();
              setItems((prev) => prev.filter((it) => it.type !== 'spacer'));
            }}
            onSelectChange={(next) => setSelectedBlockIds(next)}
            onMoveItem={(fromIdx, toIdx) => {
              if (fromIdx === toIdx) return;
              pushHistory();
              setItems((prev) => {
                const copy = [...prev];
                const [moved] = copy.splice(fromIdx, 1);
                copy.splice(toIdx, 0, moved);
                return copy;
              });
            }}
            onDeleteSelected={handleDeleteSelectedBlocks}
            onDropFilesAt={(files, slot) => handleDropFilesAt(files, slot)}
          />

          <div
            onPointerDown={(e) => startSplitterDrag(e, 'h')}
            onDoubleClick={() => setLayoutSizes((prev) => ({ ...prev, timelineH: 215 }))}
            title="Drag to resize timeline height (double-click to reset)"
            className="h-1.5 shrink-0 cursor-row-resize bg-transparent hover:bg-blue-500/60 transition-colors"
          />

          <div className="flex-1 min-h-0 flex overflow-hidden">
            {/* Center Pane: Program Monitor + Batch Data Studio */}
            <main className="flex-1 min-w-[280px] h-full overflow-y-auto p-3 flex flex-col gap-3">
              <ProgramMonitor
                t={t}
                tapeWidth={stripSettings.tapeWidth}
                activeLabel={activeLabel}
                activeLabelIndex={activeLabelIndex}
                linkedSiblingCount={linkedSiblingCount}
                templates={templates}
                selectedObjectIds={selectedObjectIds}
                gridSettings={gridSettings}
                fallbackCtx={monitorFallbackCtx}
                defThreshold={settings.defThreshold}
                renderTick={renderTick}
                batchCount={batch.records.length}
                previewRecordIdx={batch.previewRecordIdx}
                previewRowSummary={previewRowSummary}
                hasMappedPlaceholders={hasMappedPlaceholders}
                dataPreviewActive={forceDataPreview}
                onPrevRecord={() => {
                  setForceDataPreview(true);
                  setBatch((prev) => ({
                    ...prev,
                    previewRecordIdx:
                      prev.records.length ? (prev.previewRecordIdx - 1 + prev.records.length) % prev.records.length : 0,
                  }));
                }}
                onNextRecord={() => {
                  setForceDataPreview(true);
                  setBatch((prev) => ({
                    ...prev,
                    previewRecordIdx: prev.records.length ? (prev.previewRecordIdx + 1) % prev.records.length : 0,
                  }));
                }}
                onAutoMapColumns={handleAutoMapColumns}
                onCreateStarterLabel={handleCreateStarterLabel}
                onAddObject={handleAddObjectToLabel}
                onSelectObjectIds={setSelectedObjectIds}
                onGroupSelected={handleGroupSelected}
                onUngroupSelected={handleUngroupSelected}
                onUpdateLabelObjects={updateActiveLabelObjects}
                onUpdateLabelProps={updateActiveLabelProps}
                onChangeGridSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
                onDropImageOntoLabel={(file) => attachImageFileAsLayer(file)}
              />

              <BatchDataPanel
                t={t}
                batch={batch}
                linkBatch={linkBatch}
                addSpacers={addSpacersBatch}
                hasMappedPlaceholders={hasMappedPlaceholders}
                onChangeLinkBatch={setLinkBatch}
                onChangeAddSpacers={setAddSpacersBatch}
                onPasteTextChange={(txt) => {
                  const mat = txt.trim() ? parseMatrixWithMode(txt, batch.delimiter) : [];
                  updateBatchFromMatrix(txt, mat, batch.direction, batch.delimiter, batch.hasHeader);
                }}
                onDirectionChange={(dir) =>
                  updateBatchFromMatrix(batch.rawText, batch.rawMatrix, dir, batch.delimiter, batch.hasHeader)
                }
                onDelimiterChange={(delim) => {
                  const mat = batch.rawText.trim() ? parseMatrixWithMode(batch.rawText, delim) : [];
                  updateBatchFromMatrix(batch.rawText, mat, batch.direction, delim, batch.hasHeader);
                }}
                onHasHeaderChange={(hasHeader) =>
                  updateBatchFromMatrix(batch.rawText, batch.rawMatrix, batch.direction, batch.delimiter, hasHeader)
                }
                onToggleRowChecked={(rIdx) =>
                  setBatch((prev) => {
                    const s = new Set(prev.checkedRows);
                    if (s.has(rIdx)) s.delete(rIdx);
                    else s.add(rIdx);
                    return { ...prev, checkedRows: Array.from(s) };
                  })
                }
                onSelectPreviewRow={(rIdx) => {
                  setForceDataPreview(true);
                  setBatch((prev) => ({ ...prev, previewRecordIdx: rIdx }));
                }}
                onChooseDataFile={handleDataFile}
                onClearData={() => {
                  setForceDataPreview(false);
                  setBatch(createEmptyBatchState());
                }}
                onInsertVariableChip={handleInsertVariableChip}
                onAutoMapColumns={handleAutoMapColumns}
                onBatchAddRows={handleBatchAddRows}
              />
            </main>

            <div
              onPointerDown={(e) => startSplitterDrag(e, 'vRight')}
              onDoubleClick={() => setLayoutSizes((prev) => ({ ...prev, inspW: 320 }))}
              title="Drag to resize inspector width (double-click to reset)"
              className="w-1.5 shrink-0 cursor-col-resize bg-transparent hover:bg-blue-500/60 transition-colors"
            />

            <InspectorPanel
              t={t}
              width={layoutSizes.inspW}
              items={items}
              templates={templates}
              stripSettings={stripSettings}
              selectedBlockIds={selectedBlockIds}
              selectedObjectIds={selectedObjectIds}
              batchHeaders={batch.headers}
              defSpacerPx={settings.defSpacerPx}
              onSelectObjectIds={setSelectedObjectIds}
              onGroupSelected={handleGroupSelected}
              onUngroupSelected={handleUngroupSelected}
              onUpdateLabelObjects={updateActiveLabelObjects}
              onUpdateBlockCopies={(itemId, copies) => {
                pushHistory();
                setItems((prev) =>
                  prev.map((it) => (it.id === itemId && it.type === 'label' ? { ...it, copies } : it))
                );
              }}
              onUpdateSpacer={(itemId, patch: Partial<SpacerStripItem>) => {
                pushHistory();
                setItems((prev) =>
                  prev.map((it) => (it.id === itemId && it.type === 'spacer' ? { ...it, ...patch } : it))
                );
              }}
              onApplySpacerToAll={(widthPx, cutStyle) => {
                pushHistory();
                setItems((prev) =>
                  prev.map((it) =>
                    it.type === 'spacer' ? { ...it, widthPx, cutStyle, cutMark: cutStyle !== 'blank' } : it
                  )
                );
              }}
              onUpdateLinkedRecordCell={(itemId, key, val) => {
                pushHistory();
                setItems((prev) =>
                  prev.map((it) =>
                    it.id === itemId && it.type === 'label'
                      ? { ...it, recordData: { ...(it.recordData || {}), [key]: val } }
                      : it
                  )
                );
              }}
              onUnlinkLabel={(itemId) => {
                const target = items.find((it) => it.id === itemId);
                if (!target || target.type !== 'label') return;
                pushHistory();
                const baked = resolveLabelItem(target, templates, timelineFallbackCtx);
                setItems((prev) =>
                  prev.map((it) =>
                    it.id === itemId && it.type === 'label'
                      ? {
                          ...it,
                          templateId: null,
                          recordData: null,
                          widthMode: baked.widthMode,
                          fixedWidthPx: baked.fixedWidthPx,
                          border: baked.border,
                          freeObjects: JSON.parse(JSON.stringify(baked.freeObjects)),
                        }
                      : it
                  )
                );
              }}
              onLinkSelectedLabels={() => {
                const selectedLabels = items.filter(
                  (it): it is LabelStripItem => it.type === 'label' && selectedBlockIds.has(it.id)
                );
                if (selectedLabels.length < 2) return;
                pushHistory();
                const base = resolveLabelItem(selectedLabels[0], templates, timelineFallbackCtx);
                const tplId = genId('tpl');
                setTemplates((prev) => ({
                  ...prev,
                  [tplId]: {
                    id: tplId,
                    name: `Group ${Object.keys(prev).length + 1}`,
                    widthMode: base.widthMode,
                    fixedWidthPx: base.fixedWidthPx,
                    border: base.border,
                    freeObjects: JSON.parse(JSON.stringify(base.freeObjects)),
                  },
                }));
                setItems((prev) =>
                  prev.map((it) =>
                    it.type === 'label' && selectedBlockIds.has(it.id)
                      ? { ...it, templateId: tplId, recordData: it.recordData || {} }
                      : it
                  )
                );
              }}
              onBatchApplySpacers={(widthPx, cutStyle) => {
                pushHistory();
                setItems((prev) =>
                  prev.map((it) =>
                    it.type === 'spacer' && selectedBlockIds.has(it.id)
                      ? { ...it, widthPx, cutStyle, cutMark: cutStyle !== 'blank' }
                      : it
                  )
                );
              }}
              onBatchApplyCopies={(copies) => {
                pushHistory();
                setItems((prev) =>
                  prev.map((it) =>
                    it.type === 'label' && selectedBlockIds.has(it.id) ? { ...it, copies } : it
                  )
                );
              }}
              onDeleteSelectedBlocks={handleDeleteSelectedBlocks}
              onFocusTextInput={(el) => {
                lastFocusedInputRef.current = el;
              }}
            />
          </div>
        </div>
      </div>

      {/* Slide-out Saved Label Catalog Drawer */}
      <CatalogDrawer
        open={catalogOpen}
        t={t}
        entries={catalog}
        activeLabel={activeLabel}
        activeSessionName={activeSessionName}
        activeTapeWidth={stripSettings.tapeWidth}
        defThreshold={settings.defThreshold}
        onClose={() => setCatalogOpen(false)}
        onSaveCurrentLabel={handleSaveCurrentLabelToCatalog}
        onSaveCurrentSession={handleSaveCurrentSessionToCatalog}
        onInsertEntry={handleInsertCatalogEntry}
        onOpenEntryAsSession={handleOpenCatalogEntryAsSession}
        onDeleteEntry={(id) => setCatalog((prev) => prev.filter((e) => e.id !== id))}
        onExportCatalog={handleExportCatalog}
        onImportCatalog={handleImportCatalogFile}
      />

      {/* macOS / Windows Printer Connection & Safari Print Modal */}
      <PrinterModal
        open={printerModalOpen}
        t={t}
        connection={printerConn}
        connMessage={connStatus.msg}
        connTone={connStatus.tone}
        settings={settings}
        hasItems={items.length > 0}
        onClose={() => setPrinterModalOpen(false)}
        onConnectWebHid={handleConnectWebHid}
        onConnectWebUsb={handleConnectWebUsb}
        onSelectMacOsPrint={handleSelectMacOsPrint}
        onPrintMacOsNow={handlePrintMacOsNow}
        onExportPng={handleExportStripPng}
        onDownloadOfflineHtml={handleDownloadOfflineHtml}
        onChangeSetting={(key, value) => setSettings((prev) => ({ ...prev, [key]: value }))}
      />

      {/* Settings & Help Modals */}
      <SettingsModal
        t={t}
        open={settingsOpen}
        settings={settings}
        tapeWidth={stripSettings.tapeWidth}
        onChangeSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
        onExportSettings={() =>
          downloadBlob(
            `${APP_FILE_BASE}_Settings.json`,
            JSON.stringify({ app: 'LabelMakerSettings', version: APP_VERSION, settings }, null, 2),
            'application/json'
          )
        }
        onImportSettingsFile={async (file) => {
          try {
            const parsed = JSON.parse(await file.text());
            const incoming = parsed.settings || parsed;
            setSettings({ ...DEFAULT_SETTINGS, ...incoming });
            setPrintStatus({ msg: t('settingsSavedMsg'), tone: 'ok' });
          } catch (err) {
            setPrintStatus({
              msg: err instanceof Error ? err.message : String(err),
              tone: 'err',
            });
          }
        }}
        onResetDefaults={() => {
          const specs = getTapeSpecs(stripSettings.tapeWidth);
          setSettings((prev) => ({
            ...DEFAULT_SETTINGS,
            lang: prev.lang,
            theme: prev.theme,
            dotTab: specs.defaultDotTab,
          }));
          setQuickSpacerPx(DEFAULT_SETTINGS.defSpacerPx);
          setQuickCutStyle(DEFAULT_SETTINGS.defCutStyle);
        }}
        onClose={() => setSettingsOpen(false)}
      />

      <HelpModal
        t={t}
        lang={settings.lang}
        open={helpOpen}
        onDownloadMd={() =>
          downloadBlob(`${APP_FILE_BASE}.md`, buildHelpMarkdown(settings.lang), 'text/markdown;charset=utf-8')
        }
        onClose={() => setHelpOpen(false)}
      />
    </div>
  );
}
