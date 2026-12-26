import { afterEach, describe, expect, it, vi } from 'vitest';
import { compressImage, fitWithin } from './compress-image';

describe('fitWithin', () => {
  it('scales down by the longest edge and never enlarges', () => {
    expect(fitWithin(2752, 1536, 1200)).toEqual({ width: 1200, height: 670 });
    expect(fitWithin(1000, 4000, 2000)).toEqual({ width: 500, height: 2000 });
    expect(fitWithin(300, 200, 1200)).toEqual({ width: 300, height: 200 });
  });
});

describe('compressImage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // jsdom 沒有 canvas，只模擬瀏覽器支援的輸出格式與像素透明度
  const stubCanvas = ({ supported, alpha }: { supported: string[]; alpha: number }) => {
    vi.stubGlobal('createImageBitmap', async () => ({ width: 3000, height: 1500, close: vi.fn() }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      return {
        canvas: this,
        drawImage: vi.fn(),
        fillRect: vi.fn(),
        getImageData: () => ({ data: [0, 0, 0, alpha] }),
      } as never;
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback, type = '') => {
      callback(new Blob(['x'], { type: supported.includes(type) ? type : 'image/png' }));
    });
  };
  const png = new File(['x'.repeat(100)], 'shot.png', { type: 'image/png' });
  const chrome = ['image/webp', 'image/jpeg'];
  const safari = ['image/jpeg'];

  it('converts content images to WebP when the browser supports it', async () => {
    stubCanvas({ supported: chrome, alpha: 0 });
    const result = await compressImage(png, 'content');
    expect([result.name, result.type]).toEqual(['shot.webp', 'image/webp']);
  });

  it('falls back to JPEG for opaque content images in Safari', async () => {
    stubCanvas({ supported: safari, alpha: 255 });
    const result = await compressImage(png, 'content');
    expect([result.name, result.type]).toEqual(['shot.jpg', 'image/jpeg']);
  });

  it('keeps transparent content images unchanged in Safari', async () => {
    stubCanvas({ supported: safari, alpha: 0 });
    expect(await compressImage(png, 'content')).toBe(png);
  });

  it('always converts covers to JPEG', async () => {
    stubCanvas({ supported: chrome, alpha: 0 });
    const result = await compressImage(png, 'cover');
    expect([result.name, result.type]).toEqual(['shot.jpg', 'image/jpeg']);
  });

  it('leaves GIF files untouched to keep animations', async () => {
    const gif = new File(['x'], 'a.gif', { type: 'image/gif' });
    expect(await compressImage(gif, 'content')).toBe(gif);
  });

  it('falls back to the original file when it cannot be decoded', async () => {
    vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('decode failed')));
    const broken = new File(['x'], 'a.png', { type: 'image/png' });
    expect(await compressImage(broken, 'cover')).toBe(broken);
  });
});
