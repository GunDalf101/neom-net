/** Core game vocabulary shared by client and server. */

export const ATTRIBUTES = ["str", "dex", "con", "int", "wis", "cha"] as const;
export type AttributeKey = (typeof ATTRIBUTES)[number];

export const ATTRIBUTE_META: Record<
  AttributeKey,
  { name: string; short: string; special: SpecialSkillKey; color: string }
> = {
  str: { name: "Strength", short: "STR", special: "augmentation", color: "crimson" },
  dex: { name: "Dexterity", short: "DEX", special: "reflex", color: "amber" },
  con: { name: "Constitution", short: "CON", special: "adaptability", color: "lime" },
  int: { name: "Intelligence", short: "INT", special: "hacking", color: "cyan" },
  wis: { name: "Wisdom", short: "WIS", special: "sanity", color: "magenta" },
  cha: { name: "Charisma", short: "CHA", special: "aura", color: "violet" },
};

export const SKILLS = [
  "athletics",
  "acrobatics",
  "sleightOfHand",
  "stealth",
  "arcana",
  "history",
  "investigation",
  "nature",
  "religion",
  "animalHandling",
  "insight",
  "medicine",
  "perception",
  "survival",
  "deception",
  "intimidation",
  "performance",
  "persuasion",
] as const;
export type SkillKey = (typeof SKILLS)[number];

export const SKILL_META: Record<SkillKey, { name: string; attribute: AttributeKey }> = {
  athletics: { name: "Athletics", attribute: "str" },
  acrobatics: { name: "Acrobatics", attribute: "dex" },
  sleightOfHand: { name: "Sleight of Hand", attribute: "dex" },
  stealth: { name: "Stealth", attribute: "dex" },
  arcana: { name: "Reverse Engineering", attribute: "int" },
  history: { name: "History", attribute: "int" },
  investigation: { name: "Investigation", attribute: "int" },
  nature: { name: "Nature", attribute: "int" },
  religion: { name: "Religion", attribute: "int" },
  animalHandling: { name: "Hardware Handling", attribute: "wis" },
  insight: { name: "Insight", attribute: "wis" },
  medicine: { name: "Medicine", attribute: "wis" },
  perception: { name: "Perception", attribute: "wis" },
  survival: { name: "Survival", attribute: "wis" },
  deception: { name: "Deception", attribute: "cha" },
  intimidation: { name: "Intimidation", attribute: "cha" },
  performance: { name: "Performance", attribute: "cha" },
  persuasion: { name: "Persuasion", attribute: "cha" },
};

export const SPECIAL_SKILLS = [
  "augmentation",
  "reflex",
  "adaptability",
  "hacking",
  "sanity",
  "aura",
] as const;
export type SpecialSkillKey = (typeof SPECIAL_SKILLS)[number];

export const SPECIAL_SKILL_META: Record<
  SpecialSkillKey,
  { name: string; attribute: AttributeKey; description: string }
> = {
  augmentation: {
    name: "Augmentation",
    attribute: "str",
    description: "Physical augmentation mastery, enhanced power, and mechanical body integration.",
  },
  reflex: {
    name: "Reflex",
    attribute: "dex",
    description: "Reaction speed, reflex enhancement, and precision movement.",
  },
  adaptability: {
    name: "Adaptability",
    attribute: "con",
    description: "Physical resilience, biological adaptation, and tolerance of implants.",
  },
  hacking: {
    name: "Hacking",
    attribute: "int",
    description: "Network intrusion, cyberwarfare, and electronic systems manipulation.",
  },
  sanity: {
    name: "Sanity",
    attribute: "wis",
    description: "Psychological stability, resistance to mental strain, and perceptual control.",
  },
  aura: {
    name: "Aura",
    attribute: "cha",
    description: "Presence, social influence, intimidation, and personal magnetism.",
  },
};

export const AUGMENTATION_SLOTS = [
  "eyes",
  "brain",
  "ears",
  "mouth",
  "hands",
  "arms",
  "legs",
  "torso",
  "back",
  "feet",
] as const;
export type AugmentationSlot = (typeof AUGMENTATION_SLOTS)[number];

export const AUGMENTATION_SLOT_META: Record<AugmentationSlot, { name: string }> = {
  eyes: { name: "Eyes" },
  brain: { name: "Brain" },
  ears: { name: "Ears" },
  mouth: { name: "Mouth" },
  hands: { name: "Hands" },
  arms: { name: "Arms" },
  legs: { name: "Legs" },
  torso: { name: "Torso" },
  back: { name: "Back" },
  feet: { name: "Feet" },
};

export const EQUIPMENT_SLOTS = ["mainHand", "offHand", "armor", "accessory1", "accessory2"] as const;
export type EquipmentSlot = (typeof EQUIPMENT_SLOTS)[number];

export const ITEM_CATEGORIES = [
  "weapon",
  "armor",
  "cyberware",
  "consumable",
  "tool",
  "misc",
  "quest",
  "attachment",
  "ammo",
  "custom",
] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const RARITIES = ["common", "uncommon", "rare", "veryRare", "epic", "legendary", "artifact"] as const;
export type Rarity = (typeof RARITIES)[number];

export const RARITY_META: Record<Rarity, { name: string }> = {
  common: { name: "Common" },
  uncommon: { name: "Uncommon" },
  rare: { name: "Rare" },
  veryRare: { name: "Very Rare" },
  epic: { name: "Epic" },
  legendary: { name: "Legendary" },
  artifact: { name: "Artifact" },
};

export const DAMAGE_TYPES = [
  "physical",
  "piercing",
  "slashing",
  "bludgeoning",
  "fire",
  "cold",
  "lightning",
  "acid",
  "poison",
  "psychic",
  "thunder",
  "force",
  "radiant",
  "necrotic",
  "emp",
  "neural",
  "cyber",
] as const;
export type DamageType = (typeof DAMAGE_TYPES)[number];

export const ITEM_STATUSES = ["stored", "equipped", "installed", "damaged", "disabled"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

/** Builtin conditions. Campaigns can add custom ones. */
export const BUILTIN_CONDITIONS = [
  { key: "blinded", name: "Blinded", group: "dnd" },
  { key: "charmed", name: "Charmed", group: "dnd" },
  { key: "deafened", name: "Deafened", group: "dnd" },
  { key: "frightened", name: "Frightened", group: "dnd" },
  { key: "grappled", name: "Grappled", group: "dnd" },
  { key: "incapacitated", name: "Incapacitated", group: "dnd" },
  { key: "invisible", name: "Invisible", group: "dnd" },
  { key: "paralyzed", name: "Paralyzed", group: "dnd" },
  { key: "petrified", name: "Petrified", group: "dnd" },
  { key: "poisoned", name: "Poisoned", group: "dnd" },
  { key: "prone", name: "Prone", group: "dnd" },
  { key: "restrained", name: "Restrained", group: "dnd" },
  { key: "stunned", name: "Stunned", group: "dnd" },
  { key: "unconscious", name: "Unconscious", group: "dnd" },
  { key: "dead", name: "Dead", group: "dnd" },
  { key: "exhaustion", name: "Exhaustion", group: "dnd" },
  { key: "hacked", name: "Hacked", group: "cyber" },
  { key: "cyberwareMalfunction", name: "Cyberware Malfunction", group: "cyber" },
  { key: "mentalStrain", name: "Mental Strain", group: "cyber" },
] as const;
export type BuiltinConditionKey = (typeof BUILTIN_CONDITIONS)[number]["key"];

export const DICE_SIDES = [4, 6, 8, 10, 12, 20, 100] as const;

export const ROLL_CATEGORIES = [
  "skill",
  "save",
  "initiative",
  "attack",
  "damage",
  "healing",
  "ability",
  "custom",
  "deathSave",
] as const;
export type RollCategory = (typeof ROLL_CATEGORIES)[number];

export const ROLL_VISIBILITIES = ["public", "private", "whisper"] as const;
export type RollVisibility = (typeof ROLL_VISIBILITIES)[number];

export const AUTOMATION_MODES = ["automatic", "assisted", "manual"] as const;
export type AutomationMode = (typeof AUTOMATION_MODES)[number];

export const XP_THRESHOLDS = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000,
  195000, 225000, 265000, 305000, 355000,
] as const;

export const MAX_LEVEL = 20;

export const HIT_DIE_SIZES = [6, 8, 10, 12] as const;
export type HitDieSize = (typeof HIT_DIE_SIZES)[number];

/** 5e hit die by class. Custom or unknown classes fall back to d8. */
export const CLASS_HIT_DIE: Record<string, HitDieSize> = {
  barbarian: 12,
  fighter: 10,
  paladin: 10,
  ranger: 10,
  artificer: 8,
  bard: 8,
  cleric: 8,
  druid: 8,
  monk: 8,
  rogue: 8,
  warlock: 8,
  sorcerer: 6,
  wizard: 6,
};

/** Looks the class up by its first word, so "Rogue // Netrunner" and "Fighter (Solo)" both resolve. */
export function hitDieForClass(characterClass: string | undefined | null): HitDieSize {
  const key = (characterClass ?? "").trim().toLowerCase().split(/[^a-z]+/)[0] ?? "";
  return CLASS_HIT_DIE[key] ?? 8;
}

export const DEFAULT_SPEED_METERS = 9;
export const DEFAULT_SPECIAL_MAX_RANK = 5;

// ---------- Missions ----------
export const MISSION_KINDS = ["main", "secondary", "personal"] as const;
export type MissionKind = (typeof MISSION_KINDS)[number];
/**
 * main: the story line, offered to the whole crew, cannot be refused.
 * secondary: optional side work, each assigned player accepts or declines.
 * personal: one character's own thread, visible to that character alone, cannot be refused.
 */
export const MISSION_KIND_META: Record<MissionKind, { label: string; color: string; refusable: boolean; personal: boolean; blurb: string }> = {
  main: { label: "Main", color: "amber", refusable: false, personal: false, blurb: "The story. Assigned crew are in; no refusing." },
  secondary: { label: "Secondary", color: "cyan", refusable: true, personal: false, blurb: "Optional side work. Accept or decline." },
  personal: { label: "Personal", color: "violet", refusable: false, personal: true, blurb: "One character's own thread. Only they see it." },
};

// ---------- Shop, districts, plans ----------
export const DISTRICTS = ["dogtown", "wca", "nfc"] as const;
export type District = (typeof DISTRICTS)[number];
/** Districts from the GM handbook (housing plans belong to one). The tax is withheld from the monthly salary of whoever lives there. */
export const DISTRICT_META: Record<District, { name: string; taxPercent: number; benefits: string }> = {
  dogtown: { name: "Dogtown", taxPercent: 15, benefits: "Cheap housing, black market access" },
  wca: { name: "WCA", taxPercent: 25, benefits: "Better services and security" },
  nfc: { name: "NFC", taxPercent: 35, benefits: "Premium services and infrastructure" },
};

export const DEFAULT_SALARY = 3000;
/** Net salary after the district's withholding. */
export function netSalary(gross: number, taxPercent: number): number {
  return Math.round(gross * (1 - taxPercent / 100));
}

export const PLAN_KINDS = ["housing", "food", "transport", "connectivity", "antivirus"] as const;
export type PlanKind = (typeof PLAN_KINDS)[number];
/**
 * `required` kinds are not optional: a character always holds one. Players switch between plans but cannot drop to
 * none, and when the month turns a character without one is enrolled in the cheapest plan of that kind.
 */
export const PLAN_KIND_META: Record<PlanKind, { label: string; icon: string; color: string; blurb: string; required: boolean }> = {
  housing: { label: "Housing", icon: "home", color: "amber", blurb: "Where you sleep between runs.", required: true },
  food: { label: "Food", icon: "utensils", color: "lime", blurb: "Eat badly and it shows on the sheet.", required: true },
  transport: { label: "Transport", icon: "car", color: "cyan", blurb: "Vehicles are bought once, then insured and fuelled monthly.", required: true },
  connectivity: { label: "Connectivity", icon: "wifi", color: "violet", blurb: "Better uplink, better Hacking.", required: true },
  antivirus: { label: "Antivirus", icon: "shield-check", color: "magenta", blurb: "ICE between you and the next netrunner. Optional.", required: false },
};
/** What a sponsored plan actually costs per month after the DM's discount (100 = free). */
export function planDue(monthlyCost: number, discountPercent: number): number {
  return Math.max(0, Math.round(monthlyCost * (100 - Math.min(100, Math.max(0, discountPercent))) / 100));
}
/** Holders of the campaign's dearest food plan get a random attribute raised by this much, rolled when a session starts. */
export const DIET_BONUS = 2;
/** True when no plan of that kind on offer to players costs more per month. Discounts do not change a plan's tier. */
export function isTopPlan(plan: { kind: string; monthlyCost: number }, plans: readonly { kind: string; monthlyCost: number; visibleToPlayers: boolean }[]): boolean {
  return plans.every((p) => p.kind !== plan.kind || !p.visibleToPlayers || p.monthlyCost <= plan.monthlyCost);
}
export const REQUIRED_PLAN_KINDS = PLAN_KINDS.filter((k) => PLAN_KIND_META[k].required);

/** The plan a character is enrolled in by default for a required kind: cheapest monthly cost, no purchase price if possible. */
export function defaultPlanFor<T extends { kind: PlanKind; monthlyCost: number; purchasePrice: number; visibleToPlayers: boolean }>(kind: PlanKind, plans: readonly T[]): T | null {
  const pool = plans.filter((p) => p.kind === kind && p.visibleToPlayers);
  const free = pool.filter((p) => p.purchasePrice === 0);
  const pick = (free.length ? free : pool).sort((a, b) => a.monthlyCost - b.monthlyCost || a.purchasePrice - b.purchasePrice)[0];
  return pick ?? null;
}

/**
 * Monthly upkeep of one item instance. The DM can set `maintenance` on any definition; left blank, installed
 * cyberware costs the handbook rate for its rarity and everything else costs nothing.
 */
export function itemUpkeep(def: { category: string; rarity: string; maintenance: number | null }, installed: boolean): number {
  if (def.maintenance !== null && def.maintenance !== undefined) {
    return def.category === "cyberware" && !installed ? 0 : def.maintenance;
  }
  if (def.category === "cyberware") return installed ? (CYBERWARE_MAINTENANCE[def.rarity as Rarity] ?? 0) : 0;
  return 0;
}

/** Monthly upkeep per installed cyberware, by rarity (GM economy handbook). */
export const CYBERWARE_MAINTENANCE: Record<Rarity, number> = { common: 25, uncommon: 100, rare: 250, veryRare: 500, epic: 750, legendary: 1000, artifact: 2000 };

/** Permanent cyberpsychosis strain of a normal augment by tier (DM's table). A Shimmer fusion costs double. */
export const AUGMENT_STRAIN: Record<Rarity, number> = { common: 5, uncommon: 10, rare: 20, veryRare: 35, epic: 50, legendary: 75, artifact: 100 };
export function augmentStrain(rarity: Rarity, shimmer = false): number {
  return AUGMENT_STRAIN[rarity] * (shimmer ? 2 : 1);
}

// ---------- Encyclopedia ----------
export const ENCYCLOPEDIA_KINDS = ["npc", "location", "item", "lore"] as const;
export type EncyclopediaKind = (typeof ENCYCLOPEDIA_KINDS)[number];
export const ENCYCLOPEDIA_KIND_META: Record<EncyclopediaKind, { label: string; singular: string; icon: string; color: string }> = {
  npc: { label: "NPCs", singular: "NPC", icon: "user-round", color: "magenta" },
  location: { label: "Locations", singular: "location", icon: "map-pin", color: "cyan" },
  item: { label: "Items", singular: "item", icon: "package", color: "violet" },
  lore: { label: "Lore", singular: "lore entry", icon: "scroll", color: "amber" },
};

// ---------- City maps ----------
export const MAP_LOCATION_KINDS = ["district", "territory", "landmark", "transit", "industrial", "market", "entertainment", "residential", "danger", "exit"] as const;
export type MapLocationKind = (typeof MAP_LOCATION_KINDS)[number];
export const MAP_LOCATION_KIND_META: Record<MapLocationKind, { label: string; icon: string; color: string }> = {
  district: { label: "District", icon: "map", color: "cyan" },
  territory: { label: "Gang territory", icon: "flag", color: "crimson" },
  landmark: { label: "Landmark", icon: "map-pin", color: "amber" },
  transit: { label: "Transit", icon: "train-front", color: "blue" },
  industrial: { label: "Industrial site", icon: "factory", color: "muted" },
  market: { label: "Market / trade", icon: "shopping-cart", color: "lime" },
  entertainment: { label: "Entertainment", icon: "martini", color: "magenta" },
  residential: { label: "Residential", icon: "building-2", color: "violet" },
  danger: { label: "Danger zone", icon: "radiation", color: "crimson" },
  exit: { label: "Way out", icon: "arrow-right-left", color: "ok" },
};

/** Theme colours a gang territory can be drawn in. */
export const MAP_TERRITORY_COLORS = ["crimson", "magenta", "violet", "amber", "blue", "lime", "cyan", "ok", "muted"] as const;
export type MapTerritoryColor = (typeof MAP_TERRITORY_COLORS)[number];

// ---------- Reputation ----------
export const REPUTATION_MIN = -100;
export const REPUTATION_MAX = 100;

export interface DefaultFaction {
  key: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  isCity: boolean;
}

/** Installed into every campaign the first time factions are requested; the DM can edit or remove them. */
export const DEFAULT_FACTIONS: readonly DefaultFaction[] = [
  { key: "neonCity", name: "Neon City", description: "The city itself: law, corps, media and the street's opinion of you.", color: "cyan", icon: "building-2", isCity: true },
  { key: "sandBrokers", name: "Sand Brokers", description: "Information and smuggling brokers of the dust tiers. Everything has a price, including silence.", color: "amber", icon: "hourglass", isCity: false },
  { key: "metalWings", name: "Metal Wings", description: "Airborne couriers and mercenaries. Fast, loyal to contracts, allergic to betrayal.", color: "blue", icon: "feather", isCity: false },
  { key: "shimmerBloods", name: "Shimmer Bloods", description: "Bio-mod street gang. Chrome is for cowards; they grow their weapons.", color: "crimson", icon: "droplets", isCity: false },
  { key: "ms1337", name: "MS 1337", description: "Netrunner collective. If it has a signal, they already own a copy.", color: "lime", icon: "terminal", isCity: false },
  { key: "chromaticDragons", name: "Chromatic Dragons", description: "Heavy-chrome enforcers with a flair for colour-coded violence.", color: "violet", icon: "flame", isCity: false },
  { key: "vvz", name: "VVZ", description: "A syndicate nobody can spell out. Their favours come due at the worst moment.", color: "magenta", icon: "radio", isCity: false },
  { key: "dogtown", name: "Dogtown", description: "The walled district that runs itself: cheap rooms, black markets and a militia that remembers faces.", color: "amber", icon: "dog", isCity: false },
];
/** Defaults added after campaigns were already seeded: installed once each (marker event), so a DM who deletes them is not fought. */
export const LATE_DEFAULT_FACTION_KEYS: readonly string[] = ["dogtown"];

export type ReputationTier = "hunted" | "hostile" | "unfriendly" | "neutral" | "friendly" | "allied" | "family";

/** Seven bands across −100..+100 so the number has a meaning at the table. */
export function reputationTier(value: number): ReputationTier {
  if (value <= -85) return "hunted";
  if (value <= -50) return "hostile";
  if (value <= -15) return "unfriendly";
  if (value < 15) return "neutral";
  if (value < 50) return "friendly";
  if (value < 85) return "allied";
  return "family";
}

export const REPUTATION_TIER_META: Record<ReputationTier, { label: string; hint: string }> = {
  hunted: { label: "Hunted", hint: "Shoot on sight; bounties posted." },
  hostile: { label: "Hostile", hint: "Attacked when convenient; no dealings." },
  unfriendly: { label: "Unfriendly", hint: "Watched, overcharged, doors close." },
  neutral: { label: "Neutral", hint: "Just another face." },
  friendly: { label: "Friendly", hint: "Discounts, tips, a warning now and then." },
  allied: { label: "Allied", hint: "Backup, safehouses, favours owed both ways." },
  family: { label: "Family", hint: "Their fight is your fight." },
};

// ---------- Crew visibility ----------

/** Coarse health band shown to other players instead of exact hit points. */
export function crewHealth(hpCurrent: number, hpMax: number): "healthy" | "wounded" | "critical" | "down" {
  if (hpCurrent <= 0) return "down";
  const ratio = hpMax > 0 ? hpCurrent / hpMax : 1;
  if (ratio <= 0.25) return "critical";
  if (ratio <= 0.6) return "wounded";
  return "healthy";
}

export const CREW_HEALTH_META: Record<"healthy" | "wounded" | "critical" | "down", { label: string; color: string }> = {
  healthy: { label: "Healthy", color: "ok" },
  wounded: { label: "Wounded", color: "amber" },
  critical: { label: "Critical", color: "crimson" },
  down: { label: "Down", color: "muted" },
};

// ---------- Netrunner shards (hacks) ----------
/** Highest RAM slot in the Neon City hacking rules: 1 RAM = one slot level. */
export const SHARD_MAX_LEVEL = 5;
/** Presentation of a shard's primary category (the part before any " / "). Categories are free text, so unknown ones fall back. */
export const SHARD_CATEGORY_META: Record<string, { label: string; icon: string; color: string }> = {
  covert: { label: "Covert", icon: "eye-off", color: "blue" },
  control: { label: "Control", icon: "joystick", color: "amber" },
  combat: { label: "Combat", icon: "zap", color: "crimson" },
  illusion: { label: "Illusion", icon: "ghost", color: "violet" },
  ultimate: { label: "Ultimate", icon: "skull", color: "magenta" },
  "social engineering": { label: "Social Engineering", icon: "megaphone", color: "lime" },
  "ripperdoc procedure": { label: "Ripperdoc", icon: "syringe", color: "ok" },
  support: { label: "Support", icon: "shield", color: "cyan" },
};
export function shardCategory(category: string): { key: string; label: string; icon: string; color: string } {
  const primary = (category.split("/")[0] ?? "").trim();
  const key = primary.toLowerCase();
  return { key, ...(SHARD_CATEGORY_META[key] ?? { label: primary || "Other", icon: "binary", color: "cyan" }) };
}
/** True when anyone may learn the shard (no class named in the Class / Access column). */
export const shardOpenAccess = (access: string) => access.trim() === "" || access.trim().toUpperCase() === "ALL";

/** 5e full-caster spell slots by character level (index 0 = level 1). RAM level = spell level; only the first SHARD_MAX_LEVEL levels exist here. */
export const FULL_CASTER_SLOTS: readonly (readonly number[])[] = [
  [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1],
];
export type ShardSlots = Record<string, number>;
/** Slots a full caster of this character level has, keyed by RAM level. */
export function casterSlots(level: number): ShardSlots {
  const row = FULL_CASTER_SLOTS[Math.max(1, Math.min(20, level)) - 1] ?? [];
  return Object.fromEntries(row.slice(0, SHARD_MAX_LEVEL).map((n, i) => [String(i + 1), n]));
}
/** RAM pool the slots convert to: every slot is worth its level (one L1 and one L2 slot = 3 RAM), spent freely. */
export function ramPool(slots: ShardSlots): number {
  return Object.entries(slots).reduce((sum, [level, n]) => sum + Number(level) * Math.max(0, n), 0);
}
