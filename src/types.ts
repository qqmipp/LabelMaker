export type Language = 'en' | 'fi' | 'sv';
export type ThemeMode = 'dark' | 'light';
export type TapeWidthKey = '6' | '9' | '12' | '19' | '19full';
export type CutStyle = 'dashed' | 'solid' | 'ticks' | 'dot' | 'blank';
export type EccLevel = 'L' | 'M' | 'Q' | 'H';
export type TextAlignMode = 'left' | 'center' | 'right';
export type DitherMode = 'threshold' | 'atkinson' | 'floyd';
export type FitMode = 'contain' | 'cover';

export type ObjectKind = 'text' | 'qr' | 'image' | 'shape';
export type BorderStyle = 'solid' | 'dashed' | 'double' | 'rounded';
export type ShapeCategory = 'borders' | 'lines' | 'arrows' | 'safety' | 'plant' | 'organization';
export type ShapePresetId =
  // Borders & Frames
  | 'rect_frame'
  | 'rounded_frame'
  | 'dashed_frame'
  | 'double_frame'
  | 'corner_brackets'
  | 'pill_badge'
  | 'solid_rect'
  // Lines & Dividers
  | 'line_solid'
  | 'line_dashed'
  | 'line_dotted'
  | 'line_double'
  // Arrows
  | 'arrow_right'
  | 'arrow_left'
  | 'arrow_up'
  | 'arrow_down'
  | 'arrow_both'
  | 'chevron_right'
  | 'arrow_turn_right'
  // Safety & Electrical Symbols
  | 'sym_bolt'
  | 'sym_warning'
  | 'sym_flame'
  | 'sym_fragile'
  | 'sym_prohibited'
  | 'sym_earth'
  | 'sym_power'
  | 'sym_power_on_off'
  | 'sym_power_on'
  | 'sym_power_off'
  | 'sym_power_io'
  | 'sym_recycle'
  | 'sym_lock'
  | 'sym_unlock'
  // Plant & Garden Symbols
  | 'sym_leaf'
  | 'sym_sun'
  | 'sym_half_sun'
  | 'sym_water'
  | 'sym_scissors'
  | 'sym_temp'
  | 'sym_flower'
  // Organization & Tech Symbols
  | 'sym_check'
  | 'sym_cross'
  | 'sym_star'
  | 'sym_heart'
  | 'sym_home'
  | 'sym_wrench'
  | 'sym_box'
  | 'sym_plug'
  | 'sym_wifi'
  | 'sym_usb'
  | 'sym_folder'
  | 'sym_clock'
  | 'sym_phone'
  | 'sym_mail'
  | 'sym_info'
  | 'sym_tag';

export type BlendMode =
  | 'normal'
  | 'xor'
  | 'invert_self'
  | 'white_backing'
  | 'black_backing';

export type FontFamilyId =
  | 'pixel_4x6'
  | 'pixel_5x7'
  | 'pixel_6x8'
  | 'pixel_7x9'
  | 'sans'
  | 'condensed'
  | 'mono'
  | 'rounded'
  | 'serif';

export interface FontOption {
  id: FontFamilyId;
  label: string;
  group: 'pixel' | 'vector';
  nativePx?: number;
}

export const FONT_OPTIONS: FontOption[] = [
  { id: 'pixel_4x6', label: 'Micro Pixel 4×6 (Ultra-Tiny)', group: 'pixel', nativePx: 6 },
  { id: 'pixel_5x7', label: 'Pixel 5×7 (Crisp Thermal)', group: 'pixel', nativePx: 7 },
  { id: 'pixel_6x8', label: 'Pixel 6×8 (Clean Wide)', group: 'pixel', nativePx: 8 },
  { id: 'pixel_7x9', label: 'Pixel Bold 7×9 (High-Contrast)', group: 'pixel', nativePx: 9 },
  { id: 'sans', label: 'System Sans (Clean)', group: 'vector' },
  { id: 'condensed', label: 'Condensed Narrow (Compact)', group: 'vector' },
  { id: 'mono', label: 'Thermal Mono (Tabular)', group: 'vector' },
  { id: 'rounded', label: 'Rounded Geometric', group: 'vector' },
  { id: 'serif', label: 'Classic Serif', group: 'vector' },
];

export type CatalogCategory = 'plant' | 'name' | 'cable' | 'home' | 'custom';
export type PrinterTransportMode = 'webhid' | 'webusb' | 'macos_print';

export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ImageSpec {
  origDataUrl: string;
  title: string;
  crop: CropRect;
  rotate: number; // 0 | 90 | 180 | 270
  flipX: boolean;
  flipY: boolean;
  fitMode: FitMode;
  threshold: number; // 10..250
  brightness: number; // -60..60
  contrast: number; // -60..80
  invert: boolean;
  dither: DitherMode;
  autoTrim: boolean;
}

export interface FreeObject {
  id: string;
  groupId: string | null;
  kind: ObjectKind;
  name: string;
  visible: boolean;
  /** Center X position as % of label width (0..100) */
  xPct: number;
  /** Center Y position as % of label height (0..100) */
  yPct: number;
  /** Horizontal stretch / scale percentage (10..400) */
  scaleX: number;
  /** Vertical stretch / scale percentage (10..400) */
  scaleY: number;
  /** Rotation in degrees (-180..180) */
  angle: number;
  /** Freeze horizontal movement (Position X) */
  lockX?: boolean;
  /** Freeze vertical movement (Position Y) */
  lockY?: boolean;
  /** 1-bit pixel compositing mode */
  blendMode: BlendMode;

  // Text properties
  text?: string;
  fontFamily?: FontFamilyId;
  fontSize?: 'auto' | number;
  bold?: boolean;
  align?: TextAlignMode;

  // QR properties
  qrPayload?: string;
  ecc?: EccLevel;
  quietZone?: number; // 0..3
  qrBasePct?: number; // 25..100 of label height before stretch

  // Image properties
  imageSpec?: ImageSpec;
  imgBasePct?: number; // 25..100 of label height before stretch

  // Shape / Border / Line / Arrow / Symbol properties
  shapeId?: ShapePresetId;
  strokeWidthPx?: number; // 1..12
  shapeFilled?: boolean;
  shapeBasePct?: number; // 25..100 of label height before stretch
}

export interface LinkedTemplate {
  id: string;
  name: string;
  widthMode: 'auto' | 'fixed';
  fixedWidthPx: number;
  autoPadPx?: number;
  border: boolean;
  borderThicknessPx?: number;
  borderStyle?: BorderStyle;
  freeObjects: FreeObject[];
}

export interface LabelStripItem {
  id: string;
  type: 'label';
  title: string;
  copies: number;
  widthMode: 'auto' | 'fixed';
  fixedWidthPx: number;
  autoPadPx?: number;
  border: boolean;
  borderThicknessPx?: number;
  borderStyle?: BorderStyle;
  freeObjects: FreeObject[];
  templateId: string | null;
  recordData: Record<string, string> | null;
  /** Key of the data source row that created this label (for Print Ledger tracking) */
  sourceRowKey?: string | null;
  /** Content fingerprint hash of the data source row when this label was created */
  sourceRowHash?: string | null;
}

export type InternalClipboardPayload =
  | { kind: 'objects'; objects: FreeObject[]; copiedAt: number }
  | { kind: 'labels'; items: LabelStripItem[]; templates: Record<string, LinkedTemplate>; copiedAt: number };

export interface SpacerStripItem {
  id: string;
  type: 'spacer';
  widthPx: number;
  cutMark: boolean;
  cutStyle: CutStyle;
}

export type StripItem = LabelStripItem | SpacerStripItem;

export interface StripSettings {
  tapeWidth: TapeWidthKey;
  startMarginPx: number;
  endMarginPx: number;
}

export interface GridSettings {
  gridEnabled: boolean;
  snapEnabled: boolean;
  gridSizePx: number;
}

export interface AppSettings {
  lang: Language;
  theme: ThemeMode;
  dotTab: number;
  mirrorX: boolean;
  flipY: boolean;
  density: number;
  usbPacing: number;
  macUsbHubSafeMode: boolean;
  defThreshold: number;
  defAutoCrop: boolean;
  defSpacerPx: number;
  defCutMark: boolean;
  defCutStyle: CutStyle;
  gridEnabled: boolean;
  snapEnabled: boolean;
  gridSizePx: number;
}

export interface ProjectSnapshot {
  strip: StripSettings;
  templates: Record<string, LinkedTemplate>;
  items: StripItem[];
}

export interface SerializedProjectV130 {
  app: 'LabelMaker';
  version: string;
  savedAt: string;
  strip: StripSettings;
  templates: Record<string, LinkedTemplate>;
  items: StripItem[];
}

export type DataSourceMode = 'manual' | 'local_file' | 'url';
export type RowSyncStatus = 'new' | 'updated' | 'printed';

export interface DataSourceConfig {
  mode: DataSourceMode;
  /** Display name of connected file or URL endpoint */
  sourceLabel: string;
  /** URL for CSV / TSV / JSON / OData / SharePoint / Google Sheets endpoints */
  url: string;
  /** Optional custom HTTP header name (kept strictly in memory, never persisted/exported) */
  authHeaderName?: string;
  /** Optional custom HTTP header value (kept strictly in memory, never persisted/exported) */
  authHeaderValue?: string;
  /** Selected unique key column ('__auto__', '__row__', or exact header name) */
  keyColumn: string;
  /** Auto-check polling interval in seconds (0 = Off) */
  autoPollSec: number;
  /** ISO timestamp of last successful sync check */
  lastCheckedAt: string | null;
  /** Last known local file modification timestamp (ms) */
  lastFileModifiedMs?: number | null;
}

export interface PrintLedgerEntry {
  rowKey: string;
  contentHash: string;
  lastPrintedAt: string;
  printCount: number;
  /** Snapshot of field values at the time of last print (used to show which columns changed) */
  lastValues?: Record<string, string>;
}

export interface BatchDataState {
  rawText: string;
  rawMatrix: string[][];
  direction: 'rows' | 'cols';
  delimiter: 'auto' | 'tab' | ';' | ',' | '|' | 'line';
  hasHeader: boolean;
  headers: string[];
  records: string[][];
  checkedRows: number[];
  previewRecordIdx: number;
  statusMessage: string;
  statusIsError: boolean;
  sourceConfig: DataSourceConfig;
  printLedger: Record<string, PrintLedgerEntry>;
}

export interface WorkspaceSession {
  id: string;
  name: string;
  updatedAt: string;
  strip: StripSettings;
  templates: Record<string, LinkedTemplate>;
  items: StripItem[];
  batch: BatchDataState;
}

export interface CatalogEntry {
  id: string;
  name: string;
  category: CatalogCategory;
  kind: 'label' | 'session';
  tapeWidth: TapeWidthKey;
  savedAt: string;
  builtIn?: boolean;
  /** Single label template when kind === 'label' */
  label?: LabelStripItem;
  /** Full session setup snapshot when kind === 'session' */
  sessionSetup?: {
    strip: StripSettings;
    templates: Record<string, LinkedTemplate>;
    items: StripItem[];
  };
}

export interface SerializedWorkspaceBundle {
  app: 'LabelMaker';
  bundleType: 'workspace_backup';
  version: string;
  savedAt: string;
  activeSessionId: string;
  sessions: WorkspaceSession[];
  catalog: CatalogEntry[];
}

export interface TapeSpec {
  heightPx: number;
  bytesPerLine: number;
  defaultDotTab: number;
}

export interface RenderedObjectBox {
  objectId: string;
  groupId: string | null;
  kind: ObjectKind;
  /** Axis-aligned bounding box in label pixel space */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Center in label pixel space */
  cx: number;
  cy: number;
  /** Base unrotated width & height after scale */
  scaledW: number;
  scaledH: number;
  angle: number;
}

export interface SnapGuide {
  orientation: 'v' | 'h';
  posPx: number;
  kind: 'grid' | 'margin' | 'center' | 'object';
}

export const APP_VERSION = '1.3.3';
export const APP_FILE_BASE = 'LabelMaker_1_3_3';
export const DPI = 180;
export const PX_PER_MM = DPI / 25.4;
export const MAX_HEAD_BYTES = 16;

export const FONT_PRESET_SIZES = [6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64, 80, 96, 128] as const;
export const GRID_STEP_OPTIONS = [2, 5, 8, 10, 16] as const;

export const DEFAULT_SETTINGS: AppSettings = {
  lang: 'en',
  theme: 'dark',
  dotTab: 4,
  mirrorX: true,
  flipY: false,
  density: 52,
  usbPacing: 3,
  macUsbHubSafeMode: true,
  defThreshold: 160,
  defAutoCrop: true,
  defSpacerPx: 1,
  defCutMark: true,
  defCutStyle: 'ticks',
  gridEnabled: false,
  snapEnabled: true,
  gridSizePx: 5,
};

export function getTapeSpecs(tapeWidth: TapeWidthKey | string): TapeSpec {
  switch (String(tapeWidth)) {
    case '19':
      return { heightPx: 112, bytesPerLine: 14, defaultDotTab: 1 };
    case '19full':
      return { heightPx: 128, bytesPerLine: 16, defaultDotTab: 0 };
    case '9':
      return { heightPx: 48, bytesPerLine: 6, defaultDotTab: 5 };
    case '6':
      return { heightPx: 32, bytesPerLine: 4, defaultDotTab: 6 };
    case '12':
    default:
      return { heightPx: 64, bytesPerLine: 8, defaultDotTab: 4 };
  }
}

export function pxToMm(px: number): string {
  return (px / PX_PER_MM).toFixed(1);
}

export function getTapeMmLabel(tapeWidth: TapeWidthKey): string {
  switch (tapeWidth) {
    case '6':
      return '6 mm';
    case '9':
      return '9 mm';
    case '12':
      return '12 mm';
    case '19':
      return '19 mm';
    case '19full':
      return '19 mm full';
  }
}
