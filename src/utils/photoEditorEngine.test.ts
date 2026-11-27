import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PHOTO_FILTERS,
  applySharpnessToImageData,
  computeOrientedDimensions,
  createDefaultPhotoRecipe,
  processPixelBufferWithRecipe,
} from './photoEditorEngine.ts';

test('PHOTO_FILTERS provides all 14 required filters', () => {
  const ids = PHOTO_FILTERS.map((f) => f.id);
  assert.equal(ids.length, 14);
  for (const required of [
    'natural',
    'portrait',
    'cinematic',
    'vintage',
    'bw',
    'warm',
    'cool',
    'romantic',
    'luxury',
    'dreamy',
    'birthday',
    'bright',
    'soft',
    'artistic',
  ] as const) {
    assert.ok(ids.includes(required), `Missing filter: ${required}`);
  }
});

test('processPixelBufferWithRecipe leaves neutral pixel intact under natural recipe', () => {
  const buf = new Uint8ClampedArray([120, 140, 160, 255]);
  const recipe = createDefaultPhotoRecipe();
  processPixelBufferWithRecipe(buf, recipe);
  assert.deepEqual(Array.from(buf), [120, 140, 160, 255]);
});

test('Black & White filter converts color pixels to equal R=G=B grayscale channels', () => {
  const buf = new Uint8ClampedArray([220, 60, 30, 255]);
  const recipe = {
    ...createDefaultPhotoRecipe(),
    filterId: 'bw' as const,
    filterIntensity: 100,
  };
  processPixelBufferWithRecipe(buf, recipe);
  assert.equal(buf[0], buf[1]);
  assert.equal(buf[1], buf[2]);
  assert.equal(buf[3], 255);
});

test('Warm and Cool filters shift red/blue balance inversely', () => {
  const warmBuf = new Uint8ClampedArray([128, 128, 128, 255]);
  processPixelBufferWithRecipe(warmBuf, {
    ...createDefaultPhotoRecipe(),
    warmth: 60,
  });
  assert.ok(warmBuf[0] > warmBuf[2], 'Warmth > 0 should boost red over blue');

  const coolBuf = new Uint8ClampedArray([128, 128, 128, 255]);
  processPixelBufferWithRecipe(coolBuf, {
    ...createDefaultPhotoRecipe(),
    warmth: -60,
  });
  assert.ok(coolBuf[2] > coolBuf[0], 'Warmth < 0 should boost blue over red');
});

test('applySharpnessToImageData accentuates edge contrast cleanly without out-of-bounds corruption', () => {
  const w = 4;
  const h = 4;
  const data = new Uint8ClampedArray(w * h * 4).fill(100);
  // Make center pixel slightly brighter edge
  const centerIdx = (1 * w + 1) * 4;
  data[centerIdx] = 140;
  data[centerIdx + 1] = 140;
  data[centerIdx + 2] = 140;
  applySharpnessToImageData(data, w, h, 100);
  assert.ok(data[centerIdx] > 140);
});

test('computeOrientedDimensions respects crop and 90/270 rotation swaps', () => {
  const recipe = {
    ...createDefaultPhotoRecipe(),
    rotationDeg: 90 as const,
    crop: { x: 0.1, y: 0.2, width: 0.5, height: 0.4 },
  };
  const dims = computeOrientedDimensions(1000, 500, recipe);
  assert.equal(dims.cropX, 100);
  assert.equal(dims.cropY, 100);
  assert.equal(dims.cropW, 500);
  assert.equal(dims.cropH, 200);
  assert.equal(dims.outW, 200);
  assert.equal(dims.outH, 500);
});
