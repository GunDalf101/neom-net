import { SHARD_CATEGORY_META, SHARD_MAX_LEVEL, shardCategory, shardOpenAccess, type ShardDto, type ShardInput } from "@neom/shared";
import clsx from "clsx";
import { useState } from "react";
import { useDeleteShard, useImportCatalog, useSaveShard, useShards } from "@/api/hooks";
import { Badge, Button, ConfirmButton, Empty, Field, Icon, Input, Panel, Select, Spinner, Textarea } from "@/components/ui";
import { Chips, FilterBar, FilterSelect, matches } from "./Filters";

const empty = (category = "Combat"): ShardInput => ({ name: "", category, access: "ALL", ramCost: 1, effect: "", price: 0, dropChance: 0, maxSlot: SHARD_MAX_LEVEL, upcasts: {}, notes: "", visibleToPlayers: true, sortOrder: 0 });
const toInput = (s: ShardDto): ShardInput => ({ name: s.name, category: s.category, access: s.access, ramCost: s.ramCost, effect: s.effect, price: s.price, dropChance: s.dropChance, maxSlot: s.maxSlot, upcasts: s.upcasts, notes: s.notes, visibleToPlayers: s.visibleToPlayers, sortOrder: s.sortOrder });
const LEVELS = Array.from({ length: SHARD_MAX_LEVEL }, (_, i) => i + 1);

/** DM: the hacking shard database. Add, edit, hide or remove shards; who can run them is set on each character's Shards tab. */
export function ShardsWorkshop({ campaignId }: { campaignId: string }) {
  const shards = useShards(campaignId);
  const save = useSaveShard(campaignId);
  const del = useDeleteShard(campaignId);
  const importCatalog = useImportCatalog(campaignId);
  const [editing, setEditing] = useState<ShardDto | "new" | null>(null);
  const [form, setForm] = useState<ShardInput>(empty());
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("");
  const [access, setAccess] = useState("");
  const all = shards.data ?? [];
  const list = all
    .filter((s) => matches(search, s.name, s.effect, s.category, s.access, s.notes, ...Object.values(s.upcasts)))
    .filter((s) => !category || shardCategory(s.category).key === category)
    .filter((s) => level === "" || String(s.ramCost) === level)
    .filter((s) => !access || s.access === access);
  const levels = [...new Set(all.map((s) => s.ramCost))].sort((a, b) => a - b);
  const categories = [...new Map(all.map((s) => [shardCategory(s.category).key, shardCategory(s.category)])).values()];
  const accesses = [...new Set(all.map((s) => s.access))].sort();
  const categoryNames = [...new Set([...all.map((s) => s.category), ...Object.values(SHARD_CATEGORY_META).map((m) => m.label)])].sort();
  const open = (s: ShardDto | "new") => {
    setEditing(s);
    setForm(s === "new" ? empty() : toInput(s));
  };
  const set = <K extends keyof ShardInput>(k: K, v: ShardInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const selectedId = editing && editing !== "new" ? editing.id : null;
  const maxSlot = Math.max(form.maxSlot, form.ramCost, 1);
  const upcastLevels = LEVELS.filter((l) => l > form.ramCost && l <= maxSlot);

  return (
    <div className={clsx("grid grid-cols-1 gap-3", editing && "xl:grid-cols-[minmax(0,1fr)_440px]")} data-testid="shards-workshop">
      <Panel title="Hacking shards" icon="binary" color="violet" actions={<Button size="xs" icon="plus" onClick={() => open("new")}>New</Button>}>
        <div className="mb-2 space-y-1.5">
          <FilterBar search={search} onSearch={setSearch} placeholder="Search shards…" count={list.length} total={all.length} dirty={Boolean(search || category || level || access)} onReset={() => { setSearch(""); setCategory(""); setLevel(""); setAccess(""); }} testId="shard-filters">
            <FilterSelect label="Level" value={level} onChange={setLevel} options={levels.map((t) => ({ value: String(t), label: `Level ${t} · ${t} RAM` }))} />
            <FilterSelect label="Access" value={access} onChange={setAccess} options={accesses.map((a) => ({ value: a, label: shardOpenAccess(a) ? "Everyone" : a }))} />
          </FilterBar>
          <Chips<string> label="Category" size="xs" value={category} onChange={setCategory} options={[{ value: "", label: "All", count: all.length }, ...categories.map((m) => ({ value: m.key, label: m.label, count: all.filter((x) => shardCategory(x.category).key === m.key).length, color: m.color }))]} />
        </div>
        {shards.isLoading && <Spinner />}
        {!shards.isLoading && all.length === 0 && (
          <Empty icon="binary">
            No shards yet. Import the NEOM catalog to load the 38 shards of the Hacking Shard Database, or add your own.
            <div className="mt-2">
              <ConfirmButton size="sm" color="amber" variant="solid" label="Import NEOM catalog" confirmLabel="Import now?" disabled={importCatalog.isPending} onConfirm={() => importCatalog.mutate()} />
            </div>
          </Empty>
        )}
        {all.length > 0 && list.length === 0 && <Empty>No shard matches.</Empty>}
        <div className={clsx("grid gap-1.5", editing ? "md:grid-cols-2" : "md:grid-cols-2 2xl:grid-cols-3")} data-testid="shard-list">
          {list.map((s) => {
            const m = shardCategory(s.category);
            return (
              <button key={s.id} type="button" onClick={() => open(s)} className={clsx("hud-panel flex min-w-0 items-center gap-2 overflow-hidden p-2 text-left text-xs", selectedId === s.id && "lit")} style={{ ["--panel-accent" as string]: `var(--color-${m.color})` }} data-testid="shard-row">
                <Icon name={m.icon} size={14} style={{ color: `var(--color-${m.color})` }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-text">{s.name}</span>
                  <span className="block truncate text-dim">
                    {s.category}
                    {!shardOpenAccess(s.access) && ` · ${s.access}`} · {s.price.toLocaleString("en-US")} K · {s.dropChance}% drop
                  </span>
                </span>
                {!s.visibleToPlayers && <Badge color="crimson">hidden</Badge>}
                <Badge color={s.ramCost === 0 ? "ok" : "cyan"} title={`Level ${s.ramCost}: needs a RAM slot of level ${s.ramCost}${s.maxSlot > s.ramCost ? ` to ${s.maxSlot}` : ""}`}>{s.ramCost === 0 ? "free" : `RAM ${s.ramCost}`}</Badge>
              </button>
            );
          })}
        </div>
      </Panel>
      {editing && (
        <Panel title={editing === "new" ? "New shard" : `Edit ${form.name}`} icon="hammer" color="crimson" actions={editing !== "new" ? <ConfirmButton size="xs" label="Delete" confirmLabel="Remove from every sheet?" onConfirm={() => { del.mutate(editing.id); setEditing(null); }} /> : null}>
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              await save.mutateAsync({ id: editing === "new" ? undefined : editing.id, body: { ...form, maxSlot } });
              setEditing(null);
            }}
          >
            <div className="grid grid-cols-2 gap-3">
              <Field label="Name" className="col-span-2">
                <Input value={form.name} onChange={(e) => set("name", e.target.value)} required />
              </Field>
              <Field label="Category" hint='e.g. "Control / Combat"'>
                <Input value={form.category} onChange={(e) => set("category", e.target.value)} list="shard-categories" required />
                <datalist id="shard-categories">
                  {categoryNames.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </Field>
              <Field label="Class / access" hint="ALL = everyone">
                <Input value={form.access} onChange={(e) => set("access", e.target.value)} list="shard-accesses" />
                <datalist id="shard-accesses">
                  {[...new Set(["ALL", ...accesses])].map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </Field>
              <Field label="Level (RAM)" hint="Slot level it needs">
                <Input type="number" min={0} max={SHARD_MAX_LEVEL} value={form.ramCost} onChange={(e) => set("ramCost", Math.max(0, Math.min(SHARD_MAX_LEVEL, Number(e.target.value))))} />
              </Field>
              <Field label="Max casting slot" hint="Highest slot for upcasting">
                <Select value={maxSlot} onChange={(e) => set("maxSlot", Number(e.target.value))}>
                  {LEVELS.filter((l) => l >= Math.max(1, form.ramCost)).map((l) => (
                    <option key={l} value={l}>
                      Level {l}
                      {l > form.ramCost && form.ramCost > 0 ? ` (+${l - form.ramCost})` : ""}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Price (Kamas)">
                <Input type="number" min={0} value={form.price} onChange={(e) => set("price", Math.max(0, Math.round(Number(e.target.value))))} />
              </Field>
              <Field label="Drop chance (%)">
                <Input type="number" min={0} max={100} step={0.5} value={form.dropChance} onChange={(e) => set("dropChance", Math.max(0, Math.min(100, Number(e.target.value))))} />
              </Field>
            </div>
            <Field label="Base effect">
              <Textarea value={form.effect} onChange={(e) => set("effect", e.target.value)} className="min-h-[90px]" />
            </Field>
            {upcastLevels.map((l) => (
              <Field key={l} label={`Upcast · level ${l} slot (${l} RAM)`}>
                <Input value={form.upcasts[String(l)] ?? ""} onChange={(e) => set("upcasts", { ...form.upcasts, [String(l)]: e.target.value })} placeholder="Leave empty if this slot adds nothing" data-testid={`upcast-input-${l}`} />
              </Field>
            ))}
            <Field label="Special rules / notes">
              <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} className="min-h-[60px]" />
            </Field>
            <Field label="Visible to hack casters">
              <Select value={form.visibleToPlayers ? "1" : "0"} onChange={(e) => set("visibleToPlayers", e.target.value === "1")}>
                <option value="1">Yes</option>
                <option value="0">No (DM only)</option>
              </Select>
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditing(null)}>
                Close
              </Button>
              <Button type="submit" variant="solid" color="violet" icon="save" disabled={save.isPending || !form.name.trim()}>
                Save shard
              </Button>
            </div>
          </form>
        </Panel>
      )}
    </div>
  );
}
