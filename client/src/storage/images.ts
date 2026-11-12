// Загрузка своих картинок: проверка типа и размера, уменьшение до 512 px.
// SVG сразу переводится в PNG: скрипты и внешние ссылки из него не исполняются и не попадают в проект.
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const MAX_SIDE = 512;
const TYPES = ['image/png', 'image/jpeg', 'image/svg+xml'];

export class ImageError extends Error {
  constructor(public key: string) {
    super(key);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new ImageError('error.imageBroken'));
    img.src = src;
  });
}

export interface ProcessedImage {
  data: string;
  w: number;
  h: number;
}

export async function processImageFile(file: File, maxSide = MAX_SIDE): Promise<ProcessedImage> {
  const type = file.type || (file.name.toLowerCase().endsWith('.svg') ? 'image/svg+xml' : '');
  if (!TYPES.includes(type)) throw new ImageError('error.imageType');
  if (file.size > MAX_UPLOAD_BYTES) throw new ImageError('error.imageSize');
  let src: string;
  if (type === 'image/svg+xml') {
    // <img> не выполняет скрипты SVG и не грузит внешние ресурсы; дальше рисуем в canvas → PNG
    const text = await file.text();
    if (!/<svg[\s>]/i.test(text)) throw new ImageError('error.imageBroken');
    src = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
  } else {
    src = URL.createObjectURL(file);
  }
  try {
    const img = await loadImage(src);
    let w = img.naturalWidth || 300;
    let h = img.naturalHeight || 300;
    const k = Math.min(1, maxSide / Math.max(w, h));
    w = Math.max(1, Math.round(w * k));
    h = Math.max(1, Math.round(h * k));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')!.drawImage(img, 0, 0, w, h);
    const data = type === 'image/jpeg' ? c.toDataURL('image/jpeg', 0.88) : c.toDataURL('image/png');
    return { data, w, h };
  } finally {
    URL.revokeObjectURL(src);
  }
}

export { loadImage };
