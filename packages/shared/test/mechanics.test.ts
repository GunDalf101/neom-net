import { describe, expect, it } from "vitest";
import {
  abilityModifier,
  applyDamage,
  computeDerivedStats,
  DEFAULT_CAMPAIGN_SETTINGS,
  FEAT_PRESETS,
  FeatSchema,
  hpPerLevel,
  isTopPlan,
  levelForXp,
  proficiencyBonus,
  skillModifier,
  specialSkillModifier,
  type CharacterSnapshot,
} from "../src/index.js";

function baseSnapshot(overrides: Partial<CharacterSnapshot> = {}): CharacterSnapshot {
  return {
    level: 1,
    attributes: { str: 14, dex: 18, con: 14, int: 16, wis: 12, cha: 10 },
    saveProficiencies: { str: false, dex: true, con: false, int: true, wis: false, cha: false },
    skills: {
      athletics: 0,
      acrobatics: 1,
      sleightOfHand: 1,
      stealth: 2,
      arcana: 0,
      history: 0,
      investigation: 1,
      nature: 0,
      religion: 0,
      animalHandling: 0,
      insight: 0,
      medicine: 0,
      perception: 0,
      survival: 0,
      deception: 0,
      intimidation: 0,
      performance: 0,
      persuasion: 0,
    },
    specialSkills: {
      augmentation: { rank: 0, proficiency: 0 },
      reflex: { rank: 1, proficiency: 1 },
      adaptability: { rank: 0, proficiency: 0 },
      hacking: { rank: 2, proficiency: 1 },
      sanity: { rank: 0, proficiency: 0 },
      aura: { rank: 0, proficiency: 0 },
    },
    hpMaxBase: 12,
    sources: [],
    overrides: [],
    settings: DEFAULT_CAMPAIGN_SETTINGS,
    ...overrides,
  };
}

describe("formulas", () => {
  it("computes ability modifiers", () => {
    expect(abilityModifier(10)).toBe(0);
    expect(abilityModifier(18)).toBe(4);
    expect(abilityModifier(8)).toBe(-1);
    expect(abilityModifier(1)).toBe(-5);
    expect(abilityModifier(30)).toBe(10);
  });
  it("scales proficiency bonus by level", () => {
    expect(proficiencyBonus(1)).toBe(2);
    expect(proficiencyBonus(4)).toBe(2);
    expect(proficiencyBonus(5)).toBe(3);
    expect(proficiencyBonus(9)).toBe(4);
    expect(proficiencyBonus(13)).toBe(5);
    expect(proficiencyBonus(17)).toBe(6);
    expect(proficiencyBonus(20)).toBe(6);
  });
  it("applies proficiency and expertise", () => {
    expect(skillModifier(4, 0, 2)).toBe(4);
    expect(skillModifier(4, 1, 2)).toBe(6);
    expect(skillModifier(4, 2, 3)).toBe(10);
  });
  it("adds rank for special skills", () => {
    expect(specialSkillModifier(4, 2, 1, 2)).toBe(8);
  });
  it("maps XP to level", () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(299)).toBe(1);
    expect(levelForXp(300)).toBe(2);
    expect(levelForXp(6500)).toBe(5);
  });
});

describe("derived stats", () => {
  it("computes Antonio's starting sheet", () => {
    const d = computeDerivedStats(baseSnapshot());
    expect(d.modifiers.dex).toBe(4);
    expect(d.profBonus.value).toBe(2);
    expect(d.ac.value).toBe(14);
    expect(d.initiative.value).toBe(4);
    expect(d.speed.value).toBe(9);
    expect(d.skills.stealth.value).toBe(8); // 4 + 2*2
    expect(d.skills.acrobatics.value).toBe(6);
    expect(d.saves.dex.value).toBe(6);
    expect(d.saves.str.value).toBe(2);
    expect(d.specialSkills.hacking.value).toBe(3 + 2 + 2);
    expect(d.specialSkills.reflex.value).toBe(4 + 1 + 2);
    // Capacity is the cyberpsychosis threshold: prof × level × 5 + passive Sanity + passive Augmentation.
    expect(d.capacity.value).toBe(2 * 1 * 5 + (10 + d.specialSkills.sanity.value) + (10 + d.specialSkills.augmentation.value));
    expect(d.cyberpsychosis.max).toBe(d.capacity.value);
  });

  it("treats cyberware capacity and the cyberpsychosis threshold as one number", () => {
    const d = computeDerivedStats(
      baseSnapshot({
        cyberpsychosisPoints: 4,
        sources: [
          { id: "a", kind: "augmentation", name: "Plating", active: true, effects: [{ kind: "modifier", target: "capacity", value: 3, op: "add", label: "Chrome Tolerance" }], capacityCost: 2, occupiesCapacity: true },
        ],
      }),
    );
    const base = computeDerivedStats(baseSnapshot()).capacity.value;
    expect(d.capacity.value).toBe(base + 3);
    expect(d.capacityUsed).toBe(2);
    expect(d.cyberpsychosis).toMatchObject({ points: 4, fromCyberware: 2, current: 6, max: base + 3 });
    expect(d.cyberpsychosis.percent).toBe(Math.round((6 / (base + 3)) * 100));
  });

  it("applies flat DM adjustments per target with their own breakdown line", () => {
    const plain = computeDerivedStats(baseSnapshot());
    const d = computeDerivedStats(baseSnapshot({ adjustments: { "skill.athletics": 3, "special.hacking": -1, "attr.cha": 2, ac: 0 } }));
    expect(d.skills.athletics.value).toBe(plain.skills.athletics.value + 3);
    expect(d.skills.athletics.breakdown.find((l) => l.label === "DM adjustment")?.value).toBe(3);
    expect(d.specialSkills.hacking.value).toBe(plain.specialSkills.hacking.value - 1);
    expect(d.attributes.cha.value).toBe(plain.attributes.cha.value + 2);
    // Zero entries add nothing and no line.
    expect(d.ac.breakdown.some((l) => l.label === "DM adjustment")).toBe(false);
    // Overrides still win over adjustments.
    const o = computeDerivedStats(baseSnapshot({ adjustments: { "skill.athletics": 3 }, overrides: [{ id: "o", target: "skill.athletics", value: 11 }] }));
    expect(o.skills.athletics.value).toBe(11);
  });

  it("applies modifiers from active sources only and reports a breakdown", () => {
    const d = computeDerivedStats(
      baseSnapshot({
        sources: [
          { id: "a", kind: "augmentation", name: "Plating", active: true, effects: [{ kind: "modifier", target: "ac", value: 2, op: "add" }], capacityCost: 3, occupiesCapacity: true },
          { id: "b", kind: "augmentation", name: "Broken", active: false, effects: [{ kind: "modifier", target: "ac", value: 5, op: "add" }], capacityCost: 2, occupiesCapacity: true },
        ],
      }),
    );
    expect(d.ac.value).toBe(16);
    expect(d.capacityUsed).toBe(5);
    expect(d.ac.breakdown.map((l) => l.label)).toEqual(["Base AC", "DEX modifier", "Plating"]);
  });

  it("does not stack modifiers sharing a stack group", () => {
    const d = computeDerivedStats(
      baseSnapshot({
        sources: [
          { id: "a", kind: "item", name: "Vest", active: true, effects: [{ kind: "modifier", target: "ac", value: 2, op: "add", stackGroup: "armor" }] },
          { id: "b", kind: "item", name: "Plate", active: true, effects: [{ kind: "modifier", target: "ac", value: 3, op: "add", stackGroup: "armor" }] },
          { id: "c", kind: "item", name: "Shield", active: true, effects: [{ kind: "modifier", target: "ac", value: 1, op: "add" }] },
        ],
      }),
    );
    expect(d.ac.value).toBe(10 + 4 + 3 + 1);
    expect(d.ac.breakdown.find((l) => l.label === "Vest")?.kind).toBe("suppressed");
  });

  it("setBase replaces the base figure", () => {
    const d = computeDerivedStats(
      baseSnapshot({
        sources: [{ id: "a", kind: "item", name: "Exo", active: true, effects: [{ kind: "modifier", target: "ac", value: 13, op: "setBase" }] }],
      }),
    );
    expect(d.ac.value).toBe(13 + 4);
  });

  it("attribute modifiers cascade into skills and saves", () => {
    const d = computeDerivedStats(
      baseSnapshot({
        sources: [{ id: "a", kind: "augmentation", name: "Arms", active: true, effects: [{ kind: "modifier", target: "attr.str", value: 4, op: "add" }] }],
      }),
    );
    expect(d.attributes.str.value).toBe(18);
    expect(d.modifiers.str).toBe(4);
    expect(d.skills.athletics.value).toBe(4);
    expect(d.saves.str.value).toBe(4);
  });

  it("applies DM overrides last and keeps the original", () => {
    const d = computeDerivedStats(baseSnapshot({ overrides: [{ id: "o1", target: "ac", value: 22, reason: "Shield wall" }] }));
    expect(d.ac.value).toBe(22);
    expect(d.ac.override?.original).toBe(14);
    expect(d.ac.breakdown.at(-1)?.kind).toBe("override");
  });

  it("grants proficiency through effects", () => {
    const d = computeDerivedStats(
      baseSnapshot({
        sources: [{ id: "a", kind: "ability", name: "Ghost", active: true, effects: [{ kind: "proficiency", target: "skill.perception", level: "expertise" }] }],
      }),
    );
    expect(d.skills.perception.proficiency).toBe(2);
    expect(d.skills.perception.value).toBe(1 + 4);
  });

  it("clamps special skill rank to the campaign max", () => {
    const snap = baseSnapshot();
    snap.specialSkills.hacking = { rank: 9, proficiency: 0 };
    const d = computeDerivedStats({ ...snap, settings: { ...DEFAULT_CAMPAIGN_SETTINGS, specialMaxRank: 5 } });
    expect(d.specialSkills.hacking.rank).toBe(5);
  });
});

describe("damage application", () => {
  it("absorbs with temp HP first", () => {
    const r = applyDamage({ hpCurrent: 12, hpTemp: 5 }, 8, "physical", []);
    expect(r.absorbedByTempHp).toBe(5);
    expect(r.hpAfter).toBe(9);
    expect(r.tempAfter).toBe(0);
  });
  it("halves on resistance, doubles on vulnerability, zero on immunity", () => {
    const res = [{ damageType: "fire" as const, level: "resistance" as const, sourceName: "Coat" }];
    expect(applyDamage({ hpCurrent: 20, hpTemp: 0 }, 9, "fire", res).hpAfter).toBe(16);
    const vul = [{ damageType: "emp" as const, level: "vulnerability" as const, sourceName: "Chrome" }];
    expect(applyDamage({ hpCurrent: 20, hpTemp: 0 }, 5, "emp", vul).hpAfter).toBe(10);
    const imm = [{ damageType: "poison" as const, level: "immunity" as const, sourceName: "Filter" }];
    expect(applyDamage({ hpCurrent: 20, hpTemp: 0 }, 50, "poison", imm).hpAfter).toBe(20);
  });
  it("resistance and vulnerability cancel; DM can ignore resistance", () => {
    const both = [
      { damageType: "fire" as const, level: "resistance" as const, sourceName: "a" },
      { damageType: "fire" as const, level: "vulnerability" as const, sourceName: "b" },
    ];
    expect(applyDamage({ hpCurrent: 20, hpTemp: 0 }, 6, "fire", both).hpAfter).toBe(14);
    const res = [{ damageType: "fire" as const, level: "resistance" as const, sourceName: "a" }];
    expect(applyDamage({ hpCurrent: 20, hpTemp: 0 }, 6, "fire", res, { ignoreResistance: true }).hpAfter).toBe(14);
  });
  it("never drops below zero", () => {
    expect(applyDamage({ hpCurrent: 3, hpTemp: 0 }, 50, "physical", []).hpAfter).toBe(0);
  });
});

describe("house rules: level HP and the diet tier", () => {
  it("is worth the full hit die plus CON per level, never less than 1", () => {
    expect(hpPerLevel(8, 12)).toBe(9);
    expect(hpPerLevel(12, 14)).toBe(14);
    expect(hpPerLevel(6, 8)).toBe(5);
    expect(hpPerLevel(6, -10)).toBe(1);
  });

  it("finds the dearest plan of a kind among those on offer", () => {
    const plan = (kind: string, monthlyCost: number, visibleToPlayers = true) => ({ kind, monthlyCost, visibleToPlayers });
    const rich = plan("food", 1200);
    const balanced = plan("food", 900);
    const plans = [balanced, rich, plan("housing", 15000), plan("food", 5000, false)];
    expect(isTopPlan(rich, plans)).toBe(true);
    expect(isTopPlan(balanced, plans)).toBe(false);
    // A dearer plan added by the DM takes over once players can see it.
    expect(isTopPlan(rich, [...plans, plan("food", 2000)])).toBe(false);
  });
});

describe("feat presets", () => {
  it("are all valid feats with unique names", () => {
    for (const p of FEAT_PRESETS) expect(FeatSchema.safeParse(p).success, p.name).toBe(true);
    expect(new Set(FEAT_PRESETS.map((p) => p.name)).size).toBe(FEAT_PRESETS.length);
  });
});
