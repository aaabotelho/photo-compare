import { useRef } from 'react';

/** Zoom 1 to 4; x and y are a share of the frame. */
export interface View { zoom: number; x: number; y: number }
export const START_VIEW: View = { zoom: 1, x: 0, y: 0 };

/** Keeps the photo covering the frame: it can only move as far as the zoom leaves room */
export function clampView(v: View): View {
  const zoom = Math.min(4, Math.max(1, v.zoom));
  const room = (zoom - 1) / 2;
  const clamp = (n: number) => Math.min(room, Math.max(-room, n));
  return { zoom, x: clamp(v.x), y: clamp(v.y) };
}
export const viewTransform = (v: View) => `translate(${v.x * 100}%, ${v.y * 100}%) scale(${v.zoom})`;

/** A see-through layer over a photo: pinch or wheel to zoom, drag to move, arrow keys and + / - too */
export function PanZoom({ view, onChange, onTap, label, clamp = clampView }: { view: View; onChange: (v: View) => void; onTap?: (x: number) => void; label: string; clamp?: (v: View) => View }) {
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);
  const now = useRef(view);
  now.current = view;
  const set = (v: Partial<View>) => {
    now.current = clamp({ ...now.current, ...v });
    onChange(now.current);
  };
  const spread = () => {
    const [a, b] = [...fingers.current.values()];
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  };

  return (
    <div
      className="panzoom" role="application" aria-label={label} tabIndex={0}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        start.current = fingers.current.size === 1 ? { x: e.clientX, y: e.clientY, moved: false } : null;
        if (fingers.current.size === 2) pinch.current = { distance: spread(), zoom: now.current.zoom };
      }}
      onPointerMove={(e) => {
        const last = fingers.current.get(e.pointerId);
        if (!last) return;
        fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 6) start.current.moved = true;
        if (pinch.current && fingers.current.size === 2) return set({ zoom: (pinch.current.zoom * spread()) / pinch.current.distance });
        const box = e.currentTarget.getBoundingClientRect();
        set({ x: now.current.x + (e.clientX - last.x) / box.width, y: now.current.y + (e.clientY - last.y) / box.height });
      }}
      onPointerUp={(e) => {
        fingers.current.delete(e.pointerId);
        pinch.current = null;
        const box = e.currentTarget.getBoundingClientRect();
        if (start.current && !start.current.moved) onTap?.((e.clientX - box.left) / box.width);
        start.current = null;
      }}
      onPointerCancel={(e) => {
        fingers.current.delete(e.pointerId);
        pinch.current = null;
      }}
      onWheel={(e) => set({ zoom: now.current.zoom * (e.deltaY < 0 ? 1.08 : 0.92) })}
      onKeyDown={(e) => {
        const { x, y, zoom } = now.current;
        const change = { ArrowLeft: { x: x - 0.04 }, ArrowRight: { x: x + 0.04 }, ArrowUp: { y: y - 0.04 }, ArrowDown: { y: y + 0.04 }, '+': { zoom: zoom * 1.1 }, '=': { zoom: zoom * 1.1 }, '-': { zoom: zoom / 1.1 } }[e.key];
        if (!change) return;
        e.preventDefault();
        set(change);
      }}
    />
  );
}
