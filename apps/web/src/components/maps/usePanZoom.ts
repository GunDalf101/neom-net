import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";

export interface MapView {
  /** Zoom factor, 1 = the whole map fits. */
  s: number;
  /** Offset of the map's top-left corner inside the viewport, in pixels. */
  x: number;
  y: number;
}
const MAX_ZOOM = 6;
const FIT: MapView = { s: 1, x: 0, y: 0 };

/**
 * Drag to pan, wheel or pinch to zoom, for a stage that fills its viewport at zoom 1. The stage is never dragged
 * off the viewport. `moved()` tells a click handler that the pointer just panned, so the click is not a pick.
 * `mounted` changes when the viewport element appears (it is not there while the maps load), so the wheel
 * listener is attached to the real element.
 */
export function usePanZoom(viewport: RefObject<HTMLDivElement | null>, mounted: unknown) {
  const [view, setView] = useState<MapView>(FIT);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const dragged = useRef(false);
  const pinch = useRef(0);

  const clamp = useCallback(
    (v: MapView): MapView => {
      const el = viewport.current;
      const s = Math.min(MAX_ZOOM, Math.max(1, v.s));
      if (!el) return { ...v, s };
      const w = el.clientWidth;
      const h = el.clientHeight;
      return { s, x: Math.min(0, Math.max(w - w * s, v.x)), y: Math.min(0, Math.max(h - h * s, v.y)) };
    },
    [viewport],
  );
  /** Zoom by `factor` keeping the viewport point (cx, cy) under the cursor. */
  const zoomAt = useCallback((cx: number, cy: number, factor: number) => setView((v) => {
    const s = Math.min(MAX_ZOOM, Math.max(1, v.s * factor));
    return clamp({ s, x: cx - ((cx - v.x) * s) / v.s, y: cy - ((cy - v.y) * s) / v.s });
  }), [clamp]);
  const zoomBy = useCallback((factor: number) => {
    const el = viewport.current;
    if (el) zoomAt(el.clientWidth / 2, el.clientHeight / 2, factor);
  }, [viewport, zoomAt]);
  const reset = useCallback(() => setView(FIT), []);
  /** Bring a point of the map (in percent) to the middle, zooming in to at least `minZoom`. */
  const centerOn = useCallback((px: number, py: number, minZoom = 1) => setView((v) => {
    const el = viewport.current;
    if (!el) return v;
    const s = Math.max(v.s, minZoom);
    return clamp({ s, x: el.clientWidth / 2 - (px / 100) * el.clientWidth * s, y: el.clientHeight / 2 - (py / 100) * el.clientHeight * s });
  }), [viewport, clamp]);

  // React's onWheel is passive: zooming must stop the page from scrolling, so the listener is attached by hand.
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? 1.2 : 1 / 1.2);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [viewport, zoomAt, mounted]);

  const onPointerDown = (e: ReactPointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) dragged.current = false;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = Math.hypot(a!.x - b!.x, a!.y - b!.y);
    }
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const r = viewport.current!.getBoundingClientRect();
      if (pinch.current > 0) zoomAt((a!.x + b!.x) / 2 - r.left, (a!.y + b!.y) / 2 - r.top, dist / pinch.current);
      pinch.current = dist;
      dragged.current = true;
      return;
    }
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    if (!dragged.current && Math.hypot(dx, dy) < 4) {
      // Not a drag yet: keep the anchor so a slow start still pans.
      pointers.current.set(e.pointerId, prev);
      return;
    }
    dragged.current = true;
    setView((v) => clamp({ ...v, x: v.x + dx, y: v.y + dy }));
  };
  const onPointerEnd = (e: ReactPointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = 0;
    // The click that follows this pointerup must still see the drag.
    if (pointers.current.size === 0 && dragged.current) setTimeout(() => (dragged.current = false), 0);
  };

  return { view, zoomBy, reset, centerOn, moved: () => dragged.current, handlers: { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd, onPointerLeave: onPointerEnd } };
}
