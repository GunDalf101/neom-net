import { z } from "zod";
import {
  ATTRIBUTES,
  AUGMENTATION_SLOTS,
  AUTOMATION_MODES,
  DAMAGE_TYPES,
  ENCYCLOPEDIA_KINDS,
  EQUIPMENT_SLOTS,
  ITEM_CATEGORIES,
  MISSION_KINDS,
  PLAN_KINDS,
  DISTRICTS,
  MAP_LOCATION_KINDS,
  MAP_TERRITORY_COLORS,
  SHARD_MAX_LEVEL,
  RARITIES,
  ROLL_CATEGORIES,
  ROLL_VISIBILITIES,
  SKILLS,
  SPECIAL_SKILLS,
} from "../constants.js";
import {
  InstantEffectListSchema,
  PassiveEffectListSchema,
  RequirementListSchema,
  RollTargetSchema,
  StatTargetSchema,
} from "../rules/effects.js";
import { RuleGraphSchema } from "../rules/graph.js";

// ---------- Auth ----------
export const PASSWORD_MIN_LENGTH = 10;
/** The usual suspects; a real breach list would be overkill for a private table. */
const COMMON_PASSWORDS = new Set(["password", "password1", "password12", "password123", "1234567890", "qwertyuiop", "iloveyou12", "letmein123", "admin12345", "neomnet123"]);

export const RegisterSchema = z.object({
  email: z.string().email().max(200),
  /** Handle shown to other players. Optional: defaults to the email's local part. */
  username: z
    .string()
    .trim()
    .max(32)
    .regex(/^[a-zA-Z0-9_\-.]*$/, "Handle may only contain letters, numbers, _ - . (no @)")
    .optional(),
  password: z.string().min(PASSWORD_MIN_LENGTH, `Passphrase must be at least ${PASSWORD_MIN_LENGTH} characters`).max(200),
}).superRefine((v, ctx) => {
  const local = v.email.split("@")[0]?.toLowerCase() ?? "";
  const pw = v.password.toLowerCase();
  if ((local.length >= 4 && pw === local) || (v.username && v.username.length >= 4 && pw === v.username.toLowerCase())) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["password"], message: "Passphrase must not be your email or handle" });
  }
  if (COMMON_PASSWORDS.has(pw)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["password"], message: "That passphrase is far too common" });
});
export const LoginSchema = z.object({
  identifier: z.string().min(1).max(200),
  password: z.string().min(1).max(200),
});

// ---------- Campaigns ----------
export const CampaignSettingsSchema = z.object({
  specialMaxRank: z.number().int().min(1).max(20),
  specialExpertiseEnabled: z.boolean(),
  nat20AutoSuccess: z.boolean(),
  baseSpeed: z.number().int().min(0).max(100),
  proficiencyTable: z.array(z.number().int().min(0).max(20)).length(20).optional(),
  playersReadOnly: z.boolean(),
  playersManageInventory: z.boolean(),
  playersManagePortrait: z.boolean(),
  playersEditAttributes: z.boolean(),
  playersInstallCyberware: z.boolean(),
  playersLevelUp: z.boolean(),
  defaultAutomationMode: z.enum(AUTOMATION_MODES),
  tempHpStacks: z.boolean(),
  sellRatePercent: z.number().int().min(0).max(100),
});
export const CreateCampaignSchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().max(2000).default(""),
});
export const UpdateCampaignSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  description: z.string().max(2000).optional(),
  settings: CampaignSettingsSchema.partial().optional(),
});
export const JoinCampaignSchema = z.object({ inviteCode: z.string().min(4).max(32) });

// ---------- Characters ----------
const Prof = z.union([z.literal(0), z.literal(1), z.literal(2)]);
export const AttributesSchema = z.object(
  Object.fromEntries(ATTRIBUTES.map((a) => [a, z.number().int().min(1).max(30)])) as Record<
    (typeof ATTRIBUTES)[number],
    z.ZodNumber
  >,
);
export const SaveProficienciesSchema = z.object(
  Object.fromEntries(ATTRIBUTES.map((a) => [a, z.boolean()])) as Record<(typeof ATTRIBUTES)[number], z.ZodBoolean>,
);
export const SkillsSchema = z.object(
  Object.fromEntries(SKILLS.map((s) => [s, Prof])) as Record<(typeof SKILLS)[number], typeof Prof>,
);
const SpecialEntry = z.object({ rank: z.number().int().min(0).max(20), proficiency: Prof });
export const SpecialSkillsSchema = z.object(
  Object.fromEntries(SPECIAL_SKILLS.map((s) => [s, SpecialEntry])) as Record<
    (typeof SPECIAL_SKILLS)[number],
    typeof SpecialEntry
  >,
);

const PortraitSchema = z
  .string()
  .max(1_500_000)
  .refine((v) => v === "" || v.startsWith("data:image/") || /^https?:\/\//.test(v), "Portrait must be an image data URL or http(s) URL")
  .nullable();

export const CharacterIdentitySchema = z.object({
  name: z.string().min(1).max(60),
  species: z.string().max(40),
  characterClass: z.string().max(40),
  subclass: z.string().max(40),
  faction: z.string().max(60),
  alignment: z.string().max(40),
  background: z.string().max(60),
  biography: z.string().max(5000),
  portraitUrl: PortraitSchema,
});

export const CreateCharacterSchema = CharacterIdentitySchema.partial().extend({
  name: z.string().min(1).max(60),
  campaignId: z.string().min(1),
  level: z.number().int().min(1).max(20).optional(),
  attributes: AttributesSchema.optional(),
  hpMaxBase: z.number().int().min(1).max(999).optional(),
  hitDieSize: z.union([z.literal(6), z.literal(8), z.literal(10), z.literal(12)]).optional(),
});

/**
 * A custom counter on one sheet: a class or subclass resource the app has no model for (a propaganda bard's
 * followers, ki, favours owed). Milestones switch passive effects on once the value reaches `at`.
 */
export const TrackerSchema = z.object({
  id: z.string().min(1).max(40).optional(),
  name: z.string().trim().min(1).max(40),
  icon: z.string().max(40).default("hash"),
  color: z.string().max(20).default("cyan"),
  value: z.number().int().min(0).max(1_000_000_000).default(0),
  /** null = no ceiling (a follower count); a number makes it a pool (3 / 5). */
  max: z.number().int().min(1).max(1_000_000_000).nullable().default(null),
  /** May the owner change it, or only the DM? */
  playerEditable: z.boolean().default(false),
  /** Pools refill on a rest (to `max`, or to 0 without one). */
  resetOn: z.enum(["never", "short", "long"]).default("never"),
  note: z.string().max(200).default(""),
  milestones: z.array(z.object({ at: z.number().int().min(1).max(1_000_000_000), label: z.string().trim().max(60).default(""), effects: PassiveEffectListSchema.default([]) })).max(12).default([]),
});
export const TrackerChangeSchema = z
  .object({ delta: z.number().int().min(-1_000_000_000).max(1_000_000_000).optional(), value: z.number().int().min(0).max(1_000_000_000).optional(), reason: z.string().max(200).default("") })
  .refine((v) => v.delta !== undefined || v.value !== undefined, { message: "delta or value is required" });
/**
 * A feat on one sheet. The text is the owner's to write; what changes numbers (`effects`, `hpPerLevel`) needs the
 * same right as editing attributes. `hpPerLevel` is max HP times the character's level (Tough).
 */
export const FeatSchema = z.object({
  id: z.string().min(1).max(40).optional(),
  name: z.string().trim().min(1).max(60),
  icon: z.string().max(40).default("award"),
  /** Level it was taken at, for the record. */
  level: z.number().int().min(1).max(20).nullable().default(null),
  description: z.string().trim().max(1500).default(""),
  hpPerLevel: z.number().int().min(0).max(10).default(0),
  effects: PassiveEffectListSchema.default([]),
});
/** Slots per RAM level: {"1": 4, "2": 2}. */
export const ShardSlotsSchema = z.record(z.string().regex(/^[1-5]$/), z.number().int().min(0).max(20));
export const UpdateCharacterSchema = CharacterIdentitySchema.partial().extend({
  level: z.number().int().min(1).max(20).optional(),
  xp: z.number().int().min(0).max(10_000_000).optional(),
  attributes: AttributesSchema.optional(),
  saveProficiencies: SaveProficienciesSchema.partial().optional(),
  skills: SkillsSchema.partial().optional(),
  specialSkills: SpecialSkillsSchema.partial().optional(),
  hpMaxBase: z.number().int().min(1).max(999).optional(),
  baseSpeed: z.number().int().min(0).max(100).nullable().optional(),
  hitDieSize: z.union([z.literal(6), z.literal(8), z.literal(10), z.literal(12)]).optional(),
  /** DM only: unarmored base AC and a flat adjustment. */
  acBase: z.number().int().min(0).max(30).optional(),
  acBonus: z.number().int().min(-20).max(20).optional(),
  /** DM only: cyberpsychosis points (cyberware load is added automatically). */
  cyberpsychosis: z.number().int().min(0).max(999).optional(),
  /** Inspiration stacks: a counter, not a flag. */
  inspiration: z.number().int().min(0).max(99).optional(),
  /** DM only: flat adjustments per stat target, merged key by key; 0 removes the entry. */
  adjustments: z.record(StatTargetSchema, z.number().int().min(-50).max(50)).optional(),
  /** DM only: abilities granted directly to the character (replaces the whole list). */
  abilityIds: z.array(z.string().min(1)).max(50).optional(),
  /** DM only: monthly salary in kamas, taxed by district when the month turns. */
  salary: z.number().int().min(0).max(1_000_000).optional(),
  /** DM only: whether this character casts netrunner shards, their RAM slots per level (5e spell slots) and the shards they know. */
  isNetrunner: z.boolean().optional(),
  shardSlots: ShardSlotsSchema.optional(),
  /** RAM spent since the last long rest (DM: 0 refills the pool). */
  ramUsed: z.number().int().min(0).max(1000).optional(),
  shardIds: z.array(z.string().min(1)).max(300).optional(),
  /** DM only: the custom trackers on this sheet (replaces the whole list; ids are kept, new ones are assigned). */
  trackers: z.array(TrackerSchema).max(12).optional(),
  /** Feats on this sheet (replaces the whole list; ids are kept, new ones are assigned). */
  feats: z.array(FeatSchema).max(30).optional(),
  /** DM only: set the savings account outright (players move money with the savings transfer). */
  savings: z.number().int().min(0).max(100_000_000).optional(),
  credits: z.number().int().min(0).max(100_000_000).optional(),
  progressionPoints: z.number().int().min(0).max(10_000).optional(),
  /** Optimistic concurrency: reject if the server version differs. */
  expectedVersion: z.number().int().optional(),
});

export const HpActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("damage"),
    amount: z.number().int().min(0).max(10_000),
    damageType: z.enum(DAMAGE_TYPES).default("physical"),
    ignoreResistance: z.boolean().default(false),
    note: z.string().max(200).optional(),
  }),
  z.object({ action: z.literal("heal"), amount: z.number().int().min(0).max(10_000), note: z.string().max(200).optional() }),
  z.object({ action: z.literal("setCurrent"), value: z.number().int().min(0).max(9999) }),
  z.object({ action: z.literal("setMax"), value: z.number().int().min(1).max(999) }),
  z.object({ action: z.literal("addTemp"), amount: z.number().int().min(1).max(999) }),
  z.object({ action: z.literal("clearTemp") }),
  z.object({ action: z.literal("deathSave"), result: z.enum(["success", "failure", "reset"]) }),
  z.object({ action: z.literal("hitDice"), op: z.enum(["spend", "restore", "restoreAll"]), count: z.number().int().min(1).max(20).default(1) }),
  z.object({ action: z.literal("rest"), kind: z.enum(["short", "long"]) }),
]);
export type HpAction = z.infer<typeof HpActionSchema>;
/** What clients send (defaults may be omitted). */
export type HpActionInput = z.input<typeof HpActionSchema>;

export const ApplyConditionSchema = z.object({
  conditionKey: z.string().min(1).max(60),
  durationTurns: z.number().int().min(1).max(1000).nullable().optional(),
  level: z.number().int().min(1).max(10).optional(),
  note: z.string().max(200).optional(),
});

export const ConditionDefinitionInputSchema = z.object({
  key: z.string().min(2).max(40).regex(/^[a-zA-Z][a-zA-Z0-9_]*$/, "camelCase key"),
  name: z.string().min(1).max(60),
  description: z.string().max(1000).default(""),
  color: z.string().max(20).default("crimson"),
  effects: PassiveEffectListSchema.default([]),
  ruleIds: z.array(z.string()).max(10).default([]),
});

// ---------- Dice ----------
export const RollRequestSchema = z.object({
  characterId: z.string().optional(),
  expression: z.string().min(1).max(60).optional(),
  /** For skill/save/initiative rolls the server computes the modifier itself. */
  target: RollTargetSchema.optional(),
  category: z.enum(ROLL_CATEGORIES).default("custom"),
  label: z.string().max(80).optional(),
  mode: z.enum(["normal", "advantage", "disadvantage"]).default("normal"),
  visibility: z.enum(ROLL_VISIBILITIES).default("public"),
  /** Optional extra flat modifier (situational). */
  bonus: z.number().int().min(-50).max(50).default(0),
  rollRequestId: z.string().optional(),
});

// ---------- Items ----------
export const ItemDefinitionInputSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(3000).default(""),
  icon: z.string().max(40).default("box"),
  imageUrl: PortraitSchema.optional(),
  category: z.enum(ITEM_CATEGORIES),
  rarity: z.enum(RARITIES).default("common"),
  price: z.number().int().min(0).max(100_000_000).default(0),
  weight: z.number().min(0).max(10_000).default(0),
  requirements: RequirementListSchema.default([]),
  effects: PassiveEffectListSchema.default([]),
  /** Instant effects applied when a consumable is used. */
  useEffects: InstantEffectListSchema.default([]),
  augmentationSlot: z.enum(AUGMENTATION_SLOTS).nullable().default(null),
  equipmentSlot: z.enum(EQUIPMENT_SLOTS).nullable().default(null),
  capacityCost: z.number().int().min(0).max(50).default(0),
  stackable: z.boolean().default(false),
  maxCharges: z.number().int().min(0).max(999).nullable().default(null),
  damage: z.string().max(40).nullable().default(null),
  damageType: z.enum(DAMAGE_TYPES).nullable().default(null),
  ruleIds: z.array(z.string()).max(10).default([]),
  tags: z.array(z.string().max(30)).max(10).default([]),
  visibleToPlayers: z.boolean().default(true),
  /** Structured catalog data shown on cards (weapon class, magazine, strain…); free-form, not interpreted by the engine. */
  meta: z.record(z.unknown()).default({}),
  /** Listed in the shop; `stock` null = unlimited. */
  forSale: z.boolean().default(false),
  stock: z.number().int().min(0).max(9999).nullable().default(null),
  /** Monthly upkeep billed with the plans; null = default (cyberware by rarity while installed, else 0). */
  maintenance: z.number().int().min(0).max(1_000_000).nullable().default(null),
});

// ---------- Shop & plans ----------
export const ShopBuySchema = z.object({
  characterId: z.string().min(1),
  definitionId: z.string().min(1),
  quantity: z.number().int().min(1).max(99).default(1),
});
export const PlanDefinitionInputSchema = z.object({
  kind: z.enum(PLAN_KINDS),
  name: z.string().min(1).max(80),
  description: z.string().max(1000).default(""),
  district: z.enum(DISTRICTS).nullable().default(null),
  monthlyCost: z.number().int().min(0).max(1_000_000).default(0),
  purchasePrice: z.number().int().min(0).max(100_000_000).default(0),
  effects: PassiveEffectListSchema.default([]),
  visibleToPlayers: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
});
export const PlanSubscribeSchema = z.object({
  characterId: z.string().min(1),
  planId: z.string().min(1),
  /** DM only: sponsorship applied as the plan is taken (also knocks the same share off the purchase price). */
  discountPercent: z.number().int().min(0).max(100).optional(),
  sponsor: z.string().trim().max(60).nullable().optional(),
});
/** DM sponsors (or stops sponsoring) a plan the character already holds. */
export const PlanSponsorSchema = z.object({ characterId: z.string().min(1), planId: z.string().min(1), discountPercent: z.number().int().min(0).max(100), sponsor: z.string().trim().max(60).nullable().default(null) });
/** DM turns the month for everyone, or pays one character's month with `characterId`. */
export const BillMonthSchema = z.object({ characterId: z.string().min(1).optional() });

/** Netrunner shard definition (DM). */
export const ShardInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  /** Free text, e.g. "Control / Combat"; the part before the slash groups and colours it. */
  category: z.string().trim().min(1).max(60).default("Combat"),
  /** Class / Access column: "ALL" or the class it is exclusive to. */
  access: z.string().trim().max(60).default("ALL"),
  /** Shard level = base RAM cost = the lowest slot that runs it (0 = no slot). */
  ramCost: z.number().int().min(0).max(SHARD_MAX_LEVEL).default(1),
  effect: z.string().trim().max(1200).default(""),
  price: z.number().int().min(0).max(100_000_000).default(0),
  /** Loot drop chance in percent (DM reference). */
  dropChance: z.number().min(0).max(100).default(0),
  /** Highest slot it can be run from. */
  maxSlot: z.number().int().min(1).max(SHARD_MAX_LEVEL).default(SHARD_MAX_LEVEL),
  /** What the shard does when run from a higher slot, keyed by slot level. */
  upcasts: z.record(z.string().regex(/^[2-5]$/), z.string().trim().max(600)).default({}),
  notes: z.string().max(2000).default(""),
  visibleToPlayers: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(9999).default(0),
});
/** `slotLevel` upcasts: run the shard at a higher level, for that much RAM. Omitted = its base level. */
export const ShardCastSchema = z.object({ shardId: z.string().min(1), slotLevel: z.number().int().min(1).max(SHARD_MAX_LEVEL).optional(), note: z.string().max(200).default("") });
/** DM: a clickable location on a city map. `x` / `y` are percentages of the image, so pins survive any screen size. */
export const MapLocationInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  kind: z.enum(MAP_LOCATION_KINDS).default("landmark"),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  /** Short line under the name ("Underground fights · Betting"). */
  summary: z.string().trim().max(160).default(""),
  /** Who runs it (free text, usually a gang). */
  controlledBy: z.string().trim().max(80).default(""),
  description: z.string().max(4000).default(""),
  visibleToPlayers: z.boolean().default(true),
  /** Travel: clicking through opens this other map (a bridge, a gate). */
  linkMapId: z.string().min(1).nullable().default(null),
  /** Encyclopedia entries (NPCs, lore…) and missions tied to this place. */
  entryIds: z.array(z.string().min(1)).max(40).default([]),
  missionIds: z.array(z.string().min(1)).max(40).default([]),
});
const MapPointSchema = z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) });
/** DM: a zone drawn on a map (gang turf). `points` are the corners, in percent of the image. */
export const MapTerritoryInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  color: z.enum(MAP_TERRITORY_COLORS).default("crimson"),
  points: z.array(z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)])).min(3).max(80),
  /** Share of the district it controls, if the DM tracks it. */
  controlPercent: z.number().min(0).max(100).nullable().default(null),
  summary: z.string().trim().max(160).default(""),
  description: z.string().max(4000).default(""),
  visibleToPlayers: z.boolean().default(true),
});
/** DM: where the crew is. Null takes the marker off the map. */
export const MapPartySchema = z.object({ position: MapPointSchema.nullable() });
/** Anyone at the table: flash a spot on the map for everybody. */
export const MapPingSchema = MapPointSchema;
/** A player's private note on a location; empty removes it. */
export const MapNoteSchema = z.object({ body: z.string().max(2000) });
export const MapInputSchema = z.object({ name: z.string().trim().min(1).max(80), subtitle: z.string().trim().max(160).default(""), description: z.string().max(2000).default(""), visibleToPlayers: z.boolean().default(true) });
/** DM shop management: the same shelf change for many item definitions at once. */
export const ItemBulkSchema = z
  .object({
    ids: z.array(z.string().min(1)).min(1).max(500),
    patch: z
      .object({
        forSale: z.boolean().optional(),
        visibleToPlayers: z.boolean().optional(),
        stock: z.number().int().min(0).max(9999).nullable().optional(),
        maintenance: z.number().int().min(0).max(1_000_000).nullable().optional(),
        price: z.number().int().min(0).max(100_000_000).optional(),
      })
      .default({}),
    /** Multiply each price: +10 = 10% dearer, −25 = a quarter off. Applied after `patch.price`. */
    pricePercent: z.number().int().min(-90).max(500).optional(),
  })
  .refine((v) => Object.keys(v.patch).length > 0 || v.pricePercent !== undefined, { message: "Nothing to change" });
export const GrantItemSchema = z.object({
  characterId: z.string().min(1),
  definitionId: z.string().min(1),
  quantity: z.number().int().min(1).max(999).default(1),
  note: z.string().max(200).optional(),
});

export const ItemActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("equip"), slot: z.enum(EQUIPMENT_SLOTS).optional() }),
  z.object({ action: z.literal("unequip") }),
  z.object({ action: z.literal("install"), slot: z.enum(AUGMENTATION_SLOTS).optional(), replace: z.boolean().default(false) }),
  z.object({ action: z.literal("uninstall") }),
  z.object({ action: z.literal("use"), quantity: z.number().int().min(1).max(99).default(1) }),
  z.object({ action: z.literal("drop"), quantity: z.number().int().min(1).max(999).optional() }),
  /** Sell to the shop at the campaign's sell rate (default half the listed price). */
  z.object({ action: z.literal("sell"), quantity: z.number().int().min(1).max(999).optional() }),
  z.object({ action: z.literal("setQuantity"), quantity: z.number().int().min(0).max(9999) }),
  z.object({ action: z.literal("setStatus"), status: z.enum(["installed", "damaged", "disabled"]) }),
  z.object({ action: z.literal("setCharges"), charges: z.number().int().min(0).max(999) }),
  z.object({ action: z.literal("rename"), customName: z.string().max(80).nullable() }),
  z.object({ action: z.literal("move"), container: z.string().max(40) }),
]);
export type ItemAction = z.infer<typeof ItemActionSchema>;
export type ItemActionInput = z.input<typeof ItemActionSchema>;

// ---------- Rules ----------
export const RuleDefinitionInputSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(2000).default(""),
  automationMode: z.enum(AUTOMATION_MODES).nullable().default(null),
  enabled: z.boolean().default(true),
  /** campaign = applies to every character; attached = only when linked from an item/condition/node. */
  scope: z.enum(["campaign", "attached"]).default("campaign"),
  graph: RuleGraphSchema,
});

export const SimulateRuleSchema = z.object({
  graph: RuleGraphSchema,
  characterId: z.string().optional(),
  event: z.object({
    type: z.string(),
    damage: z.object({ amount: z.number().int(), damageType: z.enum(DAMAGE_TYPES) }).optional(),
    healing: z.number().int().optional(),
    hp: z.object({ before: z.number().int(), after: z.number().int(), max: z.number().int() }).optional(),
    definitionId: z.string().optional(),
    slot: z.enum(AUGMENTATION_SLOTS).optional(),
    conditionKey: z.string().optional(),
    abilityId: z.string().optional(),
    rollTarget: z.string().optional(),
  }),
  stateOverrides: z
    .object({
      hpCurrent: z.number().int().optional(),
      hpMax: z.number().int().optional(),
      conditions: z.array(z.string()).optional(),
    })
    .optional(),
});

// ---------- DM actions ----------
export const OverrideInputSchema = z.object({
  characterId: z.string().min(1),
  target: StatTargetSchema,
  value: z.number().int().min(-999).max(999),
  reason: z.string().max(200).optional(),
  durationTurns: z.number().int().min(1).max(1000).nullable().optional(),
});

export const DmGrantSchema = z.object({
  characterId: z.string().min(1),
  resource: z.enum(["xp", "progressionPoints", "credits", "savings", "inspiration"]),
  amount: z.number().int().min(-1_000_000).max(1_000_000),
  note: z.string().max(200).optional(),
});

export const DmMessageSchema = z.object({
  characterId: z.string().optional(),
  userId: z.string().optional(),
  /** Several recipients at once (DM → players). Combined with userId / characterId; duplicates collapse. */
  userIds: z.array(z.string().min(1)).max(50).optional(),
  message: z.string().min(1).max(2000),
  kind: z.enum(["whisper", "reveal", "broadcast"]).default("whisper"),
});
export const MarkMessagesReadSchema = z.object({ ids: z.array(z.string().min(1)).max(200).optional() });

export const RollRequestCreateSchema = z.object({
  characterId: z.string().min(1),
  target: RollTargetSchema.optional(),
  expression: z.string().max(60).optional(),
  label: z.string().min(1).max(80),
  dc: z.number().int().min(1).max(60).optional(),
  visibility: z.enum(ROLL_VISIBILITIES).default("public"),
});

export const TriggerRuleSchema = z.object({
  characterId: z.string().min(1),
  ruleId: z.string().min(1),
});

export const PendingActionResolveSchema = z.object({
  decision: z.enum(["approve", "reject", "modify"]),
  modifiedActions: z.array(z.unknown()).optional(),
  note: z.string().max(200).optional(),
});

// ---------- Encounters ----------
export const CreateEncounterSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(2000).default(""),
});
export const AddParticipantSchema = z.object({
  characterId: z.string().optional(),
  npcId: z.string().optional(),
  name: z.string().max(80).optional(),
  initiative: z.number().int().min(-20).max(60).optional(),
  hidden: z.boolean().default(false),
  count: z.number().int().min(1).max(10).default(1),
});
export const EncounterActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start") }),
  z.object({ action: z.literal("next") }),
  z.object({ action: z.literal("previous") }),
  z.object({ action: z.literal("end") }),
  z.object({ action: z.literal("rollInitiative") }),
  z.object({ action: z.literal("setInitiative"), participantId: z.string(), initiative: z.number().int().min(-20).max(60) }),
  z.object({ action: z.literal("removeParticipant"), participantId: z.string() }),
  z.object({ action: z.literal("setHidden"), participantId: z.string(), hidden: z.boolean() }),
  z.object({
    action: z.literal("npcDamage"),
    participantId: z.string(),
    amount: z.number().int().min(-999).max(999),
  }),
  z.object({ action: z.literal("npcCondition"), participantId: z.string(), conditionKey: z.string(), remove: z.boolean().default(false) }),
]);

// ---------- NPCs ----------
export const NpcInputSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(3000).default(""),
  portraitUrl: PortraitSchema.default(null),
  faction: z.string().max(60).default(""),
  attributes: AttributesSchema.default({ str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }),
  hpMax: z.number().int().min(1).max(9999).default(10),
  ac: z.number().int().min(0).max(40).default(10),
  speed: z.number().int().min(0).max(100).default(9),
  abilities: z
    .array(z.object({ name: z.string().max(80), description: z.string().max(1000), effects: InstantEffectListSchema.default([]) }))
    .max(20)
    .default([]),
  effects: PassiveEffectListSchema.default([]),
  ruleIds: z.array(z.string()).max(10).default([]),
  visibleToPlayers: z.boolean().default(false),
  isEnemy: z.boolean().default(true),
});

// ---------- Missions & Journal ----------
export const MissionInputSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(5000).default(""),
  objectives: z
    .array(z.object({ id: z.string().min(1), text: z.string().min(1).max(300), done: z.boolean().default(false) }))
    .max(30)
    .default([]),
  status: z.enum(["available", "active", "completed", "failed"]).default("available"),
  /** main (story, cannot be refused) | secondary (optional) | personal (one character, cannot be refused). */
  kind: z.enum(MISSION_KINDS).default("main"),
  rewards: z
    .object({
      xp: z.number().int().min(0).default(0),
      credits: z.number().int().min(0).default(0),
      progressionPoints: z.number().int().min(0).default(0),
      itemDefinitionIds: z.array(z.string()).max(10).default([]),
    })
    .default({}),
  assignedCharacterIds: z.array(z.string()).max(20).default([]),
  visibleToPlayers: z.boolean().default(true),
  /** With visibleToPlayers: only the assigned crew's players see the mission. */
  assignedOnly: z.boolean().default(false),
});

export const MissionResponseSchema = z.object({
  characterId: z.string().min(1),
  response: z.enum(["accepted", "declined"]),
  note: z.string().max(300).default(""),
});

export const FactionInputSchema = z.object({
  name: z.string().min(1).max(60),
  description: z.string().max(500).default(""),
  color: z.string().max(20).default("cyan"),
  icon: z.string().max(40).default("users"),
  isCity: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(999).default(0),
});
/** DM: nudge by `delta` or set `value` outright; both clamp to −100..+100. */
export const ReputationChangeSchema = z
  .object({
    factionId: z.string().min(1),
    delta: z.number().int().min(-200).max(200).optional(),
    value: z.number().int().min(-100).max(100).optional(),
    reason: z.string().max(200).default(""),
  })
  .refine((v) => v.delta !== undefined || v.value !== undefined, { message: "delta or value is required" });
/** DM: the same nudge or value for several characters at once; omit `characterIds` for every PC of the campaign. */
export const ReputationBulkSchema = z
  .object({
    characterIds: z.array(z.string().min(1)).min(1).max(50).optional(),
    factionId: z.string().min(1),
    delta: z.number().int().min(-200).max(200).optional(),
    value: z.number().int().min(-100).max(100).optional(),
    reason: z.string().max(200).default(""),
  })
  .refine((v) => v.delta !== undefined || v.value !== undefined, { message: "delta or value is required" });

/** DM-written world knowledge: an NPC, a location, an item or a piece of lore. */
export const EncyclopediaEntryInputSchema = z.object({
  kind: z.enum(ENCYCLOPEDIA_KINDS).default("lore"),
  name: z.string().min(1).max(100),
  body: z.string().max(20_000).default(""),
  imageUrl: PortraitSchema.default(null),
  /** Optional NpcDefinition or ItemDefinition id of this campaign (portrait / icon). */
  refId: z.string().max(60).nullable().default(null),
  visibleToPlayers: z.boolean().default(true),
});

export const JournalInputSchema = z.object({
  title: z.string().min(1).max(120),
  body: z.string().max(20_000).default(""),
  characterId: z.string().nullable().default(null),
  visibility: z.enum(["private", "campaign", "dm"]).default("private"),
  isLore: z.boolean().default(false),
});

// ---------- Abilities ----------
export const AbilityInputSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(2000).default(""),
  icon: z.string().max(40).default("zap"),
  actionType: z.enum(["action", "bonus", "reaction", "free", "passive"]).default("action"),
  cost: z
    .object({ resource: z.enum(["hitDice", "progressionPoints", "credits", "inspiration", "none"]).default("none"), amount: z.number().int().min(0).default(0) })
    .default({}),
  usesPer: z.enum(["turn", "encounter", "rest", "session", "unlimited"]).default("unlimited"),
  maxUses: z.number().int().min(1).max(20).default(1),
  effects: InstantEffectListSchema.default([]),
  passiveEffects: PassiveEffectListSchema.default([]),
  ruleIds: z.array(z.string()).max(10).default([]),
});

/** Owner or DM moves kamas between the balance and the savings account. */
export const SavingsTransferSchema = z.object({ direction: z.enum(["deposit", "withdraw"]), amount: z.number().int().min(1).max(100_000_000) });

/** Owner or DM: the tax district while there is no housing plan; null goes back to Dogtown. Housing overrides it. */
export const TaxDistrictSchema = z.object({ district: z.enum(DISTRICTS).nullable() });

/** DM hands a sheet to another campaign member (ownership transfer). */
export const AssignCharacterSchema = z.object({ userId: z.string().min(1) });
/** Portrait only: allowed for owners in DM-controlled mode when `playersManagePortrait` is on. */
export const SetPortraitSchema = z.object({ portraitUrl: PortraitSchema });
/** Create (or with `rotate`, replace) the character's read-only share link. */
export const ShareLinkSchema = z.object({ rotate: z.boolean().default(false) });

// ---------- Export / import ----------
export const CharacterExportSchema = z.object({
  format: z.literal("neom-net/character"),
  version: z.literal(1),
  exportedAt: z.string(),
  character: z.record(z.unknown()),
});

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type CreateCampaignInput = z.infer<typeof CreateCampaignSchema>;
export type UpdateCampaignInput = z.infer<typeof UpdateCampaignSchema>;
export type CreateCharacterInput = z.infer<typeof CreateCharacterSchema>;
export type UpdateCharacterInput = z.infer<typeof UpdateCharacterSchema>;
export type RollRequestInput = z.infer<typeof RollRequestSchema>;
export type ItemDefinitionInput = z.infer<typeof ItemDefinitionInputSchema>;
export type GrantItemInput = z.infer<typeof GrantItemSchema>;
export type ItemBulkInput = z.infer<typeof ItemBulkSchema>;
export type ShardInput = z.infer<typeof ShardInputSchema>;
export type MapLocationInput = z.infer<typeof MapLocationInputSchema>;
export type MapInput = z.infer<typeof MapInputSchema>;
export type MapTerritoryInput = z.infer<typeof MapTerritoryInputSchema>;
export type MapPartyInput = z.infer<typeof MapPartySchema>;
export type MapPingInput = z.infer<typeof MapPingSchema>;
export type MapNoteInput = z.infer<typeof MapNoteSchema>;
export type TrackerInput = z.infer<typeof TrackerSchema>;
export type FeatInput = z.infer<typeof FeatSchema>;
export type TrackerChangeInput = z.infer<typeof TrackerChangeSchema>;
export type ShardCastInput = z.infer<typeof ShardCastSchema>;
export type ShopBuyInput = z.infer<typeof ShopBuySchema>;
export type SavingsTransferInput = z.infer<typeof SavingsTransferSchema>;
export type TaxDistrictInput = z.infer<typeof TaxDistrictSchema>;
export type PlanDefinitionInput = z.infer<typeof PlanDefinitionInputSchema>;
export type PlanSubscribeInput = z.infer<typeof PlanSubscribeSchema>;
export type BillMonthInput = z.infer<typeof BillMonthSchema>;
export type PlanSponsorInput = z.infer<typeof PlanSponsorSchema>;
export type RuleDefinitionInput = z.infer<typeof RuleDefinitionInputSchema>;
export type OverrideInput = z.infer<typeof OverrideInputSchema>;
export type ConditionDefinitionInput = z.infer<typeof ConditionDefinitionInputSchema>;
export type NpcInput = z.infer<typeof NpcInputSchema>;
export type MissionInput = z.infer<typeof MissionInputSchema>;
export type JournalInput = z.infer<typeof JournalInputSchema>;
export type EncyclopediaEntryInput = z.infer<typeof EncyclopediaEntryInputSchema>;
export type FactionInput = z.infer<typeof FactionInputSchema>;
export type ReputationChangeInput = z.infer<typeof ReputationChangeSchema>;
export type ReputationBulkInput = z.infer<typeof ReputationBulkSchema>;
export type AbilityInput = z.infer<typeof AbilityInputSchema>;
export type ApplyConditionInput = z.infer<typeof ApplyConditionSchema>;
export type CampaignSettingsInput = z.infer<typeof CampaignSettingsSchema>;
export type EncounterAction = z.infer<typeof EncounterActionSchema>;
export type AddParticipantInput = z.infer<typeof AddParticipantSchema>;
export type SimulateRuleInput = z.infer<typeof SimulateRuleSchema>;
