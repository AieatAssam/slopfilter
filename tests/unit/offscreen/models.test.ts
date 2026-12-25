// @vitest-environment node
import { RawImage, ViTImageProcessor } from '@huggingface/transformers';
import { describe, expect, test } from 'vitest';
import {
  applyForensicsGeometry,
  MODEL_IDS,
  OPTIONAL_MODEL_IDS,
  selectBackend,
} from '@/offscreen/models';

describe('inference backend selection', () => {
  test('keeps the first-run model set to embedder and image forensics', () => {
    expect(Object.keys(MODEL_IDS)).toEqual(['embedder', 'imageForensics']);
  });

  test('defaults to WASM without WebGPU', () => {
    expect(selectBackend(MODEL_IDS.embedder.id, {})).toBe('wasm');
  });

  test('keeps WASM when WebGPU is not allowlisted', () => {
    expect(selectBackend(MODEL_IDS.embedder.id, { gpu: {} })).toBe('wasm');
  });

  test('never selects WebGPU for an unknown model', () => {
    expect(selectBackend('unknown/model', { gpu: {} })).toBe('wasm');
  });

  test('uses the approved compact image-forensics model', () => {
    expect(MODEL_IDS.imageForensics).toEqual({
      id: 'onnx-community/CommunityForensics-DeepfakeDet-ViT-ONNX',
      revision: 'f9fc6516b37cd7d1bec3b94847b3682ce97249f0',
      dtype: 'q4f16',
    });
  });

  test('keeps the optional text-pattern model out of the first-run set', () => {
    expect(OPTIONAL_MODEL_IDS.textPattern).toEqual({
      id: 'trentmkelly/slop-detector-mini-2',
      revision: '30775d5640f1ac6524d6a469d02e531e37852360',
    });
    expect(Object.values(MODEL_IDS)).not.toContain(OPTIONAL_MODEL_IDS.textPattern);
  });
});

describe('image forensics preprocessing', () => {
  const published = {
    image_processor_type: 'ViTImageProcessor',
    crop_size: 384,
    do_normalize: true,
    do_rescale: true,
    do_resize: true,
    image_mean: [0.48145466, 0.4578275, 0.40821073],
    image_std: [0.26862954, 0.26130258, 0.27577711],
    resample: 3,
    size: { height: 440, width: 440 },
  };

  test.each([
    [680, 383],
    [383, 680],
    [128, 128],
  ])('feeds the model 384px input for a %ix%i image', async (width, height) => {
    const processor = new ViTImageProcessor(published);
    applyForensicsGeometry(processor);
    const image = new RawImage(
      new Uint8ClampedArray(width * height * 3).fill(120),
      width,
      height,
      3,
    );

    const { pixel_values } = await processor(image);

    expect(pixel_values.dims).toEqual([1, 3, 384, 384]);
  });
});
