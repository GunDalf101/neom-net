import { SHARD_MAX_LEVEL, casterSlots, lowestFreeSlot, shardCategory, shardOpenAccess, slotsFree, type ShardDto } from "@neom/shared";
import clsx from "clsx";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useCastShard, useShards, useUpdateCharacter } from "@/api/hooks";
import { Chips, FilterBar, FilterSelect, matches } from "@/components/dm/Filters";
import { Badge, Button, Empty, Icon, Spinner, Toggle } from "@/components/ui";
import { useHud } from "./HudShell";

/**
 * Netrunner shards (hacks). Players only reach this tab when the DM has made their character a netrunner; they see
 * the shards they know and run them from RAM slots (1 RAM = one slot level, 5e slot rules). The DM uses the same page
 * to switch the role on, set the slots and choose which shards the character knows.
 */
export function ShardsPage() {
  const { view, campaign, isDm } = useHud();
  const c = view.character;
  const book = useShards(campaign.id);
  const cast = useCastShard(c.id);
  const update = useUpdateCharacter(c.id);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("");
  const [access, setAccess] = useState("");
  const [scope, setScope] = useState<"known" | "all">("known");
  const [openId, setOpenId] = useState<string | null>(null);
  const canCast = view.permissions.isOwner || isDm;
  const known = new Set(c.shardIds);
  // The DM picks from every shard; a player only ever sees what they know.
  const pool: ShardDto[] = isDm && scope === "all" ? (book.data ?? []) : view.shards;
  const list = pool
    .filter((s) => matches(search, s.name, s.effect, s.category, s.access, s.notes, ...Object.values(s.upcasts)))
    .filter((s) => !category || shardCategory(s.category).key === category)
    .filter((s) => level === "" || String(s.ramCost) === level)
    .filter((s) => !access || s.access === access);
  const shardLevels = [...new Set(pool.map((s) => s.ramCost))].sort((a, b) => a - b);
  const categories = [...new Map(pool.map((s) => [shardCategory(s.category).key, shardCategory(s.category)])).values()];
  const accesses = [...new Set(pool.map((s) => s.access))].sort();
  const slots = c.shardSlots;
  const used = c.shardSlotsUsed;
  const levels = Object.keys(slots).map(Number).filter((l) => (slots[String(l)] ?? 0) > 0).sort((a, b) => a - b);
  const anyUsed = Object.values(used).some((n) => n > 0);
  const setSlot = (level: number, n: number) => update.mutate({ shardSlots: { ...slots, [String(level)]: n } });
  const setKnown = (ids: string[]) => update.mutate({ shardIds: ids });
  const toggleKnown = (id: string) => setKnown(known.has(id) ? c.shardIds.filter((x) => x !== id) : [...c.shardIds, id]);

  if (!c.isNetrunner && !isDm) return <Empty icon="binary">{c.name} is not a netrunner.</Empty>;

  return (
    <div className="mx-auto max-w-[1200px] space-y-3" data-testid="shards-page">
      <section className="hud-panel flex flex-wrap items-center gap-3 px-3 py-2" style={{ ["--panel-accent" as string]: "var(--color-violet)" }}>
        <span className="font-display text-[1.1rem] font-black uppercase tracking-[0.08em] text-violet glow-text">Shards</span>
        <span className="text-xs text-muted">{c.isNetrunner ? `${view.shards.length} known · 1 RAM = one slot level; slots come back on a long rest` : `${c.name} is not a netrunner`}</span>
        <span className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-1 border border-cyan/50 bg-bg-0/60 px-3 py-1" data-testid="ram-meter">
          <Icon name="memory-stick" size={14} className="text-cyan" />
          {levels.length === 0 && <span className="text-xs text-muted">no RAM slots{isDm ? ": set them below" : ""}</span>}
          {levels.map((l) => {
            const free = slotsFree(slots, used, l);
            return (
              <span key={l} className="flex items-center gap-1" title={`Level ${l} RAM: ${free} of ${slots[String(l)]} slots free`} data-testid={`ram-level-${l}`}>
                <span className="font-display text-[0.55rem] tracking-wider text-muted">L{l}</span>
                <span className="flex gap-0.5">
                  {Array.from({ length: slots[String(l)] ?? 0 }, (_, i) => (
                    <span key={i} className={clsx("inline-block h-2.5 w-2.5 border", i < free ? "border-cyan bg-cyan shadow-[0_0_6px_var(--color-cyan)]" : "border-line-2 bg-transparent")} />
                  ))}
                </span>
              </span>
            );
          })}
        </span>
        {isDm && (
          <span className="flex flex-wrap items-center gap-2 text-xs" data-testid="shard-dm-tools">
            <Toggle on={c.isNetrunner} onChange={(v) => update.mutate({ isNetrunner: v })} color="violet" label={c.isNetrunner ? "Netrunner" : "Not a netrunner"} />
            <Button size="xs" variant="ghost" icon="rotate-ccw" disabled={!anyUsed || update.isPending} onClick={() => update.mutate({ shardSlotsUsed: {} })}>
              Refill RAM
            </Button>
          </span>
        )}
      </section>

      {isDm && c.isNetrunner && (
        <div className="hud-panel flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 text-xs" style={{ ["--panel-accent" as string]: "var(--color-crimson)" }} data-testid="slot-editor">
          <span className="font-display text-[0.5rem] tracking-[0.2em] text-crimson">DM</span>
          <span className="text-muted">RAM slots per level (a level 2 slot is 2 RAM)</span>
          {Array.from({ length: SHARD_MAX_LEVEL }, (_, i) => i + 1).map((l) => (
            <label key={l} className="flex items-center gap-1 text-muted">
              L{l}
              <input className="valbox !text-[0.8rem] w-10" key={`s${l}-${slots[String(l)] ?? 0}`} defaultValue={slots[String(l)] ?? 0} inputMode="numeric" aria-label={`Level ${l} RAM slots`} data-testid={`slot-max-${l}`} onBlur={(e) => { const n = Math.min(20, Number(e.target.value.replace(/[^0-9]/g, "")) || 0); if (n !== (slots[String(l)] ?? 0)) setSlot(l, n); }} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
            </label>
          ))}
          <Button size="xs" color="violet" icon="wand-sparkles" disabled={update.isPending} title={`5e full-caster slots for a level ${c.level} character, up to level ${SHARD_MAX_LEVEL}`} onClick={() => update.mutate({ shardSlots: casterSlots(c.level), shardSlotsUsed: {} })} data-testid="slot-preset">
            Full caster · level {c.level}
          </Button>
        </div>
      )}
      {isDm && !c.isNetrunner && <div className="border border-amber/50 bg-amber/5 px-3 py-2 text-xs text-amber">Switch "Netrunner" on to give {c.name} this tab, RAM slots and shards. Players who are not netrunners never see any of it.</div>}

      <div className="space-y-1.5">
        <FilterBar search={search} onSearch={setSearch} placeholder="Search shards…" count={list.length} total={pool.length} dirty={Boolean(search || category || level || access)} onReset={() => { setSearch(""); setCategory(""); setLevel(""); setAccess(""); }} testId="shard-filters">
          <FilterSelect label="Level" value={level} onChange={setLevel} options={shardLevels.map((t) => ({ value: String(t), label: `Level ${t} · ${t} RAM` }))} />
          {accesses.length > 1 && <FilterSelect label="Access" value={access} onChange={setAccess} options={accesses.map((a) => ({ value: a, label: shardOpenAccess(a) ? "Everyone" : a }))} />}
          {isDm && <Chips label="Scope" size="xs" value={scope} onChange={setScope} options={[{ value: "known", label: "Known", count: view.shards.length }, { value: "all", label: "All shards", count: book.data?.length ?? 0, color: "crimson" }]} />}
        </FilterBar>
        <div className="flex flex-wrap items-center gap-2">
          <Chips<string> label="Category" size="xs" value={category} onChange={setCategory} options={[{ value: "", label: "All", count: pool.length }, ...categories.map((m) => ({ value: m.key, label: m.label, count: pool.filter((x) => shardCategory(x.category).key === m.key).length, color: m.color }))]} />
          {isDm && scope === "all" && list.length > 0 && (
            <span className="ml-auto flex items-center gap-1" data-testid="shard-grant-bulk">
              <Button size="xs" color="ok" icon="plus" disabled={update.isPending} onClick={() => setKnown([...new Set([...c.shardIds, ...list.map((s) => s.id)])])}>
                Teach the {list.length} shown
              </Button>
              <Button size="xs" variant="ghost" icon="minus" disabled={update.isPending} onClick={() => setKnown(c.shardIds.filter((id) => !list.some((s) => s.id === id)))}>
                Forget them
              </Button>
            </span>
          )}
        </div>
      </div>

      {book.isLoading && <Spinner />}
      {pool.length === 0 && !book.isLoading && (
        <Empty icon="binary">
          {isDm ? (
            scope === "all" ? (
              <>
                There are no shards yet. Add them in <Link className="text-cyan underline" to={`/c/${campaign.id}/dm/workshop?tab=shards`}>Workshop → Shards</Link>.
              </>
            ) : (
              `${c.name} knows no shards yet. Switch to "All shards" to teach some.`
            )
          ) : (
            "You know no shards yet. The DM hands them out."
          )}
        </Empty>
      )}
      {pool.length > 0 && list.length === 0 && <Empty icon="binary">No shard matches.</Empty>}
      <div className="grid items-start gap-2 md:grid-cols-2 xl:grid-cols-3" data-testid="shard-grid">
        {list.map((s) => {
          const m = shardCategory(s.category);
          const open = openId === s.id;
          const isKnown = known.has(s.id);
          const base = s.ramCost;
          const max = Math.max(base, s.maxSlot);
          const slot = base === 0 ? 0 : lowestFreeSlot(slots, used, base, max);
          const short = slot === null;
          const upcasts = base === 0 ? [] : levels.filter((l) => l > (slot ?? base) && l <= max && slotsFree(slots, used, l) > 0);
          const upcastRows = Object.entries(s.upcasts).sort(([x], [y]) => Number(x) - Number(y));
          return (
            <article key={s.id} className={clsx("hud-panel min-w-0 overflow-hidden", open && "lit", isDm && scope === "all" && !isKnown && "opacity-70")} style={{ ["--panel-accent" as string]: `var(--color-${m.color})` }} data-testid="shard-card" data-known={isKnown}>
              <button type="button" className="flex w-full items-center gap-2 p-2.5 text-left" onClick={() => setOpenId(open ? null : s.id)} aria-expanded={open}>
                <span className="tile" style={{ ["--tile-color" as string]: `var(--color-${m.color})`, width: 34, height: 34 }}>
                  <Icon name={m.icon} size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9rem] font-semibold text-text">{s.name}</span>
                  <span className="block truncate text-[0.68rem] text-muted">
                    {s.category} · level {base}
                    {!shardOpenAccess(s.access) && <span className="text-amber" data-testid="shard-access"> · {s.access}</span>}
                  </span>
                </span>
                <Badge color={short ? "crimson" : base === 0 ? "ok" : "cyan"} title={base === 0 ? "Needs no RAM slot" : max > base ? `Needs a RAM slot of level ${base} to ${max}` : `Needs a level ${base} RAM slot`}>{base === 0 ? "free" : `RAM ${base}`}</Badge>
              </button>
              {!open && s.effect && (
                <div className="px-2.5 pb-2">
                  <p className="line-clamp-2 text-[0.72rem] text-muted">{s.effect}</p>
                </div>
              )}
              {open && (
                <div className="space-y-2 border-t border-line/60 p-3 text-xs" data-testid="shard-details">
                  <p className="text-text">{s.effect || "—"}</p>
                  {upcastRows.length > 0 && (
                    <dl className="grid grid-cols-[3.2rem_1fr] gap-x-2 gap-y-1 border-t border-line/40 pt-2" data-testid="shard-upcasts">
                      {upcastRows.map(([l, text]) => (
                        <div key={l} className="contents">
                          <dt className={clsx("num font-bold", slotsFree(slots, used, Number(l)) > 0 ? "text-violet" : "text-dim")} title={`Run from a level ${l} slot (${l} RAM)`}>
                            RAM {l}
                          </dt>
                          <dd className="text-muted">{text}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  <dl className="grid grid-cols-[5.5rem_1fr] gap-y-0.5 border-t border-line/40 pt-2">
                    <dt className="text-muted">Max slot</dt>
                    <dd className="text-text">{max > base ? `level ${max} (upcast +${max - base})` : `level ${max} (no upcast)`}</dd>
                    <dt className="text-muted">Access</dt>
                    <dd className="text-text">{shardOpenAccess(s.access) ? "Everyone" : s.access}</dd>
                    {s.price > 0 && (
                      <>
                        <dt className="text-muted">Price</dt>
                        <dd className="num text-text">{s.price.toLocaleString("en-US")} Kamas</dd>
                      </>
                    )}
                    {isDm && s.dropChance > 0 && (
                      <>
                        <dt className="text-muted">Drop chance</dt>
                        <dd className="num text-text">{s.dropChance}%</dd>
                      </>
                    )}
                  </dl>
                  {s.notes && <p className="text-muted">{s.notes}</p>}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line/40 px-2.5 py-1.5">
                {isDm && (
                  <Button size="xs" variant={isKnown ? "outline" : "ghost"} color="ok" icon={isKnown ? "check" : "plus"} disabled={update.isPending} onClick={() => toggleKnown(s.id)} data-testid="shard-know">
                    {isKnown ? "Known" : "Teach"}
                  </Button>
                )}
                {c.isNetrunner && (isKnown || isDm) && canCast && (
                  <>
                    {open && upcasts.map((l) => (
                      <Button key={l} size="xs" variant="ghost" color="violet" disabled={cast.isPending} title={`Upcast with a level ${l} slot (${l} RAM)${s.upcasts[String(l)] ? `: ${s.upcasts[String(l)]}` : ""}`} onClick={() => cast.mutate({ shardId: s.id, slotLevel: l })} data-testid={`shard-upcast-${l}`}>
                        L{l}
                      </Button>
                    ))}
                    <Button size="xs" variant="solid" color="violet" icon="zap" disabled={short || cast.isPending} title={short ? (max > base ? `No RAM slot of level ${base} to ${max} left` : `No level ${base} RAM slot left`) : slot ? `Spends a level ${slot} slot (${slot} RAM)` : "Needs no slot"} onClick={() => cast.mutate({ shardId: s.id })} data-testid="shard-cast">
                      {short ? "No slot" : slot && slot > base ? `Run · L${slot}` : "Run"}
                    </Button>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
