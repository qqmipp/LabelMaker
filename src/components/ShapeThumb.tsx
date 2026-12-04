import React, { useEffect, useRef } from 'react';
import { getShapeCatalogEntry, renderShapeBitmap } from '../engine/shapesCatalog';
import type { ShapePresetId } from '../types';

interface ShapeThumbProps {
  shapeId: ShapePresetId;
  height?: number;
  maxWidth?: number;
  className?: string;
}

export const ShapeThumb: React.FC<ShapeThumbProps> = ({
  shapeId,
  height = 24,
  maxWidth = 52,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const entry = getShapeCatalogEntry(shapeId);
    const bmp = renderShapeBitmap(shapeId, 32, entry.defaultStrokePx, entry.defaultFilled);
    const ratio = bmp.width / Math.max(1, bmp.height);
    let drawH = height;
    let drawW = Math.round(drawH * ratio);
    if (drawW > maxWidth) {
      drawW = maxWidth;
      drawH = Math.max(6, Math.round(drawW / ratio));
    }

    c.width = bmp.width;
    c.height = bmp.height;
    c.style.width = `${drawW}px`;
    c.style.height = `${drawH}px`;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0);
  }, [shapeId, height, maxWidth]);

  return (
    <canvas
      ref={canvasRef}
      className={`pixelated block bg-white rounded-[2px] ${className}`}
      aria-hidden="true"
    />
  );
};
