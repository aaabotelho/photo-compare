import { toDay } from './dates';

const MAX_SIDE = 2400;

export const canvasToJpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not save the picture'))), 'image/jpeg', 0.9),
  );

export async function decode(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Makes an imported photo at most 2400 px on its long side, so hundreds of them fit on a phone */
export async function shrink(file: Blob): Promise<Blob> {
  const img = await decode(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvasToJpeg(canvas);
}

/**
 * Saves a photo as it was placed in a 3:4 frame: `x` and `y` are shares of the frame, `turn` is in
 * degrees. Does the same as the CSS `translate() scale() rotate()` with `object-fit: cover`.
 */
export async function cropTo(blob: Blob, view: { zoom: number; x: number; y: number }, turn: number): Promise<Blob> {
  const img = await decode(blob);
  const { naturalWidth: w, naturalHeight: h } = img;
  const seen = Math.min(w, h * 0.75) / view.zoom; // pixels of the photo across the frame
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(Math.min(MAX_SIDE * 0.75, Math.max(900, seen)));
  canvas.height = Math.round((canvas.width * 4) / 3);
  const ctx = canvas.getContext('2d')!;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width * (0.5 + view.x), canvas.height * (0.5 + view.y));
  ctx.rotate((turn * Math.PI) / 180);
  const scale = Math.max(canvas.width / w, canvas.height / h) * view.zoom;
  ctx.drawImage(img, (-w * scale) / 2, (-h * scale) / 2, w * scale, h * scale);
  return canvasToJpeg(canvas);
}

/** The day a JPEG was taken, as the camera wrote it in the file (EXIF), or null */
export function exifDay(buffer: ArrayBuffer): string | null {
  const v = new DataView(buffer);
  try {
    if (v.getUint16(0) !== 0xffd8) return null;
    let at = 2;
    while (at + 4 < v.byteLength) {
      const marker = v.getUint16(at);
      if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) return null;
      if (marker === 0xffe1 && v.getUint32(at + 4) === 0x45786966) {
        const tiff = at + 10;
        const little = v.getUint16(tiff) === 0x4949;
        const u16 = (o: number) => v.getUint16(tiff + o, little);
        const u32 = (o: number) => v.getUint32(tiff + o, little);
        const find = (ifd: number, tag: number) => {
          for (let i = 0, n = u16(ifd); i < n; i++) if (u16(ifd + 2 + i * 12) === tag) return u32(ifd + 2 + i * 12 + 8);
          return null;
        };
        const exif = find(u32(4), 0x8769);
        const date = exif === null ? null : find(exif, 0x9003);
        if (date === null) return null;
        let text = '';
        for (let i = 0; i < 10; i++) text += String.fromCharCode(v.getUint8(tiff + date + i));
        const day = text.replaceAll(':', '-');
        return /^[12]\d{3}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(day) ? day : null;
      }
      at += 2 + v.getUint16(at + 2);
    }
  } catch {
    // A cut or unusual file: treated as having no date
  }
  return null;
}

export async function readImport(file: File): Promise<{ blob: Blob; takenOn: string }> {
  const day = exifDay(await file.slice(0, 256 * 1024).arrayBuffer());
  return { blob: await shrink(file), takenOn: day ?? toDay(new Date(file.lastModified || Date.now())) };
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
