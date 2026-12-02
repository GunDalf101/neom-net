import {
  ENCYCLOPEDIA_KIND_META,
  MAP_LOCATION_KINDS,
  MAP_LOCATION_KIND_META,
  MAP_TERRITORY_COLORS,
  type CampaignMapDto,
  type EncyclopediaEntryDto,
  type MapLocationDto,
  type MapLocationInput,
  type MapLocationKind,
  type MapTerritoryColor,
  type MapTerritoryDto,
  type MapTerritoryInput,
  type MissionDto,
} from "@neom/shared";
import clsx from "clsx";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useSaveMap, useSaveMapNote } from "@/api/hooks";
import { Badge, Button, ConfirmButton, Field, Icon, Input, Select, Textarea, Toggle } from "@/components/ui";

export type LocationDraft = MapLocationInput & { id?: string };
export type TerritoryDraft = MapTerritoryInput & { id?: string };
/** Where a linked entry or mission opens, when the page showing the map has such pages (the character sheet does). */
export interface MapLinks {
  entry: (id: string) => string;
  mission: (id: string) => string;
}
export const toLocationDraft = (l: MapLocationDto): LocationDraft => ({ id: l.id, name: l.name, kind: l.kind, x: l.x, y: l.y, summary: l.summary, controlledBy: l.controlledBy, description: l.description, visibleToPlayers: l.visibleToPlayers, linkMapId: l.linkMapId, entryIds: l.entryIds, missionIds: l.missionIds });
export const toTerritoryDraft = (t: MapTerritoryDto): TerritoryDraft => ({ id: t.id, name: t.name, color: t.color, points: t.points, controlPercent: t.controlPercent, summary: t.summary, description: t.description, visibleToPlayers: t.visibleToPlayers });

const panel = (color: string) => ({ ["--panel-accent" as string]: `var(--color-${color})` });

/** Who holds how much of the district: the zones that carry a control share, biggest first. */
export function GangControl({ territories, selectedId, onPick }: { territories: MapTerritoryDto[]; selectedId: string | null; onPick: (t: MapTerritoryDto) => void }) {
  const rows = territories.filter((t) => t.controlPercent !== null).sort((a, b) => (b.controlPercent ?? 0) - (a.controlPercent ?? 0));
  if (rows.length === 0) return null;
  const rest = Math.max(0, 100 - rows.reduce((sum, t) => sum + (t.controlPercent ?? 0), 0));
  return (
    <section className="hud-panel space-y-1 p-2 text-xs" style={panel("amber")} data-testid="map-gang-control">
      <h3 className="font-display text-[0.55rem] tracking-[0.2em] text-amber">GANG CONTROL</h3>
      {rows.map((t) => (
        <button key={t.id} type="button" className={clsx("block w-full border px-1.5 py-1 text-left", selectedId === t.id ? "border-line-2 bg-bg-2" : "border-transparent hover:border-line-2")} onClick={() => onPick(t)} data-testid="map-gang-row">
          <span className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate font-semibold" style={{ color: `var(--color-${t.color})` }}>
              {t.name}
            </span>
            <span className="num text-text">{t.controlPercent}%</span>
          </span>
          <span className="mt-0.5 block h-1 bg-bg-3">
            <span className="block h-full" style={{ width: `${Math.min(100, t.controlPercent ?? 0)}%`, background: `var(--color-${t.color})`, boxShadow: `0 0 6px var(--color-${t.color})` }} />
          </span>
          {t.summary && <span className="mt-0.5 block truncate text-[0.65rem] text-dim">{t.summary}</span>}
        </button>
      ))}
      {rest > 0 && <p className="px-1.5 text-[0.65rem] text-dim">Contested or unclaimed: ~{Math.round(rest)}%</p>}
    </section>
  );
}

function LinkChip({ to, icon, color, children }: { to?: string; icon: string; color: string; children: ReactNode }) {
  const cls = "inline-flex max-w-full items-center gap-1 border border-line-2 px-1.5 py-0.5 text-[0.7rem]";
  const body = (
    <>
      <Icon name={icon} size={11} style={{ color: `var(--color-${color})` }} className="shrink-0" />
      <span className="truncate">{children}</span>
    </>
  );
  return to ? (
    <Link to={to} className={clsx(cls, "text-text hover:border-cyan hover:text-cyan")} data-testid="map-link-chip">
      {body}
    </Link>
  ) : (
    <span className={clsx(cls, "text-muted")} data-testid="map-link-chip">
      {body}
    </span>
  );
}

export function LocationCard({
  campaignId,
  location: l,
  isDm,
  leadsTo,
  entries,
  missions,
  links,
  onTravel,
  onPing,
  onClose,
  onEdit,
}: {
  campaignId: string;
  location: MapLocationDto;
  isDm: boolean;
  leadsTo: CampaignMapDto | null;
  entries: EncyclopediaEntryDto[];
  missions: MissionDto[];
  links?: MapLinks;
  onTravel: (mapId: string) => void;
  onPing: () => void;
  onClose: () => void;
  onEdit?: () => void;
}) {
  const m = MAP_LOCATION_KIND_META[l.kind];
  const saveNote = useSaveMapNote(campaignId);
  const [note, setNote] = useState(l.myNote);
  useEffect(() => setNote(l.myNote), [l.id, l.myNote]);
  return (
    <section className="hud-panel lit space-y-2 p-3 text-xs" style={panel(m.color)} data-testid="map-location-card">
      <div className="flex items-start gap-2">
        <span className="tile shrink-0" style={{ ["--tile-color" as string]: `var(--color-${m.color})`, width: 34, height: 34 }}>
          <Icon name={m.icon} size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[0.95rem] font-semibold text-text">{l.name}</h2>
          <p className="text-muted">{m.label}</p>
        </div>
        <Button size="xs" variant="ghost" icon="radio" onClick={onPing} aria-label="Ping this place" title="Flash this place for everyone" data-testid="map-location-ping" />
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
      {leadsTo && (
        <Button size="sm" variant="solid" color="ok" icon="arrow-right-left" onClick={() => onTravel(leadsTo.id)} data-testid="map-travel">
          Go to {leadsTo.name}
        </Button>
      )}
      {(entries.length > 0 || missions.length > 0) && (
        <div className="space-y-1 border-t border-line/40 pt-2" data-testid="map-location-links">
          {entries.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-dim">Here:</span>
              {entries.map((e) => (
                <LinkChip key={e.id} to={links?.entry(e.id)} icon={ENCYCLOPEDIA_KIND_META[e.kind].icon} color={ENCYCLOPEDIA_KIND_META[e.kind].color}>
                  {e.name}
                </LinkChip>
              ))}
            </div>
          )}
          {missions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-dim">Missions:</span>
              {missions.map((x) => (
                <LinkChip key={x.id} to={links?.mission(x.id)} icon="target" color="crimson">
                  {x.name}
                </LinkChip>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="space-y-1 border-t border-line/40 pt-2">
        <label className="flex items-center gap-1 text-dim" htmlFor={`note-${l.id}`}>
          <Icon name="sticky-note" size={11} /> My note (only you see it)
        </label>
        <Textarea id={`note-${l.id}`} value={note} onChange={(e) => setNote(e.target.value)} className="min-h-[56px] text-xs" placeholder="Contacts, debts, things to remember…" data-testid="map-note" />
        {note.trim() !== l.myNote && (
          <div className="flex justify-end">
            <Button size="xs" variant="solid" color="cyan" icon="save" disabled={saveNote.isPending} onClick={() => saveNote.mutate({ mapId: l.mapId, locationId: l.id, body: note })} data-testid="map-note-save">
              Save note
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

export function TerritoryCard({ territory: t, isDm, onClose, onEdit }: { territory: MapTerritoryDto; isDm: boolean; onClose: () => void; onEdit?: () => void }) {
  return (
    <section className="hud-panel lit space-y-2 p-3 text-xs" style={panel(t.color)} data-testid="map-zone-card">
      <div className="flex items-start gap-2">
        <span className="tile shrink-0" style={{ ["--tile-color" as string]: `var(--color-${t.color})`, width: 34, height: 34 }}>
          <Icon name="flag" size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[0.95rem] font-semibold text-text">{t.name}</h2>
          <p className="text-muted">Gang territory{t.controlPercent !== null && ` · controls ~${t.controlPercent}%`}</p>
        </div>
        {onEdit && <Button size="xs" variant="ghost" icon="pencil" onClick={onEdit} aria-label="Edit zone" />}
        <Button size="xs" variant="ghost" icon="x" onClick={onClose} aria-label="Close" />
      </div>
      {isDm && !t.visibleToPlayers && <Badge color="crimson">hidden from players</Badge>}
      {t.summary && <p className="text-text">{t.summary}</p>}
      <p className="whitespace-pre-wrap text-muted">{t.description || "Nothing more is known about this turf yet."}</p>
    </section>
  );
}

/** A select that adds to a list of ids, with removable chips for what is already linked. */
function LinkPicker({ label, ids, options, onChange }: { label: string; ids: string[]; options: { id: string; label: string }[]; onChange: (ids: string[]) => void }) {
  const free = options.filter((o) => !ids.includes(o.id));
  return (
    <Field label={label}>
      <div className="space-y-1">
        {ids.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {ids.map((id) => (
              <button key={id} type="button" className="inline-flex items-center gap-1 border border-line-2 px-1.5 py-0.5 text-[0.7rem] text-text hover:border-crimson hover:text-crimson" onClick={() => onChange(ids.filter((x) => x !== id))} title="Remove the link">
                {options.find((o) => o.id === id)?.label ?? "(no longer exists)"}
                <Icon name="x" size={10} />
              </button>
            ))}
          </div>
        )}
        <Select value="" onChange={(e) => e.target.value && onChange([...ids, e.target.value])} disabled={free.length === 0} aria-label={label}>
          <option value="">{free.length === 0 ? "— nothing to link —" : "— add a link —"}</option>
          {free.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>
    </Field>
  );
}

export function LocationForm({
  draft,
  setDraft,
  onSave,
  onCancel,
  onDelete,
  busy,
  maps,
  entries,
  missions,
}: {
  draft: LocationDraft;
  setDraft: (d: LocationDraft) => void;
  onSave: () => void;
  onCancel: () => void;
  onDelete?: () => void;
  busy: boolean;
  /** The other maps, for travel. */
  maps: CampaignMapDto[];
  entries: EncyclopediaEntryDto[];
  missions: MissionDto[];
}) {
  const set = <K extends keyof LocationDraft>(k: K, v: LocationDraft[K]) => setDraft({ ...draft, [k]: v });
  return (
    <form
      className="hud-panel lit space-y-2.5 p-3"
      style={panel("crimson")}
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
      data-testid="map-location-form"
    >
      <div className="flex items-center gap-2">
        <span className="font-display text-[0.6rem] tracking-[0.2em] text-crimson">{draft.id ? "EDIT LOCATION" : "NEW LOCATION"}</span>
        {onDelete && (
          <span className="ml-auto">
            <ConfirmButton size="xs" label="Delete" confirmLabel="Remove this pin?" onConfirm={onDelete} />
          </span>
        )}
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
        <Textarea value={draft.description} onChange={(e) => set("description", e.target.value)} className="min-h-[90px]" placeholder="What the crew knows about this place…" />
      </Field>
      {maps.length > 0 && (
        <Field label="Leads to another map" hint="A bridge or a gate: players travel with one click">
          <Select value={draft.linkMapId ?? ""} onChange={(e) => set("linkMapId", e.target.value || null)} data-testid="map-location-leads-to">
            <option value="">— nowhere —</option>
            {maps.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <LinkPicker label="Encyclopedia entries found here" ids={draft.entryIds} options={entries.map((e) => ({ id: e.id, label: `${ENCYCLOPEDIA_KIND_META[e.kind].singular}: ${e.name}` }))} onChange={(v) => set("entryIds", v)} />
      <LinkPicker label="Missions that happen here" ids={draft.missionIds} options={missions.map((m) => ({ id: m.id, label: m.name }))} onChange={(v) => set("missionIds", v)} />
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

export function TerritoryForm({ draft, setDraft, onSave, onCancel, onDelete, onRedraw, redrawing, busy }: { draft: TerritoryDraft; setDraft: (d: TerritoryDraft) => void; onSave: () => void; onCancel: () => void; onDelete?: () => void; onRedraw: () => void; redrawing: boolean; busy: boolean }) {
  const set = <K extends keyof TerritoryDraft>(k: K, v: TerritoryDraft[K]) => setDraft({ ...draft, [k]: v });
  return (
    <form
      className="hud-panel lit space-y-2.5 p-3"
      style={panel(draft.color)}
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
      data-testid="map-zone-form"
    >
      <div className="flex items-center gap-2">
        <span className="font-display text-[0.6rem] tracking-[0.2em] text-crimson">{draft.id ? "EDIT ZONE" : "NEW ZONE"}</span>
        {onDelete && (
          <span className="ml-auto">
            <ConfirmButton size="xs" label="Delete" confirmLabel="Remove this zone?" onConfirm={onDelete} />
          </span>
        )}
      </div>
      <Field label="Name">
        <Input value={draft.name} onChange={(e) => set("name", e.target.value)} required autoFocus placeholder="Gang or owner" />
      </Field>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Colour">
          <Select value={draft.color} onChange={(e) => set("color", e.target.value as MapTerritoryColor)}>
            {MAP_TERRITORY_COLORS.map((c) => (
              <option key={c} value={c}>
                {c === "ok" ? "green" : c === "muted" ? "grey" : c}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Control (%)" hint="Empty = not tracked">
          <Input type="number" min={0} max={100} step={1} value={draft.controlPercent ?? ""} onChange={(e) => set("controlPercent", e.target.value === "" ? null : Math.max(0, Math.min(100, Number(e.target.value))))} data-testid="map-zone-control" />
        </Field>
      </div>
      <Field label="Short line">
        <Input value={draft.summary} onChange={(e) => set("summary", e.target.value)} placeholder="Weapons · Smuggling" />
      </Field>
      <Field label="Description">
        <Textarea value={draft.description} onChange={(e) => set("description", e.target.value)} className="min-h-[80px]" />
      </Field>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span className="num">{draft.points.length} corners</span>
        <Button size="xs" variant={redrawing ? "solid" : "outline"} color="crimson" icon="pentagon" onClick={onRedraw}>
          {redrawing ? "Cancel redraw" : "Redraw the shape"}
        </Button>
        {draft.id && <span>or drag its corners on the map.</span>}
      </div>
      <Toggle on={draft.visibleToPlayers} onChange={(v) => set("visibleToPlayers", v)} color="cyan" label={draft.visibleToPlayers ? "Players see this zone" : "Hidden: only you see it"} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="solid" color="crimson" icon="save" disabled={busy || !draft.name.trim() || redrawing}>
          Save
        </Button>
      </div>
    </form>
  );
}

export function MapForm({ campaignId, map, onClose }: { campaignId: string; map: CampaignMapDto; onClose: () => void }) {
  const save = useSaveMap(campaignId);
  const [form, setForm] = useState({ name: map.name, subtitle: map.subtitle, description: map.description, visibleToPlayers: map.visibleToPlayers });
  return (
    <form
      className="hud-panel lit space-y-2.5 p-3"
      style={panel("crimson")}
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
