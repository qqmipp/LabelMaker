import { MAX_HEAD_BYTES, PX_PER_MM, getTapeSpecs } from '../types';
import type { AppSettings, PrinterTransportMode, StripSettings, TapeWidthKey } from '../types';

const ESC = 0x1b;
const SYN = 0x16;

export interface WebHidDeviceLike {
  opened: boolean;
  vendorId?: number;
  productId?: number;
  productName?: string;
  collections?: Array<{
    outputReports?: Array<{
      reportId?: number;
      items?: Array<{ reportSize?: number; reportCount?: number }>;
    }>;
  }>;
  open: () => Promise<void>;
  close?: () => Promise<void>;
  sendReport: (reportId: number, data: BufferSource) => Promise<void>;
}

export interface WebUsbEndpointLike {
  endpointNumber: number;
  direction: 'in' | 'out';
  type: string;
}

export interface WebUsbInterfaceLike {
  interfaceNumber: number;
  alternate?: {
    interfaceClass: number;
    endpoints: WebUsbEndpointLike[];
  };
  alternates?: Array<{
    alternateSetting: number;
    interfaceClass: number;
    endpoints: WebUsbEndpointLike[];
  }>;
}

export interface WebUsbDeviceLike {
  opened: boolean;
  productName?: string;
  configuration?: {
    interfaces: WebUsbInterfaceLike[];
  } | null;
  open: () => Promise<void>;
  selectConfiguration: (configValue: number) => Promise<void>;
  claimInterface: (interfaceNumber: number) => Promise<void>;
  transferOut: (endpointNumber: number, data: BufferSource) => Promise<{ status: string }>;
}

export type ActivePrinterConnection =
  | { transport: 'webhid'; device: WebHidDeviceLike; name: string }
  | {
      transport: 'webusb';
      device: WebUsbDeviceLike;
      interfaceNumber: number;
      endpointOut: number;
      name: string;
    }
  | { transport: 'macos_print'; name: string };

interface NavigatorWithHardware extends Navigator {
  hid?: {
    getDevices?: () => Promise<WebHidDeviceLike[]>;
    requestDevice: (options: {
      filters: Array<{ vendorId: number; productId?: number }>;
    }) => Promise<WebHidDeviceLike[]>;
    addEventListener: (
      type: 'disconnect',
      listener: (evt: { device: WebHidDeviceLike }) => void
    ) => void;
    removeEventListener: (
      type: 'disconnect',
      listener: (evt: { device: WebHidDeviceLike }) => void
    ) => void;
  };
  usb?: {
    requestDevice: (options: {
      filters: Array<{ vendorId: number; productId?: number }>;
    }) => Promise<WebUsbDeviceLike>;
    addEventListener: (
      type: 'disconnect',
      listener: (evt: { device: WebUsbDeviceLike }) => void
    ) => void;
    removeEventListener: (
      type: 'disconnect',
      listener: (evt: { device: WebUsbDeviceLike }) => void
    ) => void;
  };
}

export interface PlatformInfo {
  isMacOS: boolean;
  isWindows: boolean;
  isSafari: boolean;
  isEmbeddedIframe: boolean;
  isSecureContext: boolean;
  hasWebHid: boolean;
  hasWebUsb: boolean;
  isHidAllowedByPolicy: boolean;
  isUsbAllowedByPolicy: boolean;
  recommendedTransport: PrinterTransportMode;
}

function checkPolicyAllowed(feature: 'hid' | 'usb'): boolean {
  if (typeof document === 'undefined') return true;
  const docAny = document as unknown as {
    featurePolicy?: { allowsFeature?: (f: string) => boolean };
    permissionsPolicy?: { allowsFeature?: (f: string) => boolean };
  };
  try {
    if (typeof docAny.permissionsPolicy?.allowsFeature === 'function') {
      return docAny.permissionsPolicy.allowsFeature(feature);
    }
    if (typeof docAny.featurePolicy?.allowsFeature === 'function') {
      return docAny.featurePolicy.allowsFeature(feature);
    }
  } catch {
    // Ignore unsupported policy query
  }
  return true;
}

export function detectPlatform(): PlatformInfo {
  if (typeof navigator === 'undefined') {
    return {
      isMacOS: false,
      isWindows: false,
      isSafari: false,
      isEmbeddedIframe: false,
      isSecureContext: true,
      hasWebHid: false,
      hasWebUsb: false,
      isHidAllowedByPolicy: false,
      isUsbAllowedByPolicy: false,
      recommendedTransport: 'macos_print',
    };
  }
  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const isMacOS = /Mac|iPhone|iPad|Macintosh/i.test(platform) || /Macintosh|Mac OS X/i.test(ua);
  const isWindows = /Win/i.test(platform) || /Windows/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !/Chrome|Chromium|Edg|OPR|CriOS|FxiOS/i.test(ua);
  let isEmbeddedIframe = false;
  try {
    isEmbeddedIframe = typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    isEmbeddedIframe = true;
  }
  const isSecureContext = typeof window !== 'undefined' ? !!window.isSecureContext : true;
  const hasWebHid = 'hid' in navigator;
  const hasWebUsb = 'usb' in navigator;
  const isHidAllowedByPolicy = hasWebHid && checkPolicyAllowed('hid');
  const isUsbAllowedByPolicy = hasWebUsb && checkPolicyAllowed('usb');
  const recommendedTransport: PrinterTransportMode = isHidAllowedByPolicy
    ? 'webhid'
    : isUsbAllowedByPolicy
      ? 'webusb'
      : 'macos_print';
  return {
    isMacOS,
    isWindows,
    isSafari,
    isEmbeddedIframe,
    isSecureContext,
    hasWebHid,
    hasWebUsb,
    isHidAllowedByPolicy,
    isUsbAllowedByPolicy,
    recommendedTransport,
  };
}

export function formatHardwareError(err: unknown, transport: 'WebHID' | 'WebUSB'): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (/permissions policy|disallowed by permissions|feature "hid"|feature "usb"/i.test(raw)) {
    return `${transport} is blocked inside this embedded preview iframe by Chrome's Permissions Policy. Open the app in its own browser tab or download & open LabelMaker_1_3_1.html directly in Chrome.`;
  }
  if (/failed to open|access denied|notallowederror|in use/i.test(raw)) {
    return `${transport} could not open the DYMO printer (${raw}). Close DYMO Connect / other browser tabs using the printer, verify the printer is powered on, or replug USB.`;
  }
  return `${transport}: ${raw}`;
}

export function isWebHidSupported(): boolean {
  return typeof navigator !== 'undefined' && 'hid' in navigator;
}

export function isWebUsbSupported(): boolean {
  return typeof navigator !== 'undefined' && 'usb' in navigator;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function getOutputReportInfo(dev: WebHidDeviceLike): {
  reportId: number;
  byteLength: number;
  hasExplicitOutput: boolean;
} {
  for (const col of dev.collections || []) {
    if (col.outputReports && col.outputReports.length > 0) {
      const rep = col.outputReports[0];
      let bits = 0;
      for (const item of rep.items || []) {
        bits += (item.reportSize || 0) * (item.reportCount || 0);
      }
      const bytes = Math.ceil(bits / 8);
      if (bytes > 0) {
        return { reportId: rep.reportId || 0, byteLength: bytes, hasExplicitOutput: true };
      }
    }
  }
  return { reportId: 0, byteLength: 64, hasExplicitOutput: false };
}

/**
 * Picks the best HID interface on macOS composite USB devices (such as LM280 via USB-C hubs)
 * where multiple HID interfaces can be returned simultaneously.
 */
function pickBestHidDevice(devices: WebHidDeviceLike[]): WebHidDeviceLike | null {
  if (!devices.length) return null;
  const withOutput = devices.filter((d) => getOutputReportInfo(d).hasExplicitOutput);
  if (withOutput.length > 0) {
    // Prefer standard 64-byte output report collection if multiple exist
    const exact64 = withOutput.find((d) => getOutputReportInfo(d).byteLength === 64);
    return exact64 || withOutput[0];
  }
  return devices[0];
}

export async function connectDymoWebHid(): Promise<ActivePrinterConnection | null> {
  const nav = navigator as NavigatorWithHardware;
  if (!nav.hid) {
    throw new Error('WEBHID_NOT_SUPPORTED');
  }
  const devices = await nav.hid.requestDevice({
    filters: [
      { vendorId: 0x0922, productId: 0x1003 }, // LM280
      { vendorId: 0x0922, productId: 0x1004 }, // LM280 alt
      { vendorId: 0x0922, productId: 0x1005 }, // LM280 composite
      { vendorId: 0x0922, productId: 0x1001 }, // LM420P / PnP
      { vendorId: 0x0922, productId: 0x1002 }, // LM420P / PnP HID
      { vendorId: 0x0922 },
    ],
  });
  const dev = pickBestHidDevice(devices);
  if (!dev) return null;
  if (!dev.opened) {
    await dev.open();
  }
  return {
    transport: 'webhid',
    device: dev,
    name: dev.productName || 'DYMO LabelManager (WebHID)',
  };
}

export async function tryReconnectPreviousHid(): Promise<ActivePrinterConnection | null> {
  const nav = navigator as NavigatorWithHardware;
  if (!nav.hid?.getDevices) return null;
  try {
    const existing = await nav.hid.getDevices();
    const dymoOnly = existing.filter((d) => d.vendorId === 0x0922 || !d.vendorId);
    const best = pickBestHidDevice(dymoOnly);
    if (!best) return null;
    if (!best.opened) await best.open();
    return {
      transport: 'webhid',
      device: best,
      name: best.productName || 'DYMO LabelManager (WebHID)',
    };
  } catch {
    return null;
  }
}

export async function connectDymoWebUsb(): Promise<ActivePrinterConnection | null> {
  const nav = navigator as NavigatorWithHardware;
  if (!nav.usb) {
    throw new Error('WEBUSB_NOT_SUPPORTED');
  }
  const dev = await nav.usb.requestDevice({
    filters: [{ vendorId: 0x0922 }],
  });
  if (!dev) return null;
  if (!dev.opened) await dev.open();
  if (!dev.configuration) {
    await dev.selectConfiguration(1);
  }
  const interfaces = dev.configuration?.interfaces || [];
  let chosenIface = -1;
  let chosenEp = -1;

  for (const iface of interfaces) {
    const alts = iface.alternates?.length ? iface.alternates : iface.alternate ? [iface.alternate] : [];
    for (const alt of alts) {
      const outEp = alt.endpoints.find((ep) => ep.direction === 'out');
      if (outEp) {
        if (alt.interfaceClass === 7 || chosenIface < 0) {
          chosenIface = iface.interfaceNumber;
          chosenEp = outEp.endpointNumber;
          if (alt.interfaceClass === 7) break;
        }
      }
    }
    if (chosenIface >= 0 && interfaces.find((i) => i.interfaceNumber === chosenIface)?.alternate?.interfaceClass === 7) {
      break;
    }
  }

  if (chosenIface < 0 || chosenEp < 0) {
    throw new Error('NO_USB_OUT_ENDPOINT');
  }

  await dev.claimInterface(chosenIface);
  return {
    transport: 'webusb',
    device: dev,
    interfaceNumber: chosenIface,
    endpointOut: chosenEp,
    name: dev.productName || 'DYMO LabelManager (WebUSB)',
  };
}

export function subscribePrinterDisconnect(
  onDisconnect: (device: WebHidDeviceLike | WebUsbDeviceLike) => void
): () => void {
  const nav = navigator as NavigatorWithHardware;
  const cleanups: Array<() => void> = [];
  if (nav.hid) {
    const h = (evt: { device: WebHidDeviceLike }) => onDisconnect(evt.device);
    nav.hid.addEventListener('disconnect', h);
    cleanups.push(() => nav.hid?.removeEventListener('disconnect', h));
  }
  if (nav.usb) {
    const u = (evt: { device: WebUsbDeviceLike }) => onDisconnect(evt.device);
    nav.usb.addEventListener('disconnect', u);
    cleanups.push(() => nav.usb?.removeEventListener('disconnect', u));
  }
  return () => cleanups.forEach((fn) => fn());
}

function buildDymoRasterPacket(
  contentCanvas: HTMLCanvasElement,
  stripState: StripSettings,
  settings: AppSettings
): { packet: Uint8Array; totalCols: number } {
  const contentW = contentCanvas.width;
  const { bytesPerLine, heightPx } = getTapeSpecs(stripState.tapeWidth);
  const maxTab = MAX_HEAD_BYTES - bytesPerLine;
  const dotTabBytes = Math.min(maxTab, Math.max(0, settings.dotTab));
  const startCols = stripState.startMarginPx;
  const endCols = stripState.endMarginPx;
  const totalCols = startCols + contentW + endCols;

  const ctx = contentCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  const imgData = ctx.getImageData(0, 0, contentW, heightPx).data;

  const packet: number[] = [];
  packet.push(ESC, 0x40);
  packet.push(ESC, 0x43, settings.density);
  packet.push(ESC, 0x42, dotTabBytes);
  packet.push(ESC, 0x44, bytesPerLine);

  const pushBlank = (count: number) => {
    for (let i = 0; i < count; i++) {
      packet.push(SYN);
      for (let b = 0; b < bytesPerLine; b++) packet.push(0x00);
    }
  };

  pushBlank(startCols);

  for (let i = 0; i < contentW; i++) {
    const x = settings.mirrorX ? contentW - 1 - i : i;
    packet.push(SYN);
    for (let b = 0; b < bytesPerLine; b++) {
      let byteVal = 0;
      for (let bit = 0; bit < 8; bit++) {
        const rawY = b * 8 + bit;
        if (rawY < heightPx) {
          const y = settings.flipY ? heightPx - 1 - rawY : rawY;
          const idx = (y * contentW + x) * 4;
          if (imgData[idx] === 0) byteVal |= 1 << (7 - bit);
        }
      }
      packet.push(byteVal);
    }
  }

  pushBlank(endCols);
  packet.push(ESC, 0x47);

  return { packet: new Uint8Array(packet), totalCols };
}

async function sendHidPacket(
  dev: WebHidDeviceLike,
  bytes: Uint8Array,
  pacingMs: number
): Promise<void> {
  if (!dev.opened) await dev.open();
  const { reportId, byteLength } = getOutputReportInfo(dev);
  for (let offset = 0; offset < bytes.length; offset += byteLength) {
    const chunk = new Uint8Array(byteLength);
    chunk.set(bytes.subarray(offset, offset + byteLength), 0);
    try {
      await dev.sendReport(reportId, chunk);
    } catch (err) {
      // macOS USB-C multiport hubs occasionally throw transient busy errors — brief backoff + retry once
      await sleep(Math.max(15, pacingMs * 2));
      await dev.sendReport(reportId, chunk);
      void err;
    }
    if (pacingMs > 0) await sleep(pacingMs);
  }
}

async function sendUsbPacket(
  dev: WebUsbDeviceLike,
  endpointOut: number,
  bytes: Uint8Array,
  pacingMs: number
): Promise<void> {
  if (!dev.opened) await dev.open();
  const chunkSize = 64;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const slice = new Uint8Array(bytes.subarray(offset, Math.min(bytes.length, offset + chunkSize)));
    await dev.transferOut(endpointOut, slice);
    if (pacingMs > 0) await sleep(pacingMs);
  }
}

/**
 * Builds a complete 1:1 monochrome thermal strip canvas including start/end margins
 * (for Safari/macOS native CUPS printing and 1:1 PNG export).
 */
export function buildFullStripPrintCanvas(
  contentCanvas: HTMLCanvasElement,
  stripState: StripSettings
): HTMLCanvasElement {
  const { heightPx } = getTapeSpecs(stripState.tapeWidth);
  const startPx = Math.max(0, stripState.startMarginPx);
  const endPx = Math.max(0, stripState.endMarginPx);
  const totalW = Math.max(1, startPx + contentCanvas.width + endPx);

  const out = document.createElement('canvas');
  out.width = totalW;
  out.height = heightPx;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, totalW, heightPx);
  ctx.drawImage(contentCanvas, startPx, 0);
  return out;
}

function tapeWidthToPhysicalMm(tapeWidth: TapeWidthKey): number {
  switch (tapeWidth) {
    case '6':
      return 6;
    case '9':
      return 9;
    case '19':
    case '19full':
      return 19;
    case '12':
    default:
      return 12;
  }
}

/**
 * Prints the thermal strip at exact 1:1 physical millimeters via native OS / Safari CUPS dialog.
 */
export async function printStripViaMacOsSystemPrint(
  contentCanvas: HTMLCanvasElement,
  stripState: StripSettings
): Promise<number> {
  const fullCanvas = buildFullStripPrintCanvas(contentCanvas, stripState);
  const totalW = fullCanvas.width;
  const widthMm = +(totalW / PX_PER_MM).toFixed(2);
  const heightMm = tapeWidthToPhysicalMm(stripState.tapeWidth);
  const dataUrl = fullCanvas.toDataURL('image/png');

  const existing = document.getElementById('labelmaker-print-sheet');
  if (existing) existing.remove();
  const existingStyle = document.getElementById('labelmaker-print-page-style');
  if (existingStyle) existingStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'labelmaker-print-page-style';
  styleEl.textContent = `@media print { @page { size: ${widthMm}mm ${heightMm}mm; margin: 0; } }`;
  document.head.appendChild(styleEl);

  const sheet = document.createElement('div');
  sheet.id = 'labelmaker-print-sheet';
  const img = document.createElement('img');
  img.src = dataUrl;
  img.alt = 'Thermal label strip';
  img.style.width = `${widthMm}mm`;
  img.style.height = `${heightMm}mm`;
  img.style.display = 'block';
  img.style.imageRendering = 'pixelated';
  sheet.appendChild(img);
  document.body.appendChild(sheet);

  await new Promise<void>((resolve) => {
    if (img.complete) resolve();
    else {
      img.onload = () => resolve();
      img.onerror = () => resolve();
    }
  });

  const cleanup = () => {
    sheet.remove();
    styleEl.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);

  // Brief frame yield so Safari commits the print sheet DOM before opening native Print UI
  await sleep(60);
  window.print();
  setTimeout(cleanup, 15000);
  return totalW;
}

export function exportStripAsPng(
  contentCanvas: HTMLCanvasElement,
  stripState: StripSettings,
  sessionName = 'strip'
): void {
  const fullCanvas = buildFullStripPrintCanvas(contentCanvas, stripState);
  const safeName = (sessionName || 'strip').replace(/[^a-z0-9_-]+/gi, '_').slice(0, 32);
  const a = document.createElement('a');
  a.href = fullCanvas.toDataURL('image/png');
  a.download = `LabelMaker_${safeName}_${stripState.tapeWidth}mm_180dpi.png`;
  a.click();
}

export async function printBitmapWithConnection(
  conn: ActivePrinterConnection,
  contentCanvas: HTMLCanvasElement,
  stripState: StripSettings,
  settings: AppSettings
): Promise<number> {
  if (conn.transport === 'macos_print') {
    return printStripViaMacOsSystemPrint(contentCanvas, stripState);
  }

  const { packet, totalCols } = buildDymoRasterPacket(contentCanvas, stripState, settings);
  const platform = detectPlatform();
  const effectivePacing =
    platform.isMacOS && settings.macUsbHubSafeMode
      ? Math.max(8, settings.usbPacing)
      : settings.usbPacing;

  if (conn.transport === 'webusb') {
    await sendUsbPacket(conn.device, conn.endpointOut, packet, effectivePacing);
    return totalCols;
  }

  await sendHidPacket(conn.device, packet, effectivePacing);
  return totalCols;
}
