import { MAP_LOCATION_KINDS, MAP_LOCATION_KIND_META, type CampaignMapDto, type MapLocationDto, type MapLocationInput, type MapLocationKind } from "@neom/shared";
import clsx from "clsx";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useDeleteMapLocation, useMaps, useSaveMap, useSaveMapLocation } from "@/api/hooks";
import { Chips, matches } from "@/components/dm/Filters";
import { Badge, Button, ConfirmButton, Empty, Field, Icon, Input, Select, Spinner, Textarea, Toggle } from "@/components/ui";

type Draft = MapLocationInput & { id?: string };
const toDraft = (l: MapLocationDto): Draft => ({ id: l.id, name: l.name, kind: l.kind, x: l.x, y: l.y, summary: l.summary, controlledBy: l.controlledBy, description: l.description, visibleToPlayers: l.visibleToPlayers });
const ZOOMS = [1, 1.5, 2, 3];

/**
 * The city maps: an image with clickable locations. Players read; the DM switches "Edit" on to click a new pin
 * onto the map, drag pins around, rewrite a location or hide it until the crew finds it.
 */
export function CityMaps({ campaignId, isDm }: { campaignId: string; isDm: boolean }) {
  const maps = useMaps(campaignId);
  const [mapId, setMapId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editMap, setEditMap] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<MapLocationKind | "">("");
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; moved: boolean } | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const saveLocation = useSaveMapLocation(campaignId);
  const deleteLocation = useDeleteMapLocation(campaignId);

  const all = maps.data ?? [];
  const map = all.find((m) => m.id === mapId) ?? all[0] ?? null;
  const selected = map?.locations.find((l) => l.id === selectedId) ?? null;
  // Leaving edit mode, or switching map, drops whatever was being edited.
  useEffect(() => {
    setDraft(null);
    setEditMap(false);
  }, [editing, map?.id]);

  if (maps.isLoading) return <Spinner />;
  if (!map) return <Empty icon="map">{isDm ? "No maps yet." : "The DM has not published a map yet."}</Empty>;

  const canEdit = isDm && editing;
  const list = map.locations.filter((l) => matches(search, l.name, l.summary, l.controlledBy, l.description)).filter((l) => !kind || l.kind === kind);
  const kinds = MAP_LOCATION_KINDS.filter((k) => map.locations.some((l) => l.kind === k));
  const percent = (e: { clientX: number; clientY: number }) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)), y: Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100)) };
  };
  const pick = (l: MapLocationDto) => {
    setSelectedId(l.id);
    setEditMap(false);
    setDraft(canEdit ? toDraft(l) : null);
  };
  const addAt = (e: React.MouseEvent) => {
    if (!canEdit || drag) return;
    setSelectedId(null);
    setEditMap(false);
    setDraft({ name: "", kind: "landmark", ...percent(e), summary: "", controlledBy: "", description: "", visibleToPlayers: true });
  };
  const onPinDown = (e: ReactPointerEvent, l: MapLocationDto) => {
    if (!canEdit) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ id: l.id, x: l.x, y: l.y, moved: false });
  };
  const onPinMove = (e: ReactPointerEvent) => {
    if (!drag) return;
    const p = percent(e);
    if (drag.moved || Math.abs(p.x - drag.x) > 0.4 || Math.abs(p.y - drag.y) > 0.4) setDrag({ ...drag, ...p, moved: true });
  };
  const onPinUp = (l: MapLocationDto) => {
    if (!drag) return;
    if (drag.moved) {
      saveLocation.mutate({ mapId: map.id, id: l.id, body: { ...toDraft(l), x: drag.x, y: drag.y } });
      if (draft?.id === l.id) setDraft({ ...draft, x: drag.x, y: drag.y });
    }
    // The click that follows a drag must not re-open or add anything.
    setTimeout(() => setDrag(null), 0);
  };

  return (
    <div className="mx-auto max-w-[1500px] space-y-3" data-testid="city-maps">
      <section className="hud-panel flex flex-wrap items-center gap-2 px-3 py-2" style={{ ["--panel-accent" as string]: "var(--color-cyan)" }}>
        <Chips<string>
          label="Map"
          value={map.id}
          onChange={(id) => {
            setMapId(id);
            setSelectedId(null);
          }}
          options={all.map((m) => ({ value: m.id, label: m.name, count: m.locations.length }))}
        />
        {!map.visibleToPlayers && <Badge color="crimson">hidden from players</Badge>}
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-0.5" role="group" aria-label="Zoom">
            {ZOOMS.map((z) => (
              <button key={z} type="button" className={clsx("hud-tab !px-2 !py-1 !text-[0.55rem]", zoom === z && "active")} onClick={() => setZoom(z)} aria-pressed={zoom === z} data-testid={`map-zoom-${z}`}>
                {z}×
              </button>
            ))}
          </span>
          {isDm && <Toggle on={editing} onChange={setEditing} color="crimson" label={editing ? "Editing" : "Edit"} />}
        </span>
      </section>
      {canEdit && <div className="border border-crimson/50 bg-crimson/5 px-3 py-1.5 text-xs text-crimson" data-testid="map-edit-hint">Click the map to drop a new location. Drag a pin to move it. Click a pin to rewrite it.</div>}

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="hud-panel overflow-auto p-1" style={{ ["--panel-accent" as string]: "var(--color-line-2)", maxHeight: "82vh" }} data-testid="map-viewport">
          <div ref={stage} className={clsx("relative select-none", canEdit && "cursor-crosshair")} style={{ width: `${zoom * 100}%`, aspectRatio: `${map.width} / ${map.height}` }} onClick={addAt} data-testid="map-stage">
            <img src={map.imageUrl} alt={`${map.name} map`} className="pointer-events-none absolute inset-0 h-full w-full" draggable={false} />
            {map.locations.map((l) => {
              const m = MAP_LOCATION_KIND_META[l.kind];
              const pos = drag?.id === l.id ? drag : draft?.id === l.id ? draft : l;
              const on = selectedId === l.id;
              const dim = (search || kind) && !list.includes(l);
              return (
                <button
                  key={l.id}
                  type="button"
                  className={clsx("map-pin group absolute z-10 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center", on && "z-20", canEdit && "cursor-grab", dim && "opacity-25")}
                  style={{ left: `${pos.x}%`, top: `${pos.y}%`, touchAction: canEdit ? "none" : undefined }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!drag?.moved) pick(l);
                  }}
                  onPointerDown={(e) => onPinDown(e, l)}
                  onPointerMove={onPinMove}
                  onPointerUp={() => onPinUp(l)}
                  aria-label={l.name}
                  aria-pressed={on}
                  data-testid="map-pin"
                  data-hidden={!l.visibleToPlayers}
                >
                  <span
                    className={clsx("block rounded-full border-2 transition-all", on ? "h-4 w-4" : "h-2.5 w-2.5 group-hover:h-3.5 group-hover:w-3.5", !l.visibleToPlayers && "border-dashed")}
                    style={{ borderColor: `var(--color-${m.color})`, background: on ? `var(--color-${m.color})` : "rgba(4,6,10,0.75)", boxShadow: `0 0 ${on ? 14 : 6}px var(--color-${m.color})` }}
                  />
                  <span className={clsx("pointer-events-none absolute bottom-full left-1/2 mb-0.5 -translate-x-1/2 whitespace-nowrap border bg-bg-0/95 px-1.5 py-0.5 text-[0.62rem] text-text", on ? "block" : "hidden group-hover:block group-focus-visible:block")} style={{ borderColor: `var(--color-${m.color})` }}>
                    {l.name}
                  </span>
                </button>
              );
            })}
            {draft && !draft.id && (
              <span className="pointer-events-none absolute z-30 h-4 w-4 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full border-2 border-crimson bg-crimson/40" style={{ left: `${draft.x}%`, top: `${draft.y}%` }} data-testid="map-draft-pin" />
            )}
          </div>
        </div>

        <aside className="space-y-3" data-testid="map-panel">
          {draft && canEdit ? (
            <LocationForm
              draft={draft}
              setDraft={setDraft}
              busy={saveLocation.isPending}
              onCancel={() => setDraft(null)}
              onSave={async () => {
                const { id, ...body } = draft;
                const saved = await saveLocation.mutateAsync({ mapId: map.id, id, body });
                setSelectedId(saved.id);
                setDraft(null);
              }}
              onDelete={
                draft.id
                  ? () => {
                      deleteLocation.mutate({ mapId: map.id, id: draft.id! });
                      setDraft(null);
                      setSelectedId(null);
                    }
                  : undefined
              }
            />
          ) : editMap && canEdit ? (
            <MapForm campaignId={campaignId} map={map} onClose={() => setEditMap(false)} />
          ) : selected ? (
            <LocationCard location={selected} isDm={isDm} onClose={() => setSelectedId(null)} onEdit={canEdit ? () => setDraft(toDraft(selected)) : undefined} />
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
              <p className="text-dim">Pick a location on the map or in the list.</p>
            </section>
          )}

          <section className="hud-panel p-2" style={{ ["--panel-accent" as string]: "var(--color-line-2)" }}>
            <div className="mb-1.5 flex items-center gap-2">
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search locations…" className="!py-1 text-xs" aria-label="Search locations" />
              <span className="num shrink-0 text-[0.62rem] text-muted">{list.length === map.locations.length ? list.length : `${list.length} / ${map.locations.length}`}</span>
            </div>
            <div className="mb-1.5">
              <Chips<MapLocationKind | ""> label="Kind" size="xs" value={kind} onChange={setKind} options={[{ value: "", label: "All" }, ...kinds.map((k) => ({ value: k, label: MAP_LOCATION_KIND_META[k].label, color: MAP_LOCATION_KIND_META[k].color }))]} />
            </div>
            {list.length === 0 && <Empty icon="map-pin">{map.locations.length === 0 ? "No locations yet." : "No location matches."}</Empty>}
            <ul className="max-h-[46vh] space-y-0.5 overflow-auto" data-testid="map-location-list">
              {list.map((l) => {
                const m = MAP_LOCATION_KIND_META[l.kind];
                return (
                  <li key={l.id}>
                    <button type="button" className={clsx("flex w-full min-w-0 items-center gap-2 border px-2 py-1 text-left text-xs", selectedId === l.id ? "border-cyan/70 bg-cyan/10" : "border-transparent hover:border-line-2")} onClick={() => pick(l)} data-testid="map-location-row">
                      <Icon name={m.icon} size={13} style={{ color: `var(--color-${m.color})` }} className="shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-text">{l.name}</span>
                        {(l.summary || l.controlledBy) && <span className="block truncate text-[0.65rem] text-dim">{[l.controlledBy, l.summary].filter(Boolean).join(" · ")}</span>}
                      </span>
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

function LocationCard({ location: l, isDm, onClose, onEdit }: { location: MapLocationDto; isDm: boolean; onClose: () => void; onEdit?: () => void }) {
  const m = MAP_LOCATION_KIND_META[l.kind];
  return (
    <section className="hud-panel lit space-y-2 p-3 text-xs" style={{ ["--panel-accent" as string]: `var(--color-${m.color})` }} data-testid="map-location-card">
      <div className="flex items-start gap-2">
        <span className="tile shrink-0" style={{ ["--tile-color" as string]: `var(--color-${m.color})`, width: 34, height: 34 }}>
          <Icon name={m.icon} size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[0.95rem] font-semibold text-text">{l.name}</h2>
          <p className="text-muted">{m.label}</p>
        </div>
        {onEdit && <Button size="xs" variant="ghost" icon="pencil" onClick={onEdit} aria-label="Edit location" />}
        <Button size="xs" variant="ghost" icon="x" onClick={onClose} aria-label="Close" />
      </div>
      {isDm && !l.visibleToPlayers && <Badge color="crimson">hidden from players</Badge>}
      {l.summary && <p className="text-text">{l.summary}</p>}
      {l.controlledBy && (
        <p className="text-muted">
          Controlled by <span className="text-amber">{l.controlledBy}</span>
        </p>
      )}
      <p className="whitespace-pre-wrap text-muted">{l.description || "Nothing more is known about this place yet."}</p>
    </section>
  );
}

function LocationForm({ draft, setDraft, onSave, onCancel, onDelete, busy }: { draft: Draft; setDraft: (d: Draft) => void; onSave: () => void; onCancel: () => void; onDelete?: () => void; busy: boolean }) {
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft({ ...draft, [k]: v });
  return (
    <form
      className="hud-panel lit space-y-2.5 p-3"
      style={{ ["--panel-accent" as string]: "var(--color-crimson)" }}
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
      data-testid="map-location-form"
    >
      <div className="flex items-center gap-2">
        <span className="font-display text-[0.6rem] tracking-[0.2em] text-crimson">{draft.id ? "EDIT LOCATION" : "NEW LOCATION"}</span>
        {onDelete && <span className="ml-auto"><ConfirmButton size="xs" label="Delete" confirmLabel="Remove this pin?" onConfirm={onDelete} /></span>}
      </div>
      <Field label="Name">
        <Input value={draft.name} onChange={(e) => set("name", e.target.value)} required autoFocus />
      </Field>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Kind">
          <Select value={draft.kind} onChange={(e) => set("kind", e.target.value as MapLocationKind)}>
            {MAP_LOCATION_KINDS.map((k) => (
              <option key={k} value={k}>
                {MAP_LOCATION_KIND_META[k].label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Controlled by">
          <Input value={draft.controlledBy} onChange={(e) => set("controlledBy", e.target.value)} placeholder="Gang, corp…" />
        </Field>
      </div>
      <Field label="Short line">
        <Input value={draft.summary} onChange={(e) => set("summary", e.target.value)} placeholder="Underground fights · Betting" />
      </Field>
      <Field label="Description">
        <Textarea value={draft.description} onChange={(e) => set("description", e.target.value)} className="min-h-[110px]" placeholder="What the crew knows about this place…" />
      </Field>
      <Toggle on={draft.visibleToPlayers} onChange={(v) => set("visibleToPlayers", v)} color="cyan" label={draft.visibleToPlayers ? "Players see this location" : "Hidden: only you see it"} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="solid" color="crimson" icon="save" disabled={busy || !draft.name.trim()}>
          Save
        </Button>
      </div>
    </form>
  );
}

function MapForm({ campaignId, map, onClose }: { campaignId: string; map: CampaignMapDto; onClose: () => void }) {
  const save = useSaveMap(campaignId);
  const [form, setForm] = useState({ name: map.name, subtitle: map.subtitle, description: map.description, visibleToPlayers: map.visibleToPlayers });
  return (
    <form
      className="hud-panel lit space-y-2.5 p-3"
      style={{ ["--panel-accent" as string]: "var(--color-crimson)" }}
      onSubmit={async (e) => {
        e.preventDefault();
        await save.mutateAsync({ id: map.id, body: form });
        onClose();
      }}
      data-testid="map-form"
    >
      <span className="font-display text-[0.6rem] tracking-[0.2em] text-crimson">EDIT MAP</span>
      <Field label="Name">
        <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
      </Field>
      <Field label="Subtitle">
        <Input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} />
      </Field>
      <Field label="About">
        <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="min-h-[110px]" />
      </Field>
      <Toggle on={form.visibleToPlayers} onChange={(v) => setForm({ ...form, visibleToPlayers: v })} color="cyan" label={form.visibleToPlayers ? "Players see this map" : "Hidden: only you see this map"} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="solid" color="crimson" icon="save" disabled={save.isPending || !form.name.trim()}>
          Save
        </Button>
      </div>
    </form>
  );
}
