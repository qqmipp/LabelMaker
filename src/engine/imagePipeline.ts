import type { ImageSpec } from '../types';

const decodedImageCache = new Map<string, HTMLImageElement>();
const decodeListeners = new Set<() => void>();

export function onImageDecoded(listener: () => void): () => void {
  decodeListeners.add(listener);
  return () => decodeListeners.delete(listener);
}

export function createDefaultImageSpec(
  origDataUrl: string,
  title = 'Image',
  overrides: Partial<ImageSpec> = {},
  defThreshold = 160,
  defAutoCrop = true
): ImageSpec {
  return {
    origDataUrl,
    title,
    crop: overrides.crop ? { ...overrides.crop } : { x: 0, y: 0, w: 1, h: 1 },
    rotate: overrides.rotate || 0,
    flipX: !!overrides.flipX,
    flipY: !!overrides.flipY,
    fitMode: overrides.fitMode || 'contain',
    threshold: overrides.threshold ?? defThreshold,
    brightness: overrides.brightness ?? 0,
    contrast: overrides.contrast ?? 0,
    invert: !!overrides.invert,
    dither: overrides.dither || 'threshold',
    autoTrim: overrides.autoTrim !== undefined ? !!overrides.autoTrim : defAutoCrop,
  };
}

export function ensureDecodedImage(dataUrl: string | undefined): HTMLImageElement | null {
  if (!dataUrl) return null;
  const cached = decodedImageCache.get(dataUrl);
  if (cached && cached.complete && cached.naturalWidth > 0) return cached;
  if (!cached) {
    const im = new Image();
    im.onload = () => {
      decodeListeners.forEach((fn) => fn());
    };
    im.src = dataUrl;
    decodedImageCache.set(dataUrl, im);
  }
  return null;
}

export function ensureDecodedImageAsync(dataUrl: string | undefined): Promise<HTMLImageElement | null> {
  return new Promise((resolve, reject) => {
    if (!dataUrl) {
      resolve(null);
      return;
    }
    const cached = decodedImageCache.get(dataUrl);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      resolve(cached);
      return;
    }
    const im = new Image();
    im.onload = () => {
      decodedImageCache.set(dataUrl, im);
      resolve(im);
    };
    im.onerror = () => reject(new Error('Failed to decode image'));
    im.src = dataUrl;
  });
}

export function isImageFile(file: File | null | undefined): boolean {
  if (!file) return false;
  if (file.type && file.type.startsWith('image/')) return true;
  return /\.(png|jpe?g|gif|webp|bmp|svg|ico)$/i.test(file.name || '');
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ''));
    fr.onerror = () => reject(new Error('Failed to read file'));
    fr.readAsDataURL(file);
  });
}

export function processImageToCanvas(
  imageSpec: ImageSpec,
  targetH: number,
  fixedBoxW: number | null = null,
  fallbackThreshold = 160
): HTMLCanvasElement {
  const img = ensureDecodedImage(imageSpec?.origDataUrl);
  if (!img) {
    const ph = document.createElement('canvas');
    ph.width = Math.max(8, fixedBoxW || targetH);
    ph.height = Math.max(8, targetH);
    const p = ph.getContext('2d');
    if (p) {
      p.fillStyle = '#ffffff';
      p.fillRect(0, 0, ph.width, ph.height);
    }
    return ph;
  }

  const rot = (((imageSpec.rotate || 0) % 360) + 360) % 360;
  const swapDims = rot === 90 || rot === 270;
  const upW = swapDims ? img.naturalHeight : img.naturalWidth;
  const upH = swapDims ? img.naturalWidth : img.naturalHeight;

  const rotCanvas = document.createElement('canvas');
  rotCanvas.width = Math.max(1, upW);
  rotCanvas.height = Math.max(1, upH);
  const rctx = rotCanvas.getContext('2d')!;
  rctx.fillStyle = '#ffffff';
  rctx.fillRect(0, 0, rotCanvas.width, rotCanvas.height);
  rctx.save();
  rctx.translate(rotCanvas.width / 2, rotCanvas.height / 2);
  rctx.rotate((rot * Math.PI) / 180);
  rctx.scale(imageSpec.flipX ? -1 : 1, imageSpec.flipY ? -1 : 1);
  rctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  rctx.restore();

  const c = imageSpec.crop || { x: 0, y: 0, w: 1, h: 1 };
  const sx = Math.max(0, Math.min(upW - 1, Math.round(c.x * upW)));
  const sy = Math.max(0, Math.min(upH - 1, Math.round(c.y * upH)));
  const sw = Math.max(1, Math.min(upW - sx, Math.round(c.w * upW)));
  const sh = Math.max(1, Math.min(upH - sy, Math.round(c.h * upH)));

  const destH = Math.max(4, Math.round(targetH));
  const destW = fixedBoxW ? Math.max(4, Math.round(fixedBoxW)) : Math.max(4, Math.round((sw / sh) * destH));

  const work = document.createElement('canvas');
  work.width = destW;
  work.height = destH;
  const wctx = work.getContext('2d', { willReadFrequently: true })!;
  wctx.fillStyle = '#ffffff';
  wctx.fillRect(0, 0, destW, destH);

  if (fixedBoxW && imageSpec.fitMode === 'cover') {
    const scale = Math.max(destW / sw, destH / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    wctx.drawImage(rotCanvas, sx, sy, sw, sh, (destW - dw) / 2, (destH - dh) / 2, dw, dh);
  } else if (fixedBoxW) {
    const scale = Math.min(destW / sw, destH / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    wctx.drawImage(rotCanvas, sx, sy, sw, sh, (destW - dw) / 2, (destH - dh) / 2, dw, dh);
  } else {
    wctx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, destW, destH);
  }

  const imgData = wctx.getImageData(0, 0, destW, destH);
  const d = imgData.data;
  const gray = new Float32Array(destW * destH);
  const bright = (imageSpec.brightness || 0) * 2.55;
  const contr = imageSpec.contrast || 0;
  const cFactor = (259 * (contr + 255)) / (255 * (259 - contr));

  for (let i = 0; i < destW * destH; i++) {
    const p = i * 4;
    let lum = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
    lum = cFactor * (lum - 128) + 128 + bright;
    if (imageSpec.invert) lum = 255 - lum;
    gray[i] = Math.max(0, Math.min(255, lum));
  }

  const thresh = imageSpec.threshold ?? fallbackThreshold;
  const mode = imageSpec.dither || 'threshold';

  if (mode === 'atkinson' || mode === 'floyd') {
    for (let y = 0; y < destH; y++) {
      for (let x = 0; x < destW; x++) {
        const idx = y * destW + x;
        const oldVal = gray[idx];
        const newVal = oldVal < thresh ? 0 : 255;
        gray[idx] = newVal;
        const err = oldVal - newVal;
        if (mode === 'atkinson') {
          const e8 = err / 8;
          if (x + 1 < destW) gray[idx + 1] += e8;
          if (x + 2 < destW) gray[idx + 2] += e8;
          if (y + 1 < destH) {
            if (x > 0) gray[idx + destW - 1] += e8;
            gray[idx + destW] += e8;
            if (x + 1 < destW) gray[idx + destW + 1] += e8;
          }
          if (y + 2 < destH) gray[idx + destW * 2] += e8;
        } else {
          if (x + 1 < destW) gray[idx + 1] += err * (7 / 16);
          if (y + 1 < destH) {
            if (x > 0) gray[idx + destW - 1] += err * (3 / 16);
            gray[idx + destW] += err * (5 / 16);
            if (x + 1 < destW) gray[idx + destW + 1] += err * (1 / 16);
          }
        }
      }
    }
  }

  let minX = destW;
  let maxX = -1;
  for (let y = 0; y < destH; y++) {
    for (let x = 0; x < destW; x++) {
      const idx = y * destW + x;
      const isBlack = mode === 'threshold' ? gray[idx] < thresh : gray[idx] < 128;
      const v = isBlack ? 0 : 255;
      const p = idx * 4;
      d[p] = d[p + 1] = d[p + 2] = v;
      d[p + 3] = 255;
      if (isBlack) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }
  wctx.putImageData(imgData, 0, 0);

  if (!fixedBoxW && imageSpec.autoTrim && maxX >= minX) {
    const trimmedW = maxX - minX + 1;
    const out = document.createElement('canvas');
    out.width = trimmedW;
    out.height = destH;
    out.getContext('2d')!.drawImage(work, minX, 0, trimmedW, destH, 0, 0, trimmedW, destH);
    return out;
  }
  return work;
}
