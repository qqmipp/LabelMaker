export type Language = 'en' | 'fi' | 'sv';
export type ThemeMode = 'dark' | 'light';
export type TapeWidthKey = '6' | '9' | '12' | '19' | '19full';
export type CutStyle = 'dashed' | 'solid' | 'ticks' | 'dot' | 'blank';
export type EccLevel = 'L' | 'M' | 'Q' | 'H';
export type TextAlignMode = 'left' | 'center' | 'right';
export type DitherMode = 'threshold' | 'atkinson' | 'floyd';
export type FitMode = 'contain' | 'cover';

export type ObjectKind = 'text' | 'qr' | 'image';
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
}

export interface LinkedTemplate {
  id: string;
  name: string;
  widthMode: 'auto' | 'fixed';
  fixedWidthPx: number;
  border: boolean;
  freeObjects: FreeObject[];
}

export interface LabelStripItem {
  id: string;
  type: 'label';
  title: string;
  copies: number;
  widthMode: 'auto' | 'fixed';
  fixedWidthPx: number;
  border: boolean;
  freeObjects: FreeObject[];
  templateId: string | null;
  recordData: Record<string, string> | null;
}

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

export const APP_VERSION = '1.3.1';
export const APP_FILE_BASE = 'LabelMaker_1_3_1';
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
