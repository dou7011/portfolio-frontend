export type ImagePurpose = 'cover' | 'content';

const FORMATS = {
  jpeg: { type: 'image/jpeg', extension: 'jpg', quality: 0.8 },
  webp: { type: 'image/webp', extension: 'webp', quality: 0.85 },
} as const;

// 依序嘗試 formats，直到瀏覽器支援為止（Safari 無法輸出 WebP）。
// 封面同時是社群分享預覽圖，用相容性最好的 JPEG；
// 內文與圖片集多為截圖，保留較大尺寸以便閱讀文字，也不可把透明背景填滿。
const PRESETS: Record<
  ImagePurpose,
  { maxEdge: number; formats: (keyof typeof FORMATS)[]; fillTransparency: boolean }
> = {
  cover: { maxEdge: 1200, formats: ['jpeg'], fillTransparency: true },
  content: { maxEdge: 2000, formats: ['webp', 'jpeg'], fillTransparency: false },
};

/** 等比縮小到最長邊不超過 maxEdge，不放大。 */
export function fitWithin(width: number, height: number, maxEdge: number) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

function hasTransparency(context: CanvasRenderingContext2D): boolean {
  const { data } = context.getImageData(0, 0, context.canvas.width, context.canvas.height);
  for (let alpha = 3; alpha < data.length; alpha += 4) {
    if (data[alpha] < 255) return true;
  }
  return false;
}

/**
 * 上傳前在瀏覽器縮小並重新編碼圖片。
 * 以下情況沿用原檔：GIF（可能是動畫）、瀏覽器無法解碼、沒有合適的輸出格式，或結果沒有變小。
 */
export async function compressImage(file: File, purpose: ImagePurpose): Promise<File> {
  if (file.type === 'image/gif') return file;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }

  try {
    const { maxEdge, formats, fillTransparency } = PRESETS[purpose];
    const canvas = document.createElement('canvas');
    Object.assign(canvas, fitWithin(bitmap.width, bitmap.height, maxEdge));
    const context = canvas.getContext('2d');
    if (!context) return file;

    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    for (const format of formats) {
      const { type, extension, quality } = FORMATS[format];
      if (format === 'jpeg') {
        // JPEG 沒有透明度，未填底色的透明區域會變成黑色
        if (!fillTransparency && hasTransparency(context)) return file;
        context.globalCompositeOperation = 'destination-over';
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
      }

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, type, quality);
      });
      // 不支援指定格式的瀏覽器會改輸出 PNG，換下一個格式
      if (blob?.type !== type) continue;
      if (blob.size >= file.size) return file;

      const baseName = file.name.replace(/\.[^.]*$/, '') || 'image';
      return new File([blob], `${baseName}.${extension}`, { type });
    }
    return file;
  } finally {
    bitmap.close();
  }
}
