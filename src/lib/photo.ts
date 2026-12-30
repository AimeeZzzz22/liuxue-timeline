// 报平安的照片：在手机上先缩小、重新压成 JPEG，再存。
// 重新画一遍的同时，照片里自带的拍摄地点、时间、手机型号这些附加信息都会被去掉。
export const PHOTO_MAX_CHARS = 150000;
export const BASE64 = /^[A-Za-z0-9+/]+=*$/;

async function load(file: Blob): Promise<{ w: number; h: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void }> {
  if ('createImageBitmap' in window) {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { w: bmp.width, h: bmp.height, draw: (ctx, w, h) => ctx.drawImage(bmp, 0, 0, w, h) };
    } catch { /* 有的浏览器不认这种格式，换下面的办法 */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((ok, bad) => { img.onload = () => ok(); img.onerror = () => bad(new Error('load')); img.src = url; });
    return { w: img.naturalWidth, h: img.naturalHeight, draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 返回不带前缀的 base64；处理不了返回 null */
export async function shrinkPhoto(file: Blob): Promise<string | null> {
  try {
    const src = await load(file);
    if (!src.w || !src.h) return null;
    // 先试长边 720，太大就降画质，再不行缩到 560、420
    for (const edge of [720, 560, 420]) {
      const k = Math.min(1, edge / Math.max(src.w, src.h));
      const w = Math.max(1, Math.round(src.w * k)), h = Math.max(1, Math.round(src.h * k));
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      src.draw(ctx, w, h);
      for (const q of [0.72, 0.6, 0.48]) {
        const data = canvas.toDataURL('image/jpeg', q).split(',')[1] ?? '';
        if (data && data.length <= PHOTO_MAX_CHARS && BASE64.test(data)) return data;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export const photoSrc = (b64: string) => 'data:image/jpeg;base64,' + b64;
