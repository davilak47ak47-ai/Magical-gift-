import type { PhotoEditAdjustments, PhotoFilterId } from '../types/gift';

export interface PhotoFilterDefinition {
  id: PhotoFilterId;
  name: string;
  badgeColor: string;
  cssFilterPreview: string;
  contrastMult: number;
  brightnessShift: number;
  saturationMult: number;
  warmthShift: number;
  highlightsShift: number;
  shadowsShift: number;
  sepiaAmount: number;
  grayscaleAmount: number;
  fadeLift: number;
  vignetteAdd: number;
  tintRgb?: [number, number, number];
  tintStrength?: number;
  softGlow?: number;
}

export const PHOTO_FILTERS: PhotoFilterDefinition[] = [
  {
    id: 'natural',
    name: 'Natural',
    badgeColor: '#A89F91',
    cssFilterPreview: 'none',
    contrastMult: 1,
    brightnessShift: 0,
    saturationMult: 1,
    warmthShift: 0,
    highlightsShift: 0,
    shadowsShift: 0,
    sepiaAmount: 0,
    grayscaleAmount: 0,
    fadeLift: 0,
    vignetteAdd: 0,
  },
  {
    id: 'portrait',
    name: 'Portrait',
    badgeColor: '#E5989B',
    cssFilterPreview: 'brightness(1.05) contrast(1.04) saturate(1.06)',
    contrastMult: 1.04,
    brightnessShift: 8,
    saturationMult: 1.06,
    warmthShift: 12,
    highlightsShift: -10,
    shadowsShift: 16,
    sepiaAmount: 0.05,
    grayscaleAmount: 0,
    fadeLift: 4,
    vignetteAdd: 14,
    tintRgb: [255, 224, 210],
    tintStrength: 0.06,
  },
  {
    id: 'cinematic',
    name: 'Cinematic',
    badgeColor: '#2B5B6C',
    cssFilterPreview: 'contrast(1.16) saturate(0.92) brightness(0.96)',
    contrastMult: 1.18,
    brightnessShift: -5,
    saturationMult: 0.88,
    warmthShift: -8,
    highlightsShift: -16,
    shadowsShift: -8,
    sepiaAmount: 0,
    grayscaleAmount: 0,
    fadeLift: 10,
    vignetteAdd: 28,
    tintRgb: [36, 94, 114],
    tintStrength: 0.14,
  },
  {
    id: 'vintage',
    name: 'Vintage',
    badgeColor: '#B5835A',
    cssFilterPreview: 'sepia(0.36) contrast(0.94) brightness(1.02)',
    contrastMult: 0.94,
    brightnessShift: 4,
    saturationMult: 0.82,
    warmthShift: 24,
    highlightsShift: -12,
    shadowsShift: 14,
    sepiaAmount: 0.34,
    grayscaleAmount: 0,
    fadeLift: 18,
    vignetteAdd: 24,
    tintRgb: [240, 200, 140],
    tintStrength: 0.1,
  },
  {
    id: 'bw',
    name: 'Black & White',
    badgeColor: '#3A3A3D',
    cssFilterPreview: 'grayscale(1) contrast(1.15)',
    contrastMult: 1.18,
    brightnessShift: 2,
    saturationMult: 0,
    warmthShift: 0,
    highlightsShift: 8,
    shadowsShift: -6,
    sepiaAmount: 0,
    grayscaleAmount: 1,
    fadeLift: 4,
    vignetteAdd: 18,
  },
  {
    id: 'warm',
    name: 'Warm',
    badgeColor: '#D9822B',
    cssFilterPreview: 'sepia(0.18) saturate(1.16) brightness(1.04)',
    contrastMult: 1.05,
    brightnessShift: 7,
    saturationMult: 1.16,
    warmthShift: 34,
    highlightsShift: 6,
    shadowsShift: 8,
    sepiaAmount: 0.12,
    grayscaleAmount: 0,
    fadeLift: 2,
    vignetteAdd: 8,
    tintRgb: [255, 196, 120],
    tintStrength: 0.09,
  },
  {
    id: 'cool',
    name: 'Cool',
    badgeColor: '#4E80B8',
    cssFilterPreview: 'saturate(0.95) brightness(1.01) hue-rotate(8deg)',
    contrastMult: 1.06,
    brightnessShift: 2,
    saturationMult: 0.94,
    warmthShift: -34,
    highlightsShift: 4,
    shadowsShift: 6,
    sepiaAmount: 0,
    grayscaleAmount: 0,
    fadeLift: 4,
    vignetteAdd: 10,
    tintRgb: [130, 190, 255],
    tintStrength: 0.11,
  },
  {
    id: 'romantic',
    name: 'Romantic',
    badgeColor: '#C56B86',
    cssFilterPreview: 'saturate(1.1) brightness(1.06) contrast(0.98)',
    contrastMult: 0.98,
    brightnessShift: 10,
    saturationMult: 1.12,
    warmthShift: 16,
    highlightsShift: -6,
    shadowsShift: 18,
    sepiaAmount: 0.08,
    grayscaleAmount: 0,
    fadeLift: 10,
    vignetteAdd: 20,
    tintRgb: [248, 178, 206],
    tintStrength: 0.14,
    softGlow: 0.12,
  },
  {
    id: 'luxury',
    name: 'Luxury',
    badgeColor: '#D8B878',
    cssFilterPreview: 'contrast(1.14) saturate(1.08) sepia(0.14)',
    contrastMult: 1.16,
    brightnessShift: -2,
    saturationMult: 1.08,
    warmthShift: 18,
    highlightsShift: 12,
    shadowsShift: -10,
    sepiaAmount: 0.12,
    grayscaleAmount: 0,
    fadeLift: 3,
    vignetteAdd: 30,
    tintRgb: [216, 184, 120],
    tintStrength: 0.12,
  },
  {
    id: 'dreamy',
    name: 'Dreamy',
    badgeColor: '#B89BD8',
    cssFilterPreview: 'brightness(1.08) contrast(0.9) saturate(1.06)',
    contrastMult: 0.9,
    brightnessShift: 14,
    saturationMult: 1.06,
    warmthShift: 6,
    highlightsShift: 14,
    shadowsShift: 22,
    sepiaAmount: 0.04,
    grayscaleAmount: 0,
    fadeLift: 16,
    vignetteAdd: 14,
    tintRgb: [224, 196, 255],
    tintStrength: 0.12,
    softGlow: 0.25,
  },
  {
    id: 'birthday',
    name: 'Birthday',
    badgeColor: '#E85D75',
    cssFilterPreview: 'saturate(1.26) brightness(1.07) contrast(1.08)',
    contrastMult: 1.08,
    brightnessShift: 11,
    saturationMult: 1.28,
    warmthShift: 14,
    highlightsShift: 10,
    shadowsShift: 12,
    sepiaAmount: 0,
    grayscaleAmount: 0,
    fadeLift: 0,
    vignetteAdd: 6,
    tintRgb: [255, 210, 232],
    tintStrength: 0.08,
  },
  {
    id: 'bright',
    name: 'Bright',
    badgeColor: '#E7B448',
    cssFilterPreview: 'brightness(1.14) contrast(1.05) saturate(1.08)',
    contrastMult: 1.05,
    brightnessShift: 22,
    saturationMult: 1.08,
    warmthShift: 4,
    highlightsShift: 16,
    shadowsShift: 24,
    sepiaAmount: 0,
    grayscaleAmount: 0,
    fadeLift: 4,
    vignetteAdd: 0,
  },
  {
    id: 'soft',
    name: 'Soft',
    badgeColor: '#D6B6B0',
    cssFilterPreview: 'brightness(1.06) contrast(0.88) saturate(0.94)',
    contrastMult: 0.88,
    brightnessShift: 10,
    saturationMult: 0.92,
    warmthShift: 8,
    highlightsShift: -8,
    shadowsShift: 18,
    sepiaAmount: 0.06,
    grayscaleAmount: 0,
    fadeLift: 14,
    vignetteAdd: 8,
    softGlow: 0.15,
  },
  {
    id: 'artistic',
    name: 'Artistic',
    badgeColor: '#7C4D8C',
    cssFilterPreview: 'contrast(1.22) saturate(1.3) sepia(0.1)',
    contrastMult: 1.24,
    brightnessShift: -3,
    saturationMult: 1.32,
    warmthShift: -6,
    highlightsShift: 14,
    shadowsShift: -12,
    sepiaAmount: 0.08,
    grayscaleAmount: 0,
    fadeLift: 6,
    vignetteAdd: 26,
    tintRgb: [168, 110, 210],
    tintStrength: 0.11,
  },
];

export function getPhotoFilterDef(id: PhotoFilterId): PhotoFilterDefinition {
  return PHOTO_FILTERS.find((f) => f.id === id) || PHOTO_FILTERS[0];
}

export function createDefaultPhotoRecipe(): PhotoEditAdjustments {
  return {
    filterId: 'natural',
    filterIntensity: 85,
    brightness: 0,
    contrast: 0,
    exposure: 0,
    highlights: 0,
    shadows: 0,
    saturation: 0,
    warmth: 0,
    sharpness: 0,
    vignette: 0,
    backgroundBlur: 0,
    rotationDeg: 0,
    straightenDeg: 0,
    flipH: false,
    flipV: false,
    crop: {
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    },
  };
}

function clampByte(n: number): number {
  if (n <= 0) return 0;
  if (n >= 255) return 255;
  return Math.round(n);
}

/**
 * Pure pixel buffer processor implementing:
 * - Exposure, Brightness, Contrast, Highlights, Shadows, Saturation, Warmth
 * - All 14 built-in filters blended cleanly by filterIntensity (0..100)
 * Works identically in browser Canvas ImageData and Node unit tests.
 */
export function processPixelBufferWithRecipe(
  data: Uint8ClampedArray,
  recipe: PhotoEditAdjustments,
): void {
  const filterDef = getPhotoFilterDef(recipe.filterId);
  const fAmt = recipe.filterId === 'natural' ? 0 : Math.max(0, Math.min(1, recipe.filterIntensity / 100));

  const exposureMult = Math.pow(2, recipe.exposure / 65);
  const effectiveContrast =
    (1 + recipe.contrast / 100) * (1 + (filterDef.contrastMult - 1) * fAmt);
  const contrastFactor =
    (259 * (effectiveContrast * 128 - 128 + 255)) /
    (255 * (259 - (effectiveContrast * 128 - 128)));
  const brightnessOffset = (recipe.brightness * 1.15) + filterDef.brightnessShift * fAmt;
  const satMult = Math.max(
    0,
    (1 + recipe.saturation / 100) * (1 + (filterDef.saturationMult - 1) * fAmt),
  );
  const warmthTotal = (recipe.warmth * 0.45) + filterDef.warmthShift * fAmt;
  const highlightsAdj = (recipe.highlights * 0.55) + filterDef.highlightsShift * fAmt;
  const shadowsAdj = (recipe.shadows * 0.65) + filterDef.shadowsShift * fAmt;
  const sepiaAmt = filterDef.sepiaAmount * fAmt;
  const grayAmt = filterDef.grayscaleAmount * fAmt;
  const fadeLift = filterDef.fadeLift * fAmt;
  const tintStrength = (filterDef.tintStrength || 0) * fAmt;
  const tintRgb = filterDef.tintRgb;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    // 1. Exposure + Brightness
    r = r * exposureMult + brightnessOffset;
    g = g * exposureMult + brightnessOffset;
    b = b * exposureMult + brightnessOffset;

    // 2. Highlights & Shadows curve
    const lumRaw = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (shadowsAdj !== 0) {
      const shadowWeight = Math.pow(Math.max(0, 1 - lumRaw), 1.7);
      const delta = shadowsAdj * shadowWeight;
      r += delta;
      g += delta;
      b += delta;
    }
    if (highlightsAdj !== 0) {
      const hiWeight = Math.pow(Math.max(0, lumRaw), 1.7);
      const delta = highlightsAdj * hiWeight;
      r += delta;
      g += delta;
      b += delta;
    }

    // 3. Contrast
    if (Math.abs(effectiveContrast - 1) > 0.005) {
      r = contrastFactor * (r - 128) + 128;
      g = contrastFactor * (g - 128) + 128;
      b = contrastFactor * (b - 128) + 128;
    }

    // 4. Warmth / Color Temperature
    if (warmthTotal !== 0) {
      r += warmthTotal * 0.85;
      g += warmthTotal * 0.12;
      b -= warmthTotal * 0.85;
    }

    // 5. Saturation & Grayscale
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const finalSat = satMult * (1 - grayAmt);
    r = lum + (r - lum) * finalSat;
    g = lum + (g - lum) * finalSat;
    b = lum + (b - lum) * finalSat;

    // 6. Sepia (Vintage / Warm / Romantic / Luxury)
    if (sepiaAmt > 0.001) {
      const sr = 0.393 * r + 0.769 * g + 0.189 * b;
      const sg = 0.349 * r + 0.686 * g + 0.168 * b;
      const sb = 0.272 * r + 0.534 * g + 0.131 * b;
      r = r * (1 - sepiaAmt) + sr * sepiaAmt;
      g = g * (1 - sepiaAmt) + sg * sepiaAmt;
      b = b * (1 - sepiaAmt) + sb * sepiaAmt;
    }

    // 7. Color tint + Fade matte lift
    if (tintRgb && tintStrength > 0.001) {
      r = r * (1 - tintStrength) + tintRgb[0] * tintStrength;
      g = g * (1 - tintStrength) + tintRgb[1] * tintStrength;
      b = b * (1 - tintStrength) + tintRgb[2] * tintStrength;
    }

    if (fadeLift > 0) {
      r = Math.max(fadeLift, r + fadeLift * 0.35);
      g = Math.max(fadeLift, g + fadeLift * 0.35);
      b = Math.max(fadeLift, b + fadeLift * 0.35);
    }

    data[i] = clampByte(r);
    data[i + 1] = clampByte(g);
    data[i + 2] = clampByte(b);
  }
}

/**
 * 3x3 Unsharp-mask sharpness pass.
 */
export function applySharpnessToImageData(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  sharpness0To100: number,
): void {
  const amount = Math.max(0, Math.min(1, sharpness0To100 / 100)) * 0.85;
  if (amount <= 0.01 || width < 3 || height < 3) return;
  const copy = new Uint8ClampedArray(data);
  const stride = width * 4;

  for (let y = 1; y < height - 1; y += 1) {
    const rowOffset = y * stride;
    for (let x = 1; x < width - 1; x += 1) {
      const idx = rowOffset + x * 4;
      for (let c = 0; c < 3; c += 1) {
        const center = copy[idx + c];
        const blur =
          (copy[idx - 4 + c] +
            copy[idx + 4 + c] +
            copy[idx - stride + c] +
            copy[idx + stride + c]) *
          0.25;
        data[idx + c] = clampByte(center + (center - blur) * amount * 1.9);
      }
    }
  }
}

export function computeOrientedDimensions(
  srcWidth: number,
  srcHeight: number,
  recipe: PhotoEditAdjustments,
): {
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
  outW: number;
  outH: number;
} {
  const cx = Math.max(0, Math.min(0.95, recipe.crop.x));
  const cy = Math.max(0, Math.min(0.95, recipe.crop.y));
  const cw = Math.max(0.05, Math.min(1 - cx, recipe.crop.width));
  const ch = Math.max(0.05, Math.min(1 - cy, recipe.crop.height));

  const cropX = Math.round(cx * srcWidth);
  const cropY = Math.round(cy * srcHeight);
  const cropW = Math.max(1, Math.round(cw * srcWidth));
  const cropH = Math.max(1, Math.round(ch * srcHeight));

  const swapped = recipe.rotationDeg === 90 || recipe.rotationDeg === 270;
  return {
    cropX,
    cropY,
    cropW,
    cropH,
    outW: swapped ? cropH : cropW,
    outH: swapped ? cropW : cropH,
  };
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode photo for editing.'));
    img.src = src;
  });
}

export function renderPhotoRecipeToCanvas(
  source: HTMLImageElement | HTMLCanvasElement | HTMLVideoElement,
  recipe: PhotoEditAdjustments,
  maxDimension = 1800,
): HTMLCanvasElement {
  const srcW =
    source instanceof HTMLVideoElement
      ? source.videoWidth || 1280
      : source instanceof HTMLImageElement
        ? source.naturalWidth || source.width
        : source.width;
  const srcH =
    source instanceof HTMLVideoElement
      ? source.videoHeight || 720
      : source instanceof HTMLImageElement
        ? source.naturalHeight || source.height
        : source.height;

  const { cropX, cropY, cropW, cropH, outW, outH } = computeOrientedDimensions(srcW, srcH, recipe);
  const scale = maxDimension > 0 && Math.max(outW, outH) > maxDimension
    ? maxDimension / Math.max(outW, outH)
    : 1;

  const targetW = Math.max(1, Math.round(outW * scale));
  const targetH = Math.max(1, Math.round(outH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.save();
  ctx.translate(targetW / 2, targetH / 2);
  const totalRad = ((recipe.rotationDeg + recipe.straightenDeg) * Math.PI) / 180;
  ctx.rotate(totalRad);
  ctx.scale(recipe.flipH ? -1 : 1, recipe.flipV ? -1 : 1);

  // Subtle auto zoom during straighten so rotated corners do not leave dark triangles
  const straightenAbsRad = (Math.abs(recipe.straightenDeg) * Math.PI) / 180;
  const straightenZoom =
    straightenAbsRad > 0.001
      ? Math.cos(straightenAbsRad) + Math.sin(straightenAbsRad) * Math.max(targetW / targetH, targetH / targetW)
      : 1;

  const drawW = (recipe.rotationDeg === 90 || recipe.rotationDeg === 270 ? targetH : targetW) * straightenZoom;
  const drawH = (recipe.rotationDeg === 90 || recipe.rotationDeg === 270 ? targetW : targetH) * straightenZoom;
  ctx.drawImage(source, cropX, cropY, cropW, cropH, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  // Pixel tone + filter pass
  const imgData = ctx.getImageData(0, 0, targetW, targetH);
  processPixelBufferWithRecipe(imgData.data, recipe);
  if (recipe.sharpness > 0) {
    applySharpnessToImageData(imgData.data, targetW, targetH, recipe.sharpness);
  }
  ctx.putImageData(imgData, 0, 0);

  // Portrait center-focus background blur / dreamy glow
  const filterDef = getPhotoFilterDef(recipe.filterId);
  const blurStrength = Math.max(0, Math.min(100, recipe.backgroundBlur));
  if (blurStrength > 1) {
    const blurCanvas = document.createElement('canvas');
    blurCanvas.width = targetW;
    blurCanvas.height = targetH;
    const bctx = blurCanvas.getContext('2d');
    if (bctx) {
      const pxRadius = Math.max(2, Math.round((blurStrength / 100) * 18));
      bctx.filter = `blur(${pxRadius}px)`;
      bctx.drawImage(canvas, 0, 0);
      // Punch out soft clear oval in the center so subject stays sharp
      bctx.filter = 'none';
      bctx.globalCompositeOperation = 'destination-out';
      const maxR = Math.max(targetW, targetH) * 0.52;
      const grad = bctx.createRadialGradient(
        targetW * 0.5,
        targetH * 0.45,
        maxR * 0.28,
        targetW * 0.5,
        targetH * 0.48,
        maxR * 0.88,
      );
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.55, 'rgba(0,0,0,0.7)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      bctx.fillStyle = grad;
      bctx.fillRect(0, 0, targetW, targetH);

      ctx.drawImage(blurCanvas, 0, 0);
    }
  }

  if (filterDef.softGlow && recipe.filterId !== 'natural') {
    const glowAmt = filterDef.softGlow * (recipe.filterIntensity / 100);
    if (glowAmt > 0.02) {
      ctx.save();
      ctx.globalAlpha = glowAmt;
      ctx.globalCompositeOperation = 'screen';
      ctx.filter = 'blur(8px)';
      ctx.drawImage(canvas, 0, 0);
      ctx.restore();
    }
  }

  // Radial vignette
  const totalVignette = Math.min(
    100,
    recipe.vignette + (recipe.filterId === 'natural' ? 0 : filterDef.vignetteAdd * (recipe.filterIntensity / 100)),
  );
  if (totalVignette > 1) {
    const alpha = Math.min(0.75, (totalVignette / 100) * 0.72);
    const outerR = Math.hypot(targetW / 2, targetH / 2);
    const grad = ctx.createRadialGradient(
      targetW / 2,
      targetH / 2,
      outerR * 0.35,
      targetW / 2,
      targetH / 2,
      outerR,
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(10, 6, 8, ${alpha.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, targetW, targetH);
  }

  return canvas;
}

export async function exportEditedPhotoBlob(
  sourceUrl: string,
  recipe: PhotoEditAdjustments,
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' = 'image/jpeg',
  quality = 0.92,
): Promise<{ blob: Blob; dataUrl: string }> {
  const img = await loadImageElement(sourceUrl);
  const canvas = renderPhotoRecipeToCanvas(img, recipe, 2200);
  const dataUrl = canvas.toDataURL(mimeType, quality);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode edited photograph.'))),
      mimeType,
      quality,
    );
  });
  return { blob, dataUrl };
}
