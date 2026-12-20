import { MAP_LOCATION_KINDS, MAP_LOCATION_KIND_META, type MapLocationDto, type MapLocationKind, type MapTerritoryDto } from "@neom/shared";
import clsx from "clsx";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { useDeleteMapLocation, useDeleteMapTerritory, useEncyclopedia, useMaps, useMissions, usePingMap, useSaveMapLocation, useSaveMapTerritory, useSetMapParty } from "@/api/hooks";
import { Chips, matches } from "@/components/dm/Filters";
import { Badge, Button, Empty, Icon, Input, Spinner, Toggle } from "@/components/ui";
import { getSocket } from "@/realtime/socket";
import { toast } from "@/store/ui";
import { GangControl, LocationCard, LocationForm, MapForm, TerritoryCard, TerritoryForm, toLocationDraft, toTerritoryDraft, type LocationDraft, type MapLinks, type TerritoryDraft } from "./MapPanels";
import { CITY_MODELS, City3D, canRender3D, type City3DHandle, type CityBeam, type CityZone, type Projector } from "./City3D";
import { usePanZoom } from "./usePanZoom";

/** What a click on the map does. "select" picks pins and zones; the others consume the next click(s). */
type Tool = "select" | "ping" | "add" | "crew" | "draw";
type Selection = { type: "location" | "territory"; id: string } | null;
type Point = { x: number; y: number };
interface Ping extends Point {
  key: number;
  name: string;
}
/** How far above the ground a pin floats over the 3D city. */
const PIN_LIFT = 9;
const cssCache = new Map<string, string>();
/** A theme colour as a value three.js understands. */
const themeColor = (name: string) => {
  if (!cssCache.has(name)) cssCache.set(name, getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim() || "#19e3ff");
  return cssCache.get(name)!;
};
const within = (poly: [number, number][], p: Point) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const TOOL_HINT: Record<Exclude<Tool, "select">, string> = {
  ping: "Click the map to flash that spot for everyone at the table.",
  add: "Click the map where the new location goes.",
  crew: "Click the map where the crew is.",
  draw: "Click the corners of the zone one after the other, then press Finish.",
};

/**
 * The city maps: a 3D city (or its artwork, where there is no model or no GPU) with clickable locations and gang zones, a crew marker, travel between maps, pings and
 * private notes. Players read; the DM switches "Edit" on to add, move, rewrite, link and hide things.
 */
export function CityMaps({ campaignId, isDm, links }: { campaignId: string; isDm: boolean; links?: MapLinks }) {
  const maps = useMaps(campaignId);
  const entries = useEncyclopedia(campaignId);
  const missions = useMissions(campaignId);
  const [params, setParams] = useSearchParams();
  const [mapId, setMapId] = useState<string | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [editing, setEditing] = useState(false);
  const [tool, setTool] = useState<Tool>("select");
  const [draft, setDraft] = useState<LocationDraft | null>(null);
  const [zoneDraft, setZoneDraft] = useState<TerritoryDraft | null>(null);
  const [drawing, setDrawing] = useState<[number, number][]>([]);
  const [editMap, setEditMap] = useState(false);
  const [showZones, setShowZones] = useState(true);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<MapLocationKind | "">("");
  const [drag, setDrag] = useState<({ id: string; moved: boolean } & Point) | null>(null);
  const [pings, setPings] = useState<Ping[]>([]);
  const viewport = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const city = useRef<City3DHandle>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const press = useRef<Point | null>(null);
  const [flat, setFlat] = useState(() => !canRender3D());
  const [broken, setBroken] = useState<string[]>([]);
  const [names, setNames] = useState(false);
  const [life, setLife] = useState(true);
  const saveLocation = useSaveMapLocation(campaignId);
  const deleteLocation = useDeleteMapLocation(campaignId);
  const saveTerritory = useSaveMapTerritory(campaignId);
  const deleteTerritory = useDeleteMapTerritory(campaignId);
  const setParty = useSetMapParty(campaignId);
  const ping = usePingMap(campaignId);

  const all = maps.data ?? [];
  // Open on the map the crew is on, unless one was picked.
  const map = all.find((m) => m.id === mapId) ?? all.find((m) => m.party) ?? all[0] ?? null;
  const currentId = map?.id;
  const model = map ? CITY_MODELS[map.slug] : undefined;
  const has3d = Boolean(model) && !broken.includes(model ?? "");
  const is3d = has3d && !flat;
  const pz = usePanZoom(viewport, is3d ? null : currentId);
  const canEdit = isDm && editing;
  const selectedLocation = selection?.type === "location" ? (map?.locations.find((l) => l.id === selection.id) ?? null) : null;
  const selectedZone = selection?.type === "territory" ? (map?.territories.find((t) => t.id === selection.id) ?? null) : null;

  // Leaving edit mode, or switching map, drops whatever was being edited and resets the view.
  useEffect(() => {
    setDraft(null);
    setZoneDraft(null);
    setDrawing([]);
    setEditMap(false);
    setTool("select");
  }, [editing, currentId]);
  useEffect(() => pz.reset(), [currentId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Deep link from an encyclopedia entry or a mission: ?loc=<location id> opens its map and centres on it.
  const wanted = params.get("loc");
  useEffect(() => {
    if (!wanted || all.length === 0) return;
    const target = all.find((m) => m.locations.some((l) => l.id === wanted));
    const location = target?.locations.find((l) => l.id === wanted);
    if (target && location) {
      setMapId(target.id);
      setSelection({ type: "location", id: location.id });
      // After the map switch has reset the view.
      setTimeout(() => {
        pz.centerOn(location.x, location.y, 2);
        city.current?.flyTo(location.x, location.y);
      }, 60);
    }
    params.delete("loc");
    setParams(params, { replace: true });
  }, [wanted, all.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pings are live only: a ring on this map, a toast when it is on another one.
  useEffect(() => {
    const s = getSocket();
    const onPing = (p: { campaignId: string; mapId: string; x: number; y: number; name: string }) => {
      if (p.campaignId !== campaignId) return;
      if (p.mapId !== currentId) {
        const other = all.find((m) => m.id === p.mapId);
        if (other) toast("info", `${p.name} pinged ${other.name}`);
        return;
      }
      const key = Date.now() + Math.random();
      setPings((list) => [...list, { key, x: p.x, y: p.y, name: p.name }]);
      setTimeout(() => setPings((list) => list.filter((x) => x.key !== key)), 4000);
    };
    s.on("map.ping", onPing);
    return () => {
      s.off("map.ping", onPing);
    };
  }, [campaignId, currentId, all]);

  if (maps.isLoading) return <Spinner />;
  if (!map) return <Empty icon="map">{isDm ? "No maps yet." : "The DM has not published a map yet."}</Empty>;

  const list = map.locations.filter((l) => matches(search, l.name, l.summary, l.controlledBy, l.description, l.myNote)).filter((l) => !kind || l.kind === kind);
  const kinds = MAP_LOCATION_KINDS.filter((k) => map.locations.some((l) => l.kind === k));
  const zonesOn = showZones && map.territories.length > 0;
  /** Map position under a pointer. Over the 3D city it is where the pointer meets the plane `lift` above the ground. */
  const percent = (e: { clientX: number; clientY: number }, lift = 0): Point | null => {
    if (is3d) return city.current?.pick(e.clientX, e.clientY, lift) ?? null;
    const r = stage.current!.getBoundingClientRect();
    return { x: Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)), y: Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100)) };
  };
  const clearPanel = () => {
    setDraft(null);
    setZoneDraft(null);
    setEditMap(false);
  };
  const pickLocation = (l: MapLocationDto, center = false) => {
    setSelection({ type: "location", id: l.id });
    clearPanel();
    if (canEdit) setDraft(toLocationDraft(l));
    if (center && pz.view.s > 1) pz.centerOn(l.x, l.y);
    if (center) city.current?.flyTo(l.x, l.y);
    // One column (phone): the list sits under the map, so bring the card that just opened into view.
    if (center && window.innerWidth < 1024) requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };
  const pickZone = (t: MapTerritoryDto) => {
    setSelection({ type: "territory", id: t.id });
    clearPanel();
    if (canEdit) setZoneDraft(toTerritoryDraft(t));
  };
  const goToMap = (id: string) => {
    setMapId(id);
    setSelection(null);
  };

  const onStageClick = (e: ReactMouseEvent) => {
    if (pz.moved() || drag) return;
    const p = percent(e);
    if (p) act(p);
  };
  /** What a click on the ground at `p` does with the current tool. */
  const act = (p: Point) => {
    if (tool === "ping") {
      ping.mutate({ mapId: map.id, ...p });
      setTool("select");
    } else if (tool === "crew" && canEdit) {
      setParty.mutate({ mapId: map.id, position: p });
      setTool("select");
    } else if (tool === "add" && canEdit) {
      setSelection(null);
      clearPanel();
      setDraft({ name: "", kind: "landmark", ...p, summary: "", controlledBy: "", description: "", visibleToPlayers: true, linkMapId: null, entryIds: [], missionIds: [] });
      setTool("select");
    } else if (tool === "draw" && canEdit) {
      setDrawing((pts) => [...pts, [p.x, p.y]]);
    } else if (is3d && zonesOn && !draft && !zoneDraft && map.territories.some((t) => within(t.points, p))) {
      // The 3D zones are curtains of light, not shapes to click: standing inside one picks it.
      pickZone(map.territories.find((t) => within(t.points, p))!);
    } else if (selection && !draft && !zoneDraft) {
      setSelection(null);
    }
  };
  const finishDrawing = () => {
    if (drawing.length < 3) return;
    if (zoneDraft) setZoneDraft({ ...zoneDraft, points: drawing });
    else {
      setSelection(null);
      clearPanel();
      setZoneDraft({ name: "", color: "crimson", points: drawing, controlPercent: null, summary: "", description: "", visibleToPlayers: true });
    }
    setDrawing([]);
    setTool("select");
  };

  // Dragging: pins, the crew marker and zone corners all move the same way. `id` says which.
  const startDrag = (e: ReactPointerEvent, id: string, at: Point) => {
    if (!canEdit || tool !== "select") return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ id, ...at, moved: false });
  };
  const moveDrag = (e: ReactPointerEvent) => {
    if (!drag) return;
    const p = percent(e, drag.id.startsWith("corner:") ? 0.4 : PIN_LIFT);
    if (!p) return;
    if (drag.moved || Math.abs(p.x - drag.x) > 0.3 || Math.abs(p.y - drag.y) > 0.3) setDrag({ ...drag, ...p, moved: true });
  };
  const endDrag = (commit: (p: Point) => void) => {
    if (!drag) return;
    if (drag.moved) commit({ x: drag.x, y: drag.y });
    // The click that follows a drag must not pick or add anything.
    setTimeout(() => setDrag(null), 0);
  };
  const at = (id: string, fallback: Point): Point => (drag?.id === id ? drag : fallback);
  const pinScale = { scale: String(1 / pz.view.s) };
  /** Where a marker sits: a percentage of the artwork, or (3D) wherever the camera puts that point this frame. */
  const anchor = (x: number, y: number, lift = PIN_LIFT, extra: CSSProperties = {}) => (is3d ? { style: { left: -9999, top: 0, ...extra }, "data-ax": x, "data-ay": y, "data-al": lift } : { style: { left: `${x}%`, top: `${y}%`, ...extra, ...pinScale } });
  const onFrame = (project: Projector) => {
    for (const el of overlay.current?.querySelectorAll<HTMLElement>("[data-ax]") ?? []) {
      const at3 = project(Number(el.dataset.ax), Number(el.dataset.ay), Number(el.dataset.al));
      const left = at3.ok ? `${at3.x.toFixed(1)}px` : "-9999px";
      const top = `${at3.y.toFixed(1)}px`;
      if (el.style.left !== left) el.style.left = left;
      if (el.style.top !== top) el.style.top = top;
    }
  };
  const zonePoints = (t: MapTerritoryDto): [number, number][] => (zoneDraft?.id === t.id ? zoneDraft.points : t.points).map((p, i) => (drag?.id === `corner:${t.id}:${i}` ? [drag.x, drag.y] : p));
  const cityZones: CityZone[] = !is3d
    ? []
    : [
        ...(zonesOn ? map.territories.map((t) => ({ id: t.id, color: themeColor(zoneDraft?.id === t.id ? zoneDraft.color : t.color), points: zonePoints(t), selected: selection?.type === "territory" && selection.id === t.id, faint: !t.visibleToPlayers })) : []),
        ...(zoneDraft && !zoneDraft.id ? [{ id: "new", color: themeColor(zoneDraft.color), points: zoneDraft.points, selected: true }] : []),
        ...(drawing.length > 1 ? [{ id: "drawing", color: themeColor("crimson"), points: drawing, open: true, selected: true }] : []),
      ];
  const cityBeams: CityBeam[] = !is3d
    ? []
    : [
        ...map.locations.map((l) => ({ ...at(l.id, draft?.id === l.id ? { x: draft.x, y: draft.y } : { x: l.x, y: l.y }), color: themeColor(MAP_LOCATION_KIND_META[l.kind].color), height: PIN_LIFT, dim: Boolean((search || kind) && !list.includes(l)) })),
        ...(map.party ? [{ ...at("crew", map.party), color: themeColor("ok"), height: PIN_LIFT }] : []),
      ];
  const zoom = (factor: number) => (is3d ? city.current?.zoomBy(factor) : pz.zoomBy(factor));

  const markers = (
    <>
              {drawing.map((p, i) => (
                <span key={i} className="pointer-events-none absolute z-30 h-2 w-2 -translate-x-1/2 -translate-y-1/2 bg-crimson" {...anchor(p[0], p[1], 0.4)} />
              ))}
              {/* Corners of the zone being edited: drag to reshape. */}
              {canEdit &&
                zoneDraft?.id &&
                tool === "select" &&
                zoneDraft.points.map((p, i) => {
                  const id = `corner:${zoneDraft.id}:${i}`;
                  const pos = at(id, { x: p[0], y: p[1] });
                  return (
                    <button
                      key={i}
                      type="button"
                      className="pointer-events-auto absolute z-30 h-3 w-3 -translate-x-1/2 -translate-y-1/2 cursor-grab border border-bg-0 bg-text"
                      {...anchor(pos.x, pos.y, 0.4, { touchAction: "none" })}
                      onClick={(e) => e.stopPropagation()}
                      onPointerDown={(e) => startDrag(e, id, { x: p[0], y: p[1] })}
                      onPointerMove={moveDrag}
                      onPointerUp={() => endDrag((np) => setZoneDraft({ ...zoneDraft, points: zoneDraft.points.map((q, j) => (j === i ? [np.x, np.y] : q)) }))}
                      aria-label={`Corner ${i + 1}`}
                      data-testid="map-zone-corner"
                    />
                  );
                })}

              {map.locations.map((l) => {
                const m = MAP_LOCATION_KIND_META[l.kind];
                const pos = at(l.id, draft?.id === l.id ? draft : l);
                const on = selection?.type === "location" && selection.id === l.id;
                const dim = (search || kind) && !list.includes(l);
                return (
                  <button
                    key={l.id}
                    type="button"
                    className={clsx("map-pin group absolute z-10 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center", on && "z-20", canEdit && tool === "select" && "cursor-grab", tool !== "select" ? "pointer-events-none" : "pointer-events-auto", dim && "opacity-25")}
                    {...anchor(pos.x, pos.y, PIN_LIFT, { touchAction: canEdit ? "none" : undefined })}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!drag?.moved && !pz.moved()) pickLocation(l);
                    }}
                    onPointerDown={(e) => startDrag(e, l.id, l)}
                    onPointerMove={moveDrag}
                    onPointerUp={() =>
                      endDrag((p) => {
                        saveLocation.mutate({ mapId: map.id, id: l.id, body: { ...toLocationDraft(l), ...p } });
                        if (draft?.id === l.id) setDraft({ ...draft, ...p });
                      })
                    }
                    aria-label={l.name}
                    aria-pressed={on}
                    data-testid="map-pin"
                    data-hidden={!l.visibleToPlayers}
                  >
                    <span
                      className={clsx("flex items-center justify-center rounded-full border-2 transition-all", on ? "h-4 w-4" : "h-2.5 w-2.5 group-hover:h-3.5 group-hover:w-3.5", !l.visibleToPlayers && "border-dashed")}
                      style={{ borderColor: `var(--color-${m.color})`, background: on ? `var(--color-${m.color})` : "rgba(4,6,10,0.75)", boxShadow: `0 0 ${on ? 14 : 6}px var(--color-${m.color})` }}
                    />
                    {l.myNote && <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-text" title="You have a note here" />}
                    <span className={clsx("pointer-events-none absolute bottom-full left-1/2 mb-0.5 -translate-x-1/2 whitespace-nowrap border bg-bg-0/95 px-1.5 py-0.5 text-[0.62rem] text-text", on || (names && is3d) ? "block" : "hidden group-hover:block group-focus-visible:block")} style={{ borderColor: `var(--color-${m.color})` }}>
                      {l.name}
                      {l.linkMapId && " →"}
                    </span>
                  </button>
                );
              })}

              {map.party && (
                <button
                  type="button"
                  className={clsx("absolute z-20 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center", canEdit && tool === "select" ? "pointer-events-auto cursor-grab" : "pointer-events-none")}
                  {...anchor(at("crew", map.party).x, at("crew", map.party).y, PIN_LIFT, { touchAction: "none" })}
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => startDrag(e, "crew", map.party!)}
                  onPointerMove={moveDrag}
                  onPointerUp={() => endDrag((p) => setParty.mutate({ mapId: map.id, position: p }))}
                  aria-label="The crew"
                  data-testid="map-crew"
                >
                  <span className="absolute inset-0 animate-ping rounded-full border-2 border-ok opacity-60" />
                  <span className="relative flex h-6 w-6 items-center justify-center rounded-full border-2 border-ok bg-bg-0 text-ok shadow-[0_0_12px_var(--color-ok)]">
                    <Icon name="users-round" size={12} />
                  </span>
                  <span className="pointer-events-none absolute top-full left-1/2 mt-0.5 -translate-x-1/2 whitespace-nowrap border border-ok bg-bg-0/95 px-1.5 py-0.5 text-[0.6rem] font-semibold text-ok">The crew</span>
                </button>
              )}
              {draft && !draft.id && <span className="pointer-events-none absolute z-30 h-4 w-4 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full border-2 border-crimson bg-crimson/40" {...anchor(draft.x, draft.y)} data-testid="map-draft-pin" />}
              {pings.map((p) => (
                <span key={p.key} className="pointer-events-none absolute z-40 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center" {...anchor(p.x, p.y)} data-testid="map-ping">
                  <span className="absolute inset-0 animate-ping rounded-full border-2 border-amber" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber shadow-[0_0_14px_var(--color-amber)]" />
                  <span className="absolute top-full left-1/2 -translate-x-1/2 whitespace-nowrap bg-bg-0/90 px-1 text-[0.6rem] text-amber">{p.name}</span>
                </span>
              ))}
    </>
  );

  return (
    <div className="mx-auto max-w-[1700px]" data-testid="city-maps">
      <div className={clsx("map-shell", is3d ? "map-shell-3d" : "map-shell-flat")}>
        <div className="map-main">
          <nav className="map-switch" aria-label="City maps">
            {all.map((m) => (
              <button
                key={m.id}
                type="button"
                className={clsx("map-card", m.id === map.id && "active")}
                style={{ backgroundImage: `linear-gradient(90deg, rgba(4,6,10,0.94) 0%, rgba(4,6,10,0.6) 55%, rgba(4,6,10,0.2) 100%), url(${CITY_MODELS[m.slug] ? `/maps/3d/${CITY_MODELS[m.slug]}/card.jpg` : m.imageUrl})` }}
                onClick={() => goToMap(m.id)}
                aria-pressed={m.id === map.id}
                data-testid="map-card"
              >
                <span className="map-card-name">{m.name}</span>
                {m.subtitle && <span className="map-card-sub">{m.subtitle}</span>}
                <span className="map-card-meta num">
                  {m.locations.length} locations{m.party ? " · crew here" : ""}
                </span>
              </button>
            ))}
          </nav>

          <div className="hud-panel map-frame">
            {is3d ? (
              <div
                className={clsx("map-view3d relative w-full overflow-hidden select-none", tool === "select" ? "cursor-grab active:cursor-grabbing" : "cursor-crosshair")}
                onPointerDown={(e) => (press.current = { x: e.clientX, y: e.clientY })}
                onClick={(e) => {
                  // A drag turns the camera; only a click that stayed in place acts on the map.
                  const from = press.current;
                  if (drag || (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 6)) return;
                  const p = percent(e);
                  if (p) act(p);
                }}
                data-testid="map-viewport"
                data-mode="3d"
              >
                <City3D key={model} ref={city} model={model!} zones={cityZones} beams={cityBeams} traffic={life} smoke={life} onFrame={onFrame} onUnavailable={() => setBroken((list) => [...list, model!])} label={`${map.name}: 3D city map`} />
                <div ref={overlay} className="pointer-events-none absolute inset-0 isolate z-0 overflow-hidden" data-testid="map-stage">
                  {markers}
                </div>
              </div>
            ) : (
              <div ref={viewport} className={clsx("relative w-full overflow-hidden select-none", tool === "select" ? "cursor-grab active:cursor-grabbing" : "cursor-crosshair")} style={{ aspectRatio: `${map.width} / ${map.height}`, touchAction: "none" }} {...pz.handlers} data-testid="map-viewport" data-mode="flat" data-zoom={pz.view.s.toFixed(2)}>
                <div ref={stage} className="absolute inset-0 origin-top-left" style={{ transform: `translate(${pz.view.x}px, ${pz.view.y}px) scale(${pz.view.s})` }} onClick={onStageClick} data-testid="map-stage">
                  <img src={map.imageUrl} alt={`${map.name} map`} className="pointer-events-none absolute inset-0 h-full w-full" draggable={false} />

              {(zonesOn || drawing.length > 0) && (
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" data-testid="map-zones">
                  {zonesOn &&
                    map.territories.map((t) => {
                      const on = selection?.type === "territory" && selection.id === t.id;
                      return (
                        <polygon
                          key={t.id}
                          points={zonePoints(t).map((p) => p.join(",")).join(" ")}
                          className={clsx("map-zone transition-[fill-opacity]", tool === "select" && "pointer-events-auto cursor-pointer")}
                          style={{ fill: `var(--color-${zoneDraft?.id === t.id ? zoneDraft.color : t.color})`, stroke: `var(--color-${zoneDraft?.id === t.id ? zoneDraft.color : t.color})` }}
                          fillOpacity={on ? 0.32 : 0.1}
                          strokeOpacity={on ? 1 : 0.55}
                          strokeWidth={on ? 2.5 : 1.5}
                          strokeDasharray={t.visibleToPlayers ? undefined : "6 4"}
                          vectorEffect="non-scaling-stroke"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!pz.moved() && !drag) pickZone(t);
                          }}
                          data-testid="map-zone"
                          data-name={t.name}
                        >
                          <title>{t.name}</title>
                        </polygon>
                      );
                    })}
                  {zoneDraft && !zoneDraft.id && <polygon points={zoneDraft.points.map((p) => p.join(",")).join(" ")} style={{ fill: `var(--color-${zoneDraft.color})`, stroke: `var(--color-${zoneDraft.color})` }} fillOpacity={0.3} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />}
                  {drawing.length > 0 && <polyline points={drawing.map((p) => p.join(",")).join(" ")} fill="none" stroke="var(--color-crimson)" strokeWidth={2} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />}
                </svg>
              )}
                  {markers}
                </div>
              </div>
            )}
          </div>

          <div className="map-chrome">
            <section className="hud-panel map-dock flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2" style={{ ["--panel-accent" as string]: "var(--color-cyan)" }}>
              {has3d && (
                <span className="seg cyan map-mode" role="group" aria-label="Map view">
                  <button type="button" className={clsx(!flat && "active")} onClick={() => setFlat(false)} aria-pressed={!flat} data-testid="map-mode-3d">
                    3D
                  </button>
                  <button type="button" className={clsx(flat && "active")} onClick={() => setFlat(true)} aria-pressed={flat} data-testid="map-mode-flat">
                    Art
                  </button>
                </span>
              )}
              {!map.visibleToPlayers && <Badge color="crimson">hidden from players</Badge>}
              {map.territories.length > 0 && <Toggle on={showZones} onChange={setShowZones} color="amber" label="Zones" />}
              {is3d && <Toggle on={names} onChange={setNames} color="cyan" label="Names" />}
              {is3d && <Toggle on={life} onChange={setLife} color="lime" label="Traffic" />}
              <span className="ml-auto flex flex-wrap items-center gap-2">
                <Button size="xs" variant={tool === "ping" ? "solid" : "outline"} color="amber" icon="radio" onClick={() => setTool(tool === "ping" ? "select" : "ping")} aria-pressed={tool === "ping"} data-testid="map-tool-ping">
                  Ping
                </Button>
                <span className="flex items-center gap-0.5" role="group" aria-label="Zoom">
                  <Button size="xs" variant="ghost" icon="minus" onClick={() => zoom(1 / 1.5)} disabled={!is3d && pz.view.s <= 1} aria-label="Zoom out" data-testid="map-zoom-out" />
                  <button type="button" className="num w-10 text-center text-[0.62rem] text-muted hover:text-cyan" onClick={() => (is3d ? city.current?.home() : pz.reset())} title="Fit the whole map" data-testid="map-zoom-reset">
                    {is3d ? "FIT" : `${Math.round(pz.view.s * 100)}%`}
                  </button>
                  <Button size="xs" variant="ghost" icon="plus" onClick={() => zoom(1.5)} disabled={!is3d && pz.view.s >= 6} aria-label="Zoom in" data-testid="map-zoom-in" />
                </span>
                {isDm && <Toggle on={editing} onChange={setEditing} color="crimson" label={editing ? "Editing" : "Edit"} />}
              </span>
            </section>
            {canEdit && (
              <div className="hud-panel flex flex-wrap items-center gap-2 px-3 py-1.5 text-xs" style={{ ["--panel-accent" as string]: "var(--color-crimson)" }} data-testid="map-edit-tools">
                <span className="font-display text-[0.5rem] tracking-[0.2em] text-crimson">DM</span>
                {(
                  [
                    ["add", "Add location", "map-pin-plus"],
                    ["draw", "Draw zone", "pentagon"],
                    ["crew", map.party ? "Move crew" : "Place crew", "users-round"],
                  ] as const
                ).map(([t, label, icon]) => (
                  <Button
                    key={t}
                    size="xs"
                    variant={tool === t ? "solid" : "outline"}
                    color="crimson"
                    icon={icon}
                    onClick={() => {
                      setDrawing([]);
                      setTool(tool === t ? "select" : t);
                    }}
                    aria-pressed={tool === t}
                    data-testid={`map-tool-${t}`}
                  >
                    {label}
                  </Button>
                ))}
                {map.party && (
                  <Button size="xs" variant="ghost" icon="user-round-x" disabled={setParty.isPending} onClick={() => setParty.mutate({ mapId: map.id, position: null })} data-testid="map-crew-remove">
                    Remove crew marker
                  </Button>
                )}
                {tool === "draw" && (
                  <span className="flex items-center gap-1.5" data-testid="map-draw-bar">
                    <span className="num text-muted">{drawing.length} corners</span>
                    <Button size="xs" variant="ghost" icon="undo-2" disabled={drawing.length === 0} onClick={() => setDrawing(drawing.slice(0, -1))}>
                      Undo
                    </Button>
                    <Button size="xs" variant="solid" color="ok" icon="check" disabled={drawing.length < 3} onClick={finishDrawing} data-testid="map-draw-finish">
                      Finish
                    </Button>
                  </span>
                )}
                <span className="text-muted">{tool === "select" ? "Drag a pin, the crew marker or a zone corner to move it. Click a pin or a zone to rewrite it." : TOOL_HINT[tool]}</span>
              </div>
            )}
            {!canEdit && tool === "ping" && <div className="border border-amber/50 bg-amber/5 px-3 py-1.5 text-xs text-amber" data-testid="map-ping-hint">{TOOL_HINT.ping}</div>}
          </div>
        </div>

        <aside ref={panel} className="map-side scroll-mt-28 space-y-3" data-testid="map-panel">
          {draft && canEdit ? (
            <LocationForm
              draft={draft}
              setDraft={setDraft}
              busy={saveLocation.isPending}
              maps={all.filter((m) => m.id !== map.id)}
              entries={entries.data ?? []}
              missions={missions.data ?? []}
              onCancel={() => setDraft(null)}
              onSave={async () => {
                const { id, ...body } = draft;
                const saved = await saveLocation.mutateAsync({ mapId: map.id, id, body });
                setSelection({ type: "location", id: saved.id });
                setDraft(null);
              }}
              onDelete={
                draft.id
                  ? () => {
                      deleteLocation.mutate({ mapId: map.id, id: draft.id! });
                      setDraft(null);
                      setSelection(null);
                    }
                  : undefined
              }
            />
          ) : zoneDraft && canEdit ? (
            <TerritoryForm
              draft={zoneDraft}
              setDraft={setZoneDraft}
              busy={saveTerritory.isPending}
              redrawing={tool === "draw"}
              onRedraw={() => {
                setDrawing([]);
                setTool(tool === "draw" ? "select" : "draw");
              }}
              onCancel={() => {
                setZoneDraft(null);
                setDrawing([]);
                setTool("select");
              }}
              onSave={async () => {
                const { id, ...body } = zoneDraft;
                const saved = await saveTerritory.mutateAsync({ mapId: map.id, id, body });
                setSelection({ type: "territory", id: saved.id });
                setZoneDraft(null);
              }}
              onDelete={
                zoneDraft.id
                  ? () => {
                      deleteTerritory.mutate({ mapId: map.id, id: zoneDraft.id! });
                      setZoneDraft(null);
                      setSelection(null);
                    }
                  : undefined
              }
            />
          ) : editMap && canEdit ? (
            <MapForm campaignId={campaignId} map={map} onClose={() => setEditMap(false)} />
          ) : selectedLocation ? (
            <LocationCard
              campaignId={campaignId}
              location={selectedLocation}
              isDm={isDm}
              leadsTo={all.find((m) => m.id === selectedLocation.linkMapId) ?? null}
              entries={(entries.data ?? []).filter((e) => selectedLocation.entryIds.includes(e.id))}
              missions={(missions.data ?? []).filter((m) => selectedLocation.missionIds.includes(m.id))}
              links={links}
              onTravel={goToMap}
              onPing={() => ping.mutate({ mapId: map.id, x: selectedLocation.x, y: selectedLocation.y })}
              onClose={() => setSelection(null)}
              onEdit={canEdit ? () => setDraft(toLocationDraft(selectedLocation)) : undefined}
            />
          ) : selectedZone ? (
            <TerritoryCard territory={selectedZone} isDm={isDm} onClose={() => setSelection(null)} onEdit={canEdit ? () => setZoneDraft(toTerritoryDraft(selectedZone)) : undefined} />
          ) : (
            <section className="hud-panel space-y-1.5 p-3 text-xs" style={{ ["--panel-accent" as string]: "var(--color-cyan)" }} data-testid="map-about">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-[0.95rem] font-black uppercase tracking-[0.08em] text-cyan">{map.name}</h2>
                  {map.subtitle && <p className="text-muted">{map.subtitle}</p>}
                </div>
                {canEdit && (
                  <Button size="xs" variant="ghost" icon="pencil" onClick={() => setEditMap(true)} data-testid="map-edit-details">
                    Edit
                  </Button>
                )}
              </div>
              {map.description && <p className="whitespace-pre-wrap text-muted">{map.description}</p>}
              {map.party && <p className="text-ok">◉ The crew is on this map.</p>}
              <p className="text-dim">{is3d ? "Drag to orbit, right-drag or two fingers to move, scroll or pinch to zoom. Pick a location or a zone." : "Drag to move around, scroll or pinch to zoom. Pick a location or a zone."}</p>
            </section>
          )}

          <GangControl territories={map.territories} selectedId={selection?.type === "territory" ? selection.id : null} onPick={pickZone} />

          <section className="hud-panel p-2" style={{ ["--panel-accent" as string]: "var(--color-line-2)" }}>
            <div className="mb-1.5 flex items-center gap-2">
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search locations…" className="!py-1 text-xs" aria-label="Search locations" />
              <span className="num shrink-0 text-[0.62rem] text-muted">{list.length === map.locations.length ? list.length : `${list.length} / ${map.locations.length}`}</span>
            </div>
            <div className="mb-1.5">
              <Chips<MapLocationKind | ""> label="Kind" size="xs" value={kind} onChange={setKind} options={[{ value: "", label: "All" }, ...kinds.map((k) => ({ value: k, label: MAP_LOCATION_KIND_META[k].label, color: MAP_LOCATION_KIND_META[k].color }))]} />
            </div>
            {list.length === 0 && <Empty icon="map-pin">{map.locations.length === 0 ? "No locations yet." : "No location matches."}</Empty>}
            <ul className="max-h-[40vh] space-y-0.5 overflow-auto" data-testid="map-location-list">
              {list.map((l) => {
                const m = MAP_LOCATION_KIND_META[l.kind];
                const on = selection?.type === "location" && selection.id === l.id;
                return (
                  <li key={l.id}>
                    <button type="button" className={clsx("flex w-full min-w-0 items-center gap-2 border px-2 py-1 text-left text-xs", on ? "border-cyan/70 bg-cyan/10" : "border-transparent hover:border-line-2")} onClick={() => pickLocation(l, true)} data-testid="map-location-row">
                      <Icon name={m.icon} size={13} style={{ color: `var(--color-${m.color})` }} className="shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-text">{l.name}</span>
                        {(l.summary || l.controlledBy) && <span className="block truncate text-[0.65rem] text-dim">{[l.controlledBy, l.summary].filter(Boolean).join(" · ")}</span>}
                      </span>
                      {l.myNote && <Icon name="sticky-note" size={11} className="shrink-0 text-muted" />}
                      {!l.visibleToPlayers && <Badge color="crimson">hidden</Badge>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
