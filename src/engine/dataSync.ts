import type {
  BatchDataState,
  DataSourceConfig,
  PrintLedgerEntry,
  RowSyncStatus,
} from '../types';
import { parseDelimitedText, parseXlsxFile } from './xlsxParser';

export interface LiveFileHandle {
  name: string;
  getFile: () => Promise<File>;
}

export interface RowEvaluation {
  rowIdx: number;
  rowKey: string;
  contentHash: string;
  recordMap: Record<string, string>;
  status: RowSyncStatus;
  changedFields: string[];
  ledgerEntry?: PrintLedgerEntry;
}

export interface BatchEvaluationSummary {
  effectiveKeyColumn: string;
  rows: RowEvaluation[];
  newCount: number;
  updatedCount: number;
  printedCount: number;
}

export function createDefaultDataSourceConfig(): DataSourceConfig {
  return {
    mode: 'manual',
    sourceLabel: '',
    url: '',
    keyColumn: '__auto__',
    autoPollSec: 0,
    lastCheckedAt: null,
    lastFileModifiedMs: null,
  };
}

/**
 * Strips any in-memory auth header credentials before persisting to localStorage
 * or exporting project JSON files.
 */
export function stripDataSourceSecrets(batch: BatchDataState): BatchDataState {
  const cfg = batch.sourceConfig || createDefaultDataSourceConfig();
  return {
    ...batch,
    sourceConfig: {
      mode: cfg.mode || 'manual',
      sourceLabel: cfg.sourceLabel || '',
      url: cfg.url || '',
      keyColumn: cfg.keyColumn || '__auto__',
      autoPollSec: Number.isFinite(cfg.autoPollSec) ? cfg.autoPollSec : 0,
      lastCheckedAt: cfg.lastCheckedAt || null,
      lastFileModifiedMs: cfg.lastFileModifiedMs ?? null,
    },
    printLedger: batch.printLedger ? { ...batch.printLedger } : {},
  };
}

export function sanitizeBatchState(raw?: Partial<BatchDataState> | null): BatchDataState {
  const defCfg = createDefaultDataSourceConfig();
  const rawCfg = raw?.sourceConfig;
  const sourceConfig: DataSourceConfig = {
    mode:
      rawCfg?.mode === 'local_file' || rawCfg?.mode === 'url' ? rawCfg.mode : 'manual',
    sourceLabel: typeof rawCfg?.sourceLabel === 'string' ? rawCfg.sourceLabel : defCfg.sourceLabel,
    url: typeof rawCfg?.url === 'string' ? rawCfg.url : defCfg.url,
    keyColumn: typeof rawCfg?.keyColumn === 'string' && rawCfg.keyColumn ? rawCfg.keyColumn : '__auto__',
    autoPollSec: Number.isFinite(rawCfg?.autoPollSec) ? Math.max(0, Number(rawCfg?.autoPollSec)) : 0,
    lastCheckedAt: typeof rawCfg?.lastCheckedAt === 'string' ? rawCfg.lastCheckedAt : null,
    lastFileModifiedMs:
      typeof rawCfg?.lastFileModifiedMs === 'number' ? rawCfg.lastFileModifiedMs : null,
  };

  const printLedger: Record<string, PrintLedgerEntry> = {};
  if (raw?.printLedger && typeof raw.printLedger === 'object') {
    for (const [k, entry] of Object.entries(raw.printLedger)) {
      if (!entry || typeof entry !== 'object') continue;
      printLedger[k] = {
        rowKey: String(entry.rowKey || k),
        contentHash: String(entry.contentHash || ''),
        lastPrintedAt: String(entry.lastPrintedAt || new Date().toISOString()),
        printCount: Math.max(1, Number(entry.printCount) || 1),
        lastValues:
          entry.lastValues && typeof entry.lastValues === 'object'
            ? { ...entry.lastValues }
            : undefined,
      };
    }
  }

  return {
    rawText: typeof raw?.rawText === 'string' ? raw.rawText : '',
    rawMatrix: Array.isArray(raw?.rawMatrix) ? raw.rawMatrix : [],
    direction: raw?.direction === 'cols' ? 'cols' : 'rows',
    delimiter: raw?.delimiter || 'auto',
    hasHeader: !!raw?.hasHeader,
    headers: Array.isArray(raw?.headers) ? raw.headers : [],
    records: Array.isArray(raw?.records) ? raw.records : [],
    checkedRows: Array.isArray(raw?.checkedRows) ? raw.checkedRows : [],
    previewRecordIdx: Number.isFinite(raw?.previewRecordIdx) ? Number(raw?.previewRecordIdx) : 0,
    statusMessage: typeof raw?.statusMessage === 'string' ? raw.statusMessage : '',
    statusIsError: !!raw?.statusIsError,
    sourceConfig,
    printLedger,
  };
}

export function supportsLiveLocalFile(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as unknown as { showOpenFilePicker?: unknown }).showOpenFilePicker === 'function'
  );
}

export async function pickLocalLiveFile(): Promise<{ handle: LiveFileHandle; file: File } | null> {
  if (!supportsLiveLocalFile()) return null;
  const picker = (
    window as unknown as {
      showOpenFilePicker: (opts: unknown) => Promise<LiveFileHandle[]>;
    }
  ).showOpenFilePicker;

  try {
    const [handle] = await picker({
      multiple: false,
      types: [
        {
          description: 'Spreadsheets & Data (.xlsx, .csv, .tsv, .json)',
          accept: {
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
            'text/csv': ['.csv'],
            'text/tab-separated-values': ['.tsv'],
            'application/json': ['.json'],
            'text/plain': ['.txt'],
          },
        },
      ],
    });
    if (!handle) return null;
    const file = await handle.getFile();
    return { handle, file };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return null;
    }
    throw err;
  }
}

function stringifyCellValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (Array.isArray(val)) {
    return val
      .map((item) => stringifyCellValue(item))
      .filter(Boolean)
      .join(', ');
  }
  if (typeof val === 'object') {
    // SharePoint / Lookup / User objects often carry Title, LookupValue, DisplayName, or Name
    const o = val as Record<string, unknown>;
    for (const k of ['Title', 'LookupValue', 'DisplayName', 'Name', 'Email', 'label', 'name', 'value']) {
      if (typeof o[k] === 'string' || typeof o[k] === 'number') {
        return String(o[k]).trim();
      }
    }
    try {
      return JSON.stringify(val);
    } catch {
      return '';
    }
  }
  return String(val);
}

function flattenRecordObject(item: Record<string, unknown>): Record<string, string> {
  const flat: Record<string, string> = {};
  // Unwrap SharePoint Graph / Airtable `{ id, fields: { ... } }` structure if present
  if (item.fields && typeof item.fields === 'object' && !Array.isArray(item.fields)) {
    if (item.id !== undefined && item.id !== null) {
      flat['id'] = stringifyCellValue(item.id);
    }
    for (const [fk, fv] of Object.entries(item.fields as Record<string, unknown>)) {
      if (fk.startsWith('@odata') || fk.startsWith('__metadata')) continue;
      flat[fk] = stringifyCellValue(fv);
    }
    return flat;
  }

  for (const [k, v] of Object.entries(item)) {
    if (k.startsWith('@odata') || k.startsWith('__metadata')) continue;
    flat[k] = stringifyCellValue(v);
  }
  return flat;
}

/**
 * Parses JSON payloads from REST APIs, SharePoint/OData (`{ value: [...] }`),
 * Graph/Airtable (`{ records: [...] }`), or raw JSON arrays into a tabular matrix.
 */
export function parseJsonToMatrix(jsonText: string): string[][] {
  const parsed: unknown = JSON.parse(jsonText);

  let arr: unknown[] | null = null;
  if (Array.isArray(parsed)) {
    arr = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    for (const key of ['value', 'data', 'items', 'records', 'rows', 'results']) {
      if (Array.isArray(obj[key])) {
        arr = obj[key] as unknown[];
        break;
      }
    }
    // SharePoint REST v1 `{ d: { results: [...] } }`
    if (!arr && obj.d && typeof obj.d === 'object' && Array.isArray((obj.d as Record<string, unknown>).results)) {
      arr = (obj.d as Record<string, unknown>).results as unknown[];
    }
    if (!arr) {
      arr = [obj];
    }
  }

  if (!arr || arr.length === 0) return [];

  // Array of arrays (e.g. Google Sheets Values API `values: [[...], [...]]`)
  if (Array.isArray(arr[0])) {
    const rows = arr.map((r) =>
      Array.isArray(r) ? r.map((cell) => stringifyCellValue(cell)) : [stringifyCellValue(r)]
    );
    const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 0);
    return rows.map((r) => Array.from({ length: maxCols }, (_, i) => r[i] || ''));
  }

  // Array of objects
  const flatObjects: Record<string, string>[] = [];
  const headerSet = new Set<string>();
  for (const item of arr) {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const flat = flattenRecordObject(item as Record<string, unknown>);
      flatObjects.push(flat);
      for (const k of Object.keys(flat)) headerSet.add(k);
    } else {
      flatObjects.push({ Value: stringifyCellValue(item) });
      headerSet.add('Value');
    }
  }

  const headers = Array.from(headerSet);
  if (headers.length === 0) return [];
  const rows = flatObjects.map((obj) => headers.map((h) => obj[h] ?? ''));
  return [headers, ...rows];
}

export function matrixToTsv(matrix: string[][]): string {
  return matrix.map((r) => r.join('\t')).join('\n');
}

export async function parseUploadedDataFile(file: File): Promise<{
  matrix: string[][];
  rawText: string;
  suggestedHasHeader: boolean;
}> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xlsx')) {
    const buf = await file.arrayBuffer();
    const matrix = await parseXlsxFile(buf);
    return {
      matrix,
      rawText: matrixToTsv(matrix),
      suggestedHasHeader: matrix.length > 1,
    };
  }

  const text = await file.text();
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (lower.endsWith('.json') || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const matrix = parseJsonToMatrix(trimmed);
      if (matrix.length > 0) {
        return {
          matrix,
          rawText: matrixToTsv(matrix),
          suggestedHasHeader: matrix.length > 1,
        };
      }
    } catch {
      if (lower.endsWith('.json')) {
        throw new Error('Invalid JSON data file');
      }
    }
  }

  const matrix = parseDelimitedText(text);
  return {
    matrix,
    rawText: text,
    suggestedHasHeader: matrix.length > 1,
  };
}

/**
 * Normalizes a pasted Google Sheets sharing link into its direct CSV export URL
 * when applicable, leaving published CSV, SharePoint, OData, and REST URLs untouched.
 */
export function normalizeExternalDataUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const gsMatch = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)(?:\/edit[^#?]*)?(?:[?#](.*))?$/i.exec(
    trimmed
  );
  if (gsMatch && !trimmed.includes('/export') && !trimmed.includes('output=csv')) {
    const docId = gsMatch[1];
    const extra = gsMatch[2] || '';
    const gidMatch = /gid=(\d+)/i.exec(extra);
    const gidParam = gidMatch ? `&gid=${gidMatch[1]}` : '';
    return `https://docs.google.com/spreadsheets/d/${docId}/export?format=csv${gidParam}`;
  }
  return trimmed;
}

export async function fetchUrlDataSource(
  rawUrl: string,
  authHeaderName?: string,
  authHeaderValue?: string
): Promise<{
  matrix: string[][];
  rawText: string;
  suggestedHasHeader: boolean;
  sourceLabel: string;
}> {
  const normalizedUrl = normalizeExternalDataUrl(rawUrl);
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(normalizedUrl);
  } catch {
    throw new Error('Enter a valid http:// or https:// URL');
  }
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are supported');
  }

  const headers: Record<string, string> = {
    Accept: 'application/json, text/csv, text/tab-separated-values, text/plain, */*',
  };
  const hName = (authHeaderName || '').trim();
  const hVal = (authHeaderValue || '').trim();
  if (hName && hVal) {
    headers[hName] = hVal;
  }

  const res = await fetch(normalizedUrl, {
    method: 'GET',
    headers,
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText || 'request failed'}`);
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const pathLower = parsedUrl.pathname.toLowerCase();
  const sourceLabel = `${parsedUrl.hostname}${parsedUrl.pathname.length > 26 ? parsedUrl.pathname.slice(0, 26) + '…' : parsedUrl.pathname}`;

  const buf = await res.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const isZipMagic =
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04;

  if (
    isZipMagic ||
    pathLower.endsWith('.xlsx') ||
    contentType.includes('spreadsheetml')
  ) {
    const matrix = await parseXlsxFile(buf);
    return {
      matrix,
      rawText: matrixToTsv(matrix),
      suggestedHasHeader: matrix.length > 1,
      sourceLabel,
    };
  }

  const text = new TextDecoder('utf-8').decode(bytes);
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (
    contentType.includes('json') ||
    pathLower.endsWith('.json') ||
    trimmed.startsWith('[') ||
    trimmed.startsWith('{')
  ) {
    try {
      const matrix = parseJsonToMatrix(trimmed);
      if (matrix.length > 0) {
        return {
          matrix,
          rawText: matrixToTsv(matrix),
          suggestedHasHeader: matrix.length > 1,
          sourceLabel,
        };
      }
    } catch {
      if (contentType.includes('json') || pathLower.endsWith('.json')) {
        throw new Error('Endpoint returned invalid JSON');
      }
    }
  }

  if (trimmed.toLowerCase().startsWith('<!doctype html') || trimmed.toLowerCase().startsWith('<html')) {
    throw new Error('Endpoint returned an HTML login page instead of CSV/JSON data');
  }

  const matrix = parseDelimitedText(text);
  return {
    matrix,
    rawText: text,
    suggestedHasHeader: matrix.length > 1,
    sourceLabel,
  };
}

/**
 * Deterministic 64-bit hex fingerprint (two independent FNV-1a 32-bit hashes)
 * used to detect any column value changes in data rows.
 */
export function fnv1aHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

export function detectDefaultKeyColumn(headers: string[]): string {
  if (!headers.length) return '__row__';
  const patterns = [
    /^(id|row.?id|item.?id|asset.?id)$/i,
    /^(sku|code|serial|serial.?no|barcode|qr|part.?no|tag|key)$/i,
    /^(name|title|item|product|label)$/i,
  ];
  for (const re of patterns) {
    const found = headers.find((h) => re.test(h.trim()));
    if (found) return found;
  }
  return headers[0];
}

export function resolveEffectiveKeyColumn(headers: string[], keyColumn: string): string {
  if (keyColumn === '__row__') return '__row__';
  if (keyColumn && keyColumn !== '__auto__' && headers.includes(keyColumn)) {
    return keyColumn;
  }
  return detectDefaultKeyColumn(headers);
}

export function buildRecordMap(headers: string[], row: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  headers.forEach((h, i) => {
    map[h] = (row[i] ?? '').trim();
  });
  return map;
}

export function computeRecordContentHash(headers: string[], row: string[]): string {
  const canonical = headers.map((h, i) => `${h.trim()}=${(row[i] ?? '').trim()}`).join('\u001f');
  return fnv1aHash(canonical);
}

/**
 * Evaluates every row in the dataset against the session's Print Ledger,
 * returning deterministic keys, content hashes, change diffs, and counts.
 */
export function evaluateBatchRowStatuses(
  headers: string[],
  records: string[][],
  keyColumn: string,
  printLedger: Record<string, PrintLedgerEntry>
): BatchEvaluationSummary {
  const effectiveKeyColumn = resolveEffectiveKeyColumn(headers, keyColumn);
  const keyColIdx =
    effectiveKeyColumn === '__row__' ? -1 : headers.indexOf(effectiveKeyColumn);

  const seenCounts = new Map<string, number>();
  const rows: RowEvaluation[] = [];
  let newCount = 0;
  let updatedCount = 0;
  let printedCount = 0;

  for (let rIdx = 0; rIdx < records.length; rIdx++) {
    const row = records[rIdx] || [];
    const recordMap = buildRecordMap(headers, row);
    const contentHash = computeRecordContentHash(headers, row);

    let baseKey =
      keyColIdx >= 0 ? (row[keyColIdx] ?? '').trim() : `row:${rIdx + 1}`;
    if (!baseKey) baseKey = `row:${rIdx + 1}`;

    const count = (seenCounts.get(baseKey) || 0) + 1;
    seenCounts.set(baseKey, count);
    const rowKey = count === 1 ? baseKey : `${baseKey}#${count}`;

    const ledgerEntry = printLedger[rowKey];
    let status: RowSyncStatus = 'new';
    const changedFields: string[] = [];

    if (!ledgerEntry) {
      status = 'new';
      newCount++;
    } else if (ledgerEntry.contentHash === contentHash) {
      status = 'printed';
      printedCount++;
    } else {
      status = 'updated';
      updatedCount++;
      if (ledgerEntry.lastValues) {
        for (const h of headers) {
          const prev = ledgerEntry.lastValues[h] ?? '';
          const curr = recordMap[h] ?? '';
          if (prev !== curr) changedFields.push(h);
        }
      }
    }

    rows.push({
      rowIdx: rIdx,
      rowKey,
      contentHash,
      recordMap,
      status,
      changedFields,
      ledgerEntry,
    });
  }

  return {
    effectiveKeyColumn,
    rows,
    newCount,
    updatedCount,
    printedCount,
  };
}

export function formatShortTimestamp(iso?: string | null): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}
