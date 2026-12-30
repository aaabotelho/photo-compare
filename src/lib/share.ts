import type { View } from '../screens/PanZoom';
import { canvasToJpeg, decode, download } from './photo';

interface Side {
  blob: Blob;
  view: View;
  label: string;
}

const WIDTH = 900;
const HEIGHT = 1200;
const GAP = 12;
const FOOTER = 110;

/** One picture with both photos side by side, zoomed and moved as on the screen, and their dates */
export async function comparisonPicture(before: Side, after: Side, footer: string): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * 2 + GAP;
  canvas.height = HEIGHT + FOOTER;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (const [i, side] of [before, after].entries()) {
    const img = await decode(side.blob);
    const left = i * (WIDTH + GAP);
    const scale = Math.max(WIDTH / img.naturalWidth, HEIGHT / img.naturalHeight) * side.view.zoom;
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, 0, WIDTH, HEIGHT);
    ctx.clip();
    ctx.drawImage(img, left + WIDTH * (0.5 + side.view.x) - w / 2, HEIGHT * (0.5 + side.view.y) - h / 2, w, h);
    ctx.restore();
  }

  ctx.fillStyle = '#1b1f1c';
  ctx.textBaseline = 'middle';
  const y = HEIGHT + FOOTER / 2;
  ctx.font = '600 44px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(before.label, 28, y);
  ctx.textAlign = 'right';
  ctx.fillText(after.label, canvas.width - 28, y);
  ctx.font = '400 38px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#5a635d';
  ctx.textAlign = 'center';
  ctx.fillText(footer, canvas.width / 2, y);
  return canvasToJpeg(canvas);
}

/** Opens the phone's share sheet, or saves the picture where there is none */
export async function sharePicture(blob: Blob, name: string) {
  const file = new File([blob], name, { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return; // closed by the person
    }
  }
  download(file, name);
}
