import type { BatchDataState } from '../types';

export async function parseXlsxFile(arrayBuffer: ArrayBuffer): Promise<string[][]> {
  const bytes = new Uint8Array(arrayBuffer);
  const dv = new DataView(arrayBuffer);

  let eocdPos = -1;
  const minPos = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minPos; i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocdPos = i;
      break;
    }
  }
  if (eocdPos < 0) throw new Error('Invalid ZIP/XLSX structure');

  const cdCount = dv.getUint16(eocdPos + 10, true);
  let cdOffset = dv.getUint32(eocdPos + 16, true);
  const entries = new Map<string, { method: number; compSize: number; localOff: number }>();
  const decoder = new TextDecoder('utf-8');

  for (let i = 0; i < cdCount; i++) {
    if (dv.getUint32(cdOffset, true) !== 0x02014b50) break;
    const method = dv.getUint16(cdOffset + 10, true);
    const compSize = dv.getUint32(cdOffset + 20, true);
    const nameLen = dv.getUint16(cdOffset + 28, true);
    const extraLen = dv.getUint16(cdOffset + 30, true);
    const commentLen = dv.getUint16(cdOffset + 32, true);
    const localOff = dv.getUint32(cdOffset + 42, true);
    const name = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
    entries.set(name, { method, compSize, localOff });
    cdOffset += 46 + nameLen + extraLen + commentLen;
  }

  async function readZipText(entryName: string): Promise<string | null> {
    const e = entries.get(entryName);
    if (!e) return null;
    const lOff = e.localOff;
    if (dv.getUint32(lOff, true) !== 0x04034b50) return null;
    const lNameLen = dv.getUint16(lOff + 26, true);
    const lExtraLen = dv.getUint16(lOff + 28, true);
    const dataStart = lOff + 30 + lNameLen + lExtraLen;
    const raw = bytes.subarray(dataStart, dataStart + e.compSize);
    if (e.method === 0) return decoder.decode(raw);
    if (e.method === 8) {
      if (typeof DecompressionStream === 'undefined') {
        throw new Error('Browser does not support DecompressionStream for .xlsx');
      }
      const ds = new DecompressionStream('deflate-raw');
      const stream = new Blob([raw]).stream().pipeThrough(ds);
      return await new Response(stream).text();
    }
    throw new Error(`Unsupported ZIP method ${e.method}`);
  }

  const dom = new DOMParser();
  const sharedStrings: string[] = [];
  const ssXml = await readZipText('xl/sharedStrings.xml');
  if (ssXml) {
    const doc = dom.parseFromString(ssXml, 'application/xml');
    for (const si of Array.from(doc.getElementsByTagName('si'))) {
      let txt = '';
      for (const tNode of Array.from(si.getElementsByTagName('t'))) {
        txt += tNode.textContent || '';
      }
      sharedStrings.push(txt);
    }
  }

  let sheetKey = entries.has('xl/worksheets/sheet1.xml') ? 'xl/worksheets/sheet1.xml' : null;
  if (!sheetKey) {
    for (const k of entries.keys()) {
      if (k.startsWith('xl/worksheets/sheet') && k.endsWith('.xml')) {
        sheetKey = k;
        break;
      }
    }
  }
  if (!sheetKey) throw new Error('No worksheet found in .xlsx');

  const sheetXml = await readZipText(sheetKey);
  if (!sheetXml) throw new Error('Worksheet XML empty');
  const sDoc = dom.parseFromString(sheetXml, 'application/xml');

  const colLettersToIdx = (ref: string | null): number => {
    const m = /^([A-Z]+)/i.exec(ref || '');
    if (!m) return -1;
    let idx = 0;
    for (const ch of m[1].toUpperCase()) idx = idx * 26 + (ch.charCodeAt(0) - 64);
    return idx - 1;
  };

  const rows: string[][] = [];
  let maxCols = 0;
  for (const rowEl of Array.from(sDoc.getElementsByTagName('row'))) {
    const rowArr: string[] = [];
    let fallbackCol = 0;
    for (const cEl of Array.from(rowEl.getElementsByTagName('c'))) {
      const ref = cEl.getAttribute('r');
      const colIdx = ref ? colLettersToIdx(ref) : fallbackCol;
      fallbackCol = colIdx + 1;
      const type = cEl.getAttribute('t');
      let val = '';
      if (type === 's') {
        const vEl = cEl.getElementsByTagName('v')[0];
        const siIdx = vEl ? parseInt(vEl.textContent || '-1', 10) : -1;
        val = sharedStrings[siIdx] ?? '';
      } else if (type === 'inlineStr') {
        for (const tEl of Array.from(cEl.getElementsByTagName('t'))) {
          val += tEl.textContent || '';
        }
      } else {
        const vEl = cEl.getElementsByTagName('v')[0];
        val = vEl ? vEl.textContent || '' : '';
      }
      rowArr[colIdx] = val.trim();
      if (colIdx + 1 > maxCols) maxCols = colIdx + 1;
    }
    if (rowArr.some((c) => c && c.length > 0)) rows.push(rowArr);
  }
  return rows.map((r) => Array.from({ length: maxCols }, (_, i) => r[i] || ''));
}

export function parseDelimitedText(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '').trim();
  if (!clean) return [];
  const firstLine = clean.split(/\r?\n/)[0] || '';
  const counts = {
    '\t': (firstLine.match(/\t/g) || []).length,
    ';': (firstLine.match(/;/g) || []).length,
    ',': (firstLine.match(/,/g) || []).length,
  };
  let delim = '\t';
  if (counts['\t'] === 0) {
    if (counts[';'] > counts[',']) delim = ';';
    else if (counts[','] > 0) delim = ',';
  }

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === delim) {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\r') {
        // skip CR
      } else if (ch === '\n') {
        row.push(cell.trim());
        if (row.some(Boolean)) rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);

  const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 0);
  return rows.map((r) => Array.from({ length: maxCols }, (_, i) => r[i] || ''));
}

export function parseMatrixWithMode(
  rawText: string,
  delimMode: BatchDataState['delimiter']
): string[][] {
  const clean = rawText.replace(/^\uFEFF/, '').trim();
  if (!clean) return [];
  if (delimMode === 'line') {
    return clean
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => [l]);
  }
  if (delimMode !== 'auto') {
    const sep = delimMode === 'tab' ? '\t' : delimMode;
    const rows = clean
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0)
      .map((l) => l.split(sep).map((c) => c.trim()));
    const maxC = rows.reduce((m, r) => Math.max(m, r.length), 0);
    return rows.map((r) => Array.from({ length: maxC }, (_, i) => r[i] || ''));
  }
  return parseDelimitedText(clean);
}

export function computeBatchRecords(
  rawMatrix: string[][],
  direction: 'rows' | 'cols',
  hasHeader: boolean
): { headers: string[]; records: string[][] } {
  if (!rawMatrix.length) return { headers: [], records: [] };
  let matrix = rawMatrix;
  if (direction === 'cols') {
    const maxC = matrix.reduce((m, r) => Math.max(m, r.length), 0);
    matrix = Array.from({ length: maxC }, (_, c) => matrix.map((r) => r[c] || ''));
  }
  const useHeader = hasHeader && matrix.length > 1;
  const colCount = matrix.reduce((m, r) => Math.max(m, r.length), 0);
  const headers = useHeader
    ? Array.from({ length: colCount }, (_, i) => matrix[0][i] || `Col ${i + 1}`)
    : Array.from({ length: colCount }, (_, i) => `Col ${i + 1}`);
  const records = useHeader ? matrix.slice(1) : matrix;
  return { headers, records };
}
