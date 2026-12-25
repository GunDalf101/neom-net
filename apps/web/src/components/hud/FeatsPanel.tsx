import { FEAT_PRESETS, describePassiveEffect, type CharacterView, type FeatDto, type FeatInput } from "@neom/shared";
import { useState, type ReactNode } from "react";
import { useAbilities, useUpdateCharacter } from "@/api/hooks";
import { PassiveEffectListEditor } from "@/components/editors/EffectEditors";
import { Badge, Button, ConfirmButton, Field, Icon, Input, Modal, Select, Textarea } from "@/components/ui";

const bonuses = (f: Pick<FeatInput, "effects" | "hpPerLevel">) => [...(f.hpPerLevel ? [`+${f.hpPerLevel} max HP per level`] : []), ...f.effects.map(describePassiveEffect)];

export function FeatRow({ feat: f, actions }: { feat: FeatDto; actions?: ReactNode }) {
  const lines = bonuses(f);
  return (
    <li className="border-b border-line/50 pb-1.5 text-xs last:border-0" data-testid="feat-row" data-feat={f.name}>
      <div className="flex items-center gap-2">
        <Icon name={f.icon} size={14} className="shrink-0 text-lime" />
        <span className="min-w-0 flex-1 break-words font-semibold text-text">{f.name}</span>
        {f.level !== null && (
          <Badge color="muted" title={`Taken at level ${f.level}`}>
            Lv {f.level}
          </Badge>
        )}
        {actions}
      </div>
      {f.description && <p className="mt-0.5 whitespace-pre-wrap break-words text-muted">{f.description}</p>}
      {lines.length > 0 && <div className="mt-0.5 text-[0.65rem] text-violet">{lines.join(" · ")}</div>}
    </li>
  );
}

/**
 * The feats the character took. The owner writes them; what a feat adds to the numbers follows the attribute lock,
 * so in a campaign where only the DM edits attributes, only the DM sets bonuses.
 */
export function FeatsPanel({ view }: { view: CharacterView }) {
  const { character: c, permissions } = view;
  const [editing, setEditing] = useState<FeatDto | "new" | null>(null);
  return (
    <section className="hud-panel p-2" style={{ ["--panel-accent" as string]: "var(--color-lime)" }} data-testid="feats-panel">
      <div className="hud-title mb-1.5 flex items-center justify-between gap-2">
        <span>Feats</span>
        {permissions.canEdit ? (
          <Button size="xs" color="lime" icon="plus" onClick={() => setEditing("new")} data-testid="feat-add">
            Add feat
          </Button>
        ) : (
          <span className="text-[0.55rem] text-dim">{c.feats.length} taken</span>
        )}
      </div>
      {c.feats.length === 0 && <div className="text-xs text-dim">No feats yet.</div>}
      <ul className="space-y-1.5">
        {c.feats.map((f) => (
          <FeatRow key={f.id} feat={f} actions={permissions.canEdit && <Button size="xs" variant="ghost" icon="pencil" onClick={() => setEditing(f)} aria-label={`Edit ${f.name}`} />} />
        ))}
      </ul>
      {editing && <FeatEditor view={view} feat={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

function FeatEditor({ view, feat, onClose }: { view: CharacterView; feat: FeatDto | null; onClose: () => void }) {
  const { character: c, permissions } = view;
  const update = useUpdateCharacter(c.id);
  const abilities = useAbilities(c.campaignId);
  const canBonus = permissions.canEditAttributes;
  const [form, setForm] = useState<FeatInput>(feat ?? { name: "", icon: "award", level: c.level, description: "", hpPerLevel: 0, effects: [] });
  const set = (p: Partial<FeatInput>) => setForm((f) => ({ ...f, ...p }));
  const locked = bonuses(form);
  // The list is replaced as a whole: the version check keeps two open editors from undoing each other.
  const save = async (feats: FeatInput[]) => {
    await update.mutateAsync({ feats, expectedVersion: c.version });
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={feat ? `Feat · ${feat.name}` : `New feat · ${c.name}`} color="lime" width="max-w-2xl">
      <form
        className="space-y-3 text-xs"
        data-testid="feat-form"
        onSubmit={(e) => {
          e.preventDefault();
          void save(feat ? c.feats.map((f) => (f.id === feat.id ? { ...form, id: feat.id } : f)) : [...c.feats, form]).catch(() => undefined);
        }}
      >
        {!feat && (
          <Field label="Start from" hint="Fills the form; change anything">
            <Select
              defaultValue=""
              onChange={(e) => {
                const p = FEAT_PRESETS.find((x) => x.name === e.target.value);
                if (p) set({ ...p, ...(canBonus ? {} : { hpPerLevel: 0, effects: [] }) });
              }}
              data-testid="feat-preset"
            >
              <option value="">Blank feat</option>
              {FEAT_PRESETS.map((p) => (
                <option key={p.name}>{p.name}</option>
              ))}
            </Select>
          </Field>
        )}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Field label="Name" className="col-span-2">
            <Input value={form.name} maxLength={60} required autoFocus onChange={(e) => set({ name: e.target.value })} data-testid="feat-name" />
          </Field>
          <Field label="Taken at level">
            <Input type="number" min={1} max={20} value={form.level ?? ""} placeholder="any" onChange={(e) => set({ level: e.target.value === "" ? null : Math.min(20, Math.max(1, Math.round(Number(e.target.value)))) })} />
          </Field>
          <Field label="Icon (lucide)">
            <Input value={form.icon} maxLength={40} onChange={(e) => set({ icon: e.target.value })} />
          </Field>
        </div>
        <Field label="What it does">
          <Textarea value={form.description} maxLength={1500} onChange={(e) => set({ description: e.target.value })} />
        </Field>
        {canBonus ? (
          <div className="space-y-2">
            <div className="font-display text-[0.55rem] uppercase tracking-[0.16em] text-muted">Bonuses, always on</div>
            <Field label="Max HP per level" className="w-40">
              <Input type="number" min={0} max={10} value={form.hpPerLevel} onChange={(e) => set({ hpPerLevel: Math.min(10, Math.max(0, Math.round(Number(e.target.value) || 0))) })} data-testid="feat-hp" />
            </Field>
            <PassiveEffectListEditor value={form.effects} onChange={(effects) => set({ effects })} abilities={abilities.data ?? []} />
          </div>
        ) : (
          <p className="text-muted">{locked.length ? `Bonuses set by the DM: ${locked.join(" · ")}` : "The DM adds any bonus this feat gives to your numbers."}</p>
        )}
        <div className="flex items-center gap-2">
          {feat && (canBonus || locked.length === 0) && <ConfirmButton label="Remove feat" confirmLabel="Remove it?" icon="trash-2" disabled={update.isPending} onConfirm={() => void save(c.feats.filter((f) => f.id !== feat.id)).catch(() => undefined)} />}
          <span className="flex-1" />
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="solid" color="lime" icon="save" disabled={!form.name.trim() || update.isPending} data-testid="feat-save">
            Save feat
          </Button>
        </div>
      </form>
    </Modal>
  );
}
