import type {
  ReputationTier,
  AttributeKey,
  AugmentationSlot,
  AutomationMode,
  DamageType,
  District,
  EncyclopediaKind,
  EquipmentSlot,
  ItemCategory,
  ItemStatus,
  MapLocationKind,
  MapTerritoryColor,
  MissionKind,
  PlanKind,
  Rarity,
  RollCategory,
  RollVisibility,
  SkillKey,
  SpecialSkillKey,
} from "../constants.js";
import type { CampaignRuleSettings, DerivedStats } from "../mechanics/derived.js";
import type { RollResult } from "../mechanics/dice.js";
import type { ProficiencyMultiplier } from "../mechanics/formulas.js";
import type { InstantEffect, PassiveEffect, Requirement } from "../rules/effects.js";
import type { RuleExecutionResult } from "../rules/engine.js";
import type { GraphValidation, RuleGraph } from "../rules/graph.js";

export type CampaignRole = "DM" | "PLAYER";

export interface UserDto {
  id: string;
  email: string;
  username: string;
  createdAt: string;
}

export interface CampaignMemberDto {
  userId: string;
  username: string;
  role: CampaignRole;
  joinedAt: string;
  online?: boolean;
}

export interface CampaignSummaryDto {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  role: CampaignRole;
  memberCount: number;
  characterCount: number;
  createdAt: string;
  liveSessionId: string | null;
}

export interface CampaignDto extends CampaignSummaryDto {
  settings: CampaignRuleSettings;
  members: CampaignMemberDto[];
  /** Only sent to the DM. */
  inviteCode?: string;
  activeEncounterId: string | null;
  /** When this viewer last opened their notification bell in this campaign. */
  notificationsSeenAt: string | null;
}

export interface CharacterCore {
  id: string;
  campaignId: string;
  ownerUserId: string;
  name: string;
  species: string;
  characterClass: string;
  subclass: string;
  level: number;
  xp: number;
  faction: string;
  alignment: string;
  background: string;
  biography: string;
  portraitUrl: string | null;
  attributes: Record<AttributeKey, number>;
  saveProficiencies: Record<AttributeKey, boolean>;
  skills: Record<SkillKey, ProficiencyMultiplier>;
  specialSkills: Record<SpecialSkillKey, { rank: number; proficiency: ProficiencyMultiplier }>;
  hpCurrent: number;
  hpMaxBase: number;
  hpTemp: number;
  baseSpeed: number | null;
  acBase: number;
  acBonus: number;
  hitDieSize: number;
  hitDiceUsed: number;
  /** Stackable: how many inspirations are banked. */
  inspiration: number;
  deathSaveSuccess: number;
  deathSaveFailure: number;
  credits: number;
  cyberpsychosis: number;
  progressionPoints: number;
  /** Flat DM adjustments per stat target (see CharacterSnapshot.adjustments). */
  adjustments: Record<string, number>;
  /** Abilities the DM granted directly (items and conditions can grant more). */
  abilityIds: string[];
  /** Monthly salary in kamas (gross); the district tax is withheld when the month turns. */
  salary: number;
  /** Savings account: swept from the balance when a session ends. Not spendable in the shop. */
  savings: number;
  /** Netrunner: can cast shards (DM decides). RAM level = spell level; slots per level refill on a long rest. */
  isNetrunner: boolean;
  shardSlots: Record<string, number>;
  /** RAM spent from the pool the slots convert to (`ramPool(shardSlots)`). */
  ramUsed: number;
  /** Shard definitions this character knows. */
  shardIds: string[];
  /** Custom counters on this sheet (followers, ki…), defined by the DM. */
  trackers: TrackerDto[];
  /** Feats the character took; their effects are always on. */
  feats: FeatDto[];
  /** Tax district chosen while homeless (owner or DM sets it). A housing plan overrides it; null means Dogtown. */
  taxDistrict: District | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ItemDefinitionDto {
  id: string;
  campaignId: string;
  name: string;
  description: string;
  icon: string;
  imageUrl: string | null;
  category: ItemCategory;
  rarity: Rarity;
  price: number;
  weight: number;
  requirements: Requirement[];
  effects: PassiveEffect[];
  useEffects: InstantEffect[];
  augmentationSlot: AugmentationSlot | null;
  equipmentSlot: EquipmentSlot | null;
  capacityCost: number;
  stackable: boolean;
  maxCharges: number | null;
  damage: string | null;
  damageType: DamageType | null;
  ruleIds: string[];
  tags: string[];
  visibleToPlayers: boolean;
  /** Catalog data for cards: weaponClass, ammoType, rangeFt, fireMode, magazine, attachmentSlots, slotTypes, attachmentType, compatTags, permanentStrain, shimmer… */
  meta: Record<string, unknown>;
  forSale: boolean;
  stock: number | null;
  /** Monthly upkeep set by the DM; null = default (cyberware by rarity while installed, else 0). See `itemUpkeep`. */
  maintenance: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlanDefinitionDto {
  id: string;
  campaignId: string;
  kind: PlanKind;
  name: string;
  description: string;
  district: District | null;
  monthlyCost: number;
  purchasePrice: number;
  effects: PassiveEffect[];
  visibleToPlayers: boolean;
  sortOrder: number;
}

export interface FeatDto {
  id: string;
  name: string;
  icon: string;
  level: number | null;
  description: string;
  hpPerLevel: number;
  effects: PassiveEffect[];
}

export interface TrackerDto {
  id: string;
  name: string;
  icon: string;
  color: string;
  value: number;
  max: number | null;
  playerEditable: boolean;
  resetOn: "never" | "short" | "long";
  note: string;
  milestones: { at: number; label: string; effects: PassiveEffect[] }[];
}

export interface ShardDto {
  id: string;
  campaignId: string;
  name: string;
  category: string;
  access: string;
  /** Shard level = base RAM cost. */
  ramCost: number;
  effect: string;
  price: number;
  dropChance: number;
  maxSlot: number;
  /** Effect when run from a higher slot, keyed by slot level ("3": "..."). */
  upcasts: Record<string, string>;
  notes: string;
  visibleToPlayers: boolean;
  sortOrder: number;
}

export interface MapLocationDto {
  id: string;
  mapId: string;
  name: string;
  kind: MapLocationKind;
  /** Position as a percentage of the map image. */
  x: number;
  y: number;
  summary: string;
  controlledBy: string;
  description: string;
  visibleToPlayers: boolean;
  /** Another map this place leads to. */
  linkMapId: string | null;
  /** Linked encyclopedia entries and missions; the viewer only resolves the ones they can see. */
  entryIds: string[];
  missionIds: string[];
  /** The viewer's own private note. */
  myNote: string;
}
export interface MapTerritoryDto {
  id: string;
  mapId: string;
  name: string;
  color: MapTerritoryColor;
  /** Corners as [x, y] percentages of the image. */
  points: [number, number][];
  controlPercent: number | null;
  summary: string;
  description: string;
  visibleToPlayers: boolean;
}
export interface CampaignMapDto {
  id: string;
  campaignId: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  /** Image size in pixels, for the aspect ratio before it loads. */
  width: number;
  height: number;
  visibleToPlayers: boolean;
  sortOrder: number;
  locations: MapLocationDto[];
  territories: MapTerritoryDto[];
  /** Where the crew is, if it is on this map. */
  party: { x: number; y: number } | null;
}

export interface CharacterPlanDto {
  id: string;
  planId: string;
  plan: PlanDefinitionDto;
  startedAt: string;
  /** DM sponsorship: percentage off the monthly cost (100 = free). */
  discountPercent: number;
  /** Who pays ("Arasaka", "the fixer"), when the DM said so. */
  sponsor: string | null;
  /** Monthly cost after the discount: what the bill collects. */
  monthlyDue: number;
}

/** The storefront: every item for sale at its listed price. */
export interface ShopDto {
  items: ItemDefinitionDto[];
}

/** What one character earns and owes at the turn of the month. */
export interface MonthlyBillDto {
  characterId: string;
  characterName: string;
  credits: number;
  /** Where they pay tax: the housing plan's district, else the district they chose, else Dogtown. */
  district: District;
  /** How the district was decided. */
  districtSource: "housing" | "chosen" | "default";
  taxPercent: number;
  salaryGross: number;
  salaryNet: number;
  /** `defaulted`: not held yet; the cheapest plan of a required kind, billed (and enrolled) when the month turns. */
  plans: { planId: string; name: string; kind: PlanKind; cost: number; defaulted: boolean }[];
  maintenance: { itemId: string; name: string; rarity: Rarity; cost: number }[];
  /** Plans + upkeep. */
  total: number;
  /** credits + salaryNet − total, if everything gets paid. */
  balanceAfter: number;
}

export interface MonthlyBillResultDto extends MonthlyBillDto {
  paid: number;
  /** Required-kind plans the character was enrolled in because they held none. */
  defaulted: string[];
  lapsed: string[];
  maintenanceUnpaid: boolean;
}

export interface ItemInstanceDto {
  id: string;
  characterId: string;
  definitionId: string;
  definition: ItemDefinitionDto;
  quantity: number;
  charges: number | null;
  status: ItemStatus;
  equippedSlot: EquipmentSlot | null;
  installedSlot: AugmentationSlot | null;
  customName: string | null;
  customEffects: PassiveEffect[] | null;
  container: string;
  createdAt: string;
}

export interface ConditionDefinitionDto {
  id: string;
  campaignId: string | null;
  key: string;
  name: string;
  description: string;
  color: string;
  effects: PassiveEffect[];
  ruleIds: string[];
  builtin: boolean;
}

export interface CharacterConditionDto {
  id: string;
  key: string;
  name: string;
  color: string;
  description: string;
  effects: PassiveEffect[];
  durationTurns: number | null;
  remainingTurns: number | null;
  level: number | null;
  note: string | null;
  sourceLabel: string | null;
  appliedAt: string;
}

export interface ActiveEffectDto {
  id: string;
  label: string;
  sourceType: string;
  sourceId: string | null;
  effects: PassiveEffect[];
  durationTurns: number | null;
  remainingTurns: number | null;
  onExpiry: InstantEffect[];
  createdAt: string;
}

export interface OverrideDto {
  id: string;
  campaignId: string;
  characterId: string;
  target: string;
  value: number;
  reason: string | null;
  durationTurns: number | null;
  remainingTurns: number | null;
  active: boolean;
  originalValue: number;
  createdByName: string;
  createdAt: string;
  revokedAt: string | null;
}

export interface CharacterView {
  character: CharacterCore;
  ownerUsername: string;
  derived: DerivedStats;
  items: ItemInstanceDto[];
  conditions: CharacterConditionDto[];
  activeEffects: ActiveEffectDto[];
  overrides: OverrideDto[];
  abilities: AbilityDto[];
  /** Shards this character knows (empty unless they are a netrunner). */
  shards: ShardDto[];
  /** Subscriptions held (housing, food, transport, connectivity, antivirus). */
  plans: CharacterPlanDto[];
  /** Active share-link token (`/s/<token>`); only sent to the owner and the DM. */
  shareToken: string | null;
  /** Single-use hand-off token; only the DM receives it. */
  claimToken: string | null;
  permissions: {
    canEdit: boolean;
    canEditAttributes: boolean;
    canInstallCyberware: boolean;
    canLevelUp: boolean;
    /** Equip / unequip / use / drop / rename own items. True for owners even in read-only mode when the campaign allows it. */
    canManageInventory: boolean;
    /** Upload / clear the portrait. True for owners in read-only mode when the campaign allows it. */
    canChangePortrait: boolean;
    /** Create, copy or revoke the read-only share link (owner or DM). */
    canShare: boolean;
    isDm: boolean;
    isOwner: boolean;
    /** True for players when the campaign's "players are read-only" rule is on. */
    readOnly: boolean;
  };
}

/** Coarse health shown to the rest of the crew instead of exact hit points. */
export type CrewHealth = "healthy" | "wounded" | "critical" | "down";

/** What everyone in the campaign may know about a character: identity, owner, coarse health, visible conditions. */
export interface CharacterGlimpseDto {
  visibility: "glimpse";
  id: string;
  campaignId: string;
  ownerUserId: string;
  ownerUsername: string;
  name: string;
  species: string;
  characterClass: string;
  level: number;
  portraitUrl: string | null;
  health: CrewHealth;
  conditions: string[];
  online?: boolean;
}

/** Full summary: only the DM and the character's owner receive it. */
export interface CharacterSummaryDto extends Omit<CharacterGlimpseDto, "visibility"> {
  visibility: "full";
  cyberpsychosisPercent: number;
  hpCurrent: number;
  hpMax: number;
  hpTemp: number;
  ac: number;
  cyberpsychosisCurrent: number;
  cyberpsychosisMax: number;
  overrideCount: number;
}

/** A campaign roster entry: full for your own sheets (and every sheet for the DM), a glimpse for other players' characters. */
export type CharacterListEntryDto = CharacterSummaryDto | CharacterGlimpseDto;

export interface DiceRollDto {
  id: string;
  campaignId: string;
  characterId: string | null;
  characterName: string | null;
  userId: string;
  username: string;
  expression: string;
  category: RollCategory;
  label: string;
  mode: "normal" | "advantage" | "disadvantage";
  result: RollResult;
  total: number;
  visibility: RollVisibility;
  dc: number | null;
  success: boolean | null;
  createdAt: string;
}

/** One field-level change recorded in a `character.updated` event payload (`payload.changes`). */
export interface SheetChange {
  field: string;
  from: unknown;
  to: unknown;
}

export interface CampaignEventDto {
  id: string;
  campaignId: string;
  type: string;
  actorUserId: string | null;
  actorName: string | null;
  characterId: string | null;
  characterName: string | null;
  summary: string;
  payload: Record<string, unknown>;
  visibility: "public" | "dm" | "owner";
  reversesEventId: string | null;
  createdAt: string;
}

export interface RuleDefinitionDto {
  id: string;
  campaignId: string;
  name: string;
  description: string;
  automationMode: AutomationMode | null;
  enabled: boolean;
  scope: "campaign" | "attached";
  graph: RuleGraph;
  validation: GraphValidation;
  draftVersion: number;
  publishedVersion: number | null;
  publishedGraph: RuleGraph | null;
  createdAt: string;
  updatedAt: string;
}

export interface RuleVersionDto {
  id: string;
  ruleId: string;
  version: number;
  graph: RuleGraph;
  note: string | null;
  createdAt: string;
}

export interface RuleTraceDto {
  id: string;
  campaignId: string;
  ruleId: string | null;
  ruleName: string;
  characterId: string;
  characterName: string;
  eventType: string;
  result: RuleExecutionResult;
  status: "applied" | "pending" | "approved" | "rejected" | "modified" | "manual" | "noop";
  automationMode: AutomationMode;
  createdAt: string;
}

export interface PendingActionDto {
  id: string;
  campaignId: string;
  characterId: string;
  characterName: string;
  ruleId: string | null;
  ruleName: string;
  traceId: string;
  actions: unknown[];
  status: "pending" | "approved" | "rejected" | "modified";
  note: string | null;
  createdAt: string;
}

export interface EncounterParticipantDto {
  id: string;
  encounterId: string;
  characterId: string | null;
  npcId: string | null;
  name: string;
  portraitUrl: string | null;
  initiative: number | null;
  hpCurrent: number;
  hpMax: number;
  ac: number;
  conditions: string[];
  hidden: boolean;
  isNpc: boolean;
  sortOrder: number;
  /** DM-only notes about the participant. */
  notes?: string;
}

export interface EncounterDto {
  id: string;
  campaignId: string;
  name: string;
  description: string;
  status: "planned" | "active" | "ended";
  round: number;
  turnIndex: number;
  participants: EncounterParticipantDto[];
  createdAt: string;
  startedAt: string | null;
  endedAt: string | null;
}

export interface NpcDto {
  id: string;
  campaignId: string;
  name: string;
  description: string;
  portraitUrl: string | null;
  faction: string;
  attributes: Record<AttributeKey, number>;
  hpMax: number;
  ac: number;
  speed: number;
  abilities: { name: string; description: string; effects: InstantEffect[] }[];
  effects: PassiveEffect[];
  ruleIds: string[];
  visibleToPlayers: boolean;
  isEnemy: boolean;
  createdAt: string;
}

export type MissionResponse = "pending" | "accepted" | "declined";

export interface MissionDto {
  id: string;
  campaignId: string;
  name: string;
  description: string;
  objectives: { id: string; text: string; done: boolean }[];
  status: "available" | "active" | "completed" | "failed";
  kind: MissionKind;
  rewards: { xp: number; credits: number; progressionPoints: number; itemDefinitionIds: string[] };
  assignedCharacterIds: string[];
  /** Per-crew answer to the offer. */
  assignments: { characterId: string; response: MissionResponse; respondedAt: string | null; note: string }[];
  visibleToPlayers: boolean;
  assignedOnly: boolean;
  rewardsGrantedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EncyclopediaEntryDto {
  id: string;
  campaignId: string;
  kind: EncyclopediaKind;
  name: string;
  body: string;
  imageUrl: string | null;
  refId: string | null;
  visibleToPlayers: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface JournalEntryDto {
  id: string;
  campaignId: string;
  authorUserId: string;
  authorName: string;
  characterId: string | null;
  title: string;
  body: string;
  visibility: "private" | "campaign" | "dm";
  isLore: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AbilityDto {
  id: string;
  campaignId: string;
  name: string;
  description: string;
  icon: string;
  actionType: "action" | "bonus" | "reaction" | "free" | "passive";
  cost: { resource: string; amount: number };
  usesPer: "turn" | "encounter" | "rest" | "session" | "unlimited";
  maxUses: number;
  effects: InstantEffect[];
  passiveEffects: PassiveEffect[];
  ruleIds: string[];
  /** Where the character got it from (set in CharacterView). */
  grantedBy?: string;
}

export interface RollRequestDto {
  id: string;
  campaignId: string;
  characterId: string;
  characterName: string;
  target: string | null;
  expression: string | null;
  label: string;
  dc: number | null;
  visibility: RollVisibility;
  status: "pending" | "fulfilled" | "cancelled";
  resultRollId: string | null;
  createdAt: string;
}

export interface MessageDto {
  id: string;
  campaignId: string;
  fromUserId: string;
  fromName: string;
  toUserId: string | null;
  toName: string | null;
  characterId: string | null;
  kind: "whisper" | "reveal" | "broadcast";
  body: string;
  /** When the recipient opened it; null = unread. */
  readAt: string | null;
  createdAt: string;
}

export interface LiveSessionDto {
  id: string;
  campaignId: string;
  startedAt: string;
  endedAt: string | null;
  startedByName: string;
}

export interface DmDashboardDto {
  campaign: CampaignDto;
  characters: CharacterSummaryDto[];
  activeEncounter: EncounterDto | null;
  recentRolls: DiceRollDto[];
  recentEvents: CampaignEventDto[];
  pendingActions: PendingActionDto[];
  pendingRollRequests: RollRequestDto[];
  liveSession: LiveSessionDto | null;
  onlineUserIds: string[];
}

/** A sheet opened through its share link. `isMember` means the viewer can open the live HUD instead. */
export interface SharedSheetDto {
  campaignId: string;
  campaignName: string;
  characterId: string;
  ownerUsername: string;
  isMember: boolean;
  /** Calculated on the server so the read-only view shows the same numbers as the HUD (G1). */
  derived: DerivedStats;
  sheet: {
    format: "neom-net/character";
    version: 1;
    exportedAt: string;
    character: CharacterCore & {
      items: { definitionName: string; definitionId: string; quantity: number; status: string; installedSlot: string | null; equippedSlot: string | null; charges: number | null; customName: string | null }[];
      conditions: { key: string; level: number | null; note: string | null }[];
    };
  };
}

/** What a signed-in user sees before taking a sheet through a hand-off link (`/claim/<token>`). */
export interface ClaimInfoDto {
  campaignId: string;
  campaignName: string;
  characterId: string;
  characterName: string;
  characterClass: string;
  level: number;
  portraitUrl: string | null;
  currentOwner: string;
  offeredBy: string;
  /** The viewer already owns it (link opened twice): just go to the HUD. */
  alreadyYours: boolean;
  isMember: boolean;
}

export interface FactionDto {
  id: string;
  campaignId: string;
  key: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  isCity: boolean;
  sortOrder: number;
}

/** One character's standing with one faction. */
export interface ReputationEntryDto {
  faction: FactionDto;
  value: number;
  tier: ReputationTier;
  updatedAt: string | null;
}

/** Result of a bulk reputation change: who moved, who already stood there. */
export interface ReputationBulkResultDto {
  faction: FactionDto;
  changed: { characterId: string; characterName: string; from: number; to: number }[];
  unchanged: { characterId: string; characterName: string; value: number }[];
}

export interface ApiError {
  error: string;
  code?: string;
  details?: unknown;
}

/** Socket.IO event payloads (server → client). */
export interface ServerToClientEvents {
  "character.updated": (payload: { campaignId: string; characterId: string }) => void;
  "character.deleted": (payload: { campaignId: string; characterId: string }) => void;
  "campaign.updated": (payload: { campaignId: string }) => void;
  /** Someone flashed a spot on a map. */
  "map.ping": (payload: { campaignId: string; mapId: string; x: number; y: number; userId: string; name: string }) => void;
  "event.created": (event: CampaignEventDto) => void;
  "roll.created": (roll: DiceRollDto) => void;
  "encounter.updated": (payload: { campaignId: string; encounterId: string }) => void;
  "rules.traced": (trace: RuleTraceDto) => void;
  "pending.updated": (payload: { campaignId: string }) => void;
  "rollRequest.created": (req: RollRequestDto) => void;
  "rollRequest.updated": (req: RollRequestDto) => void;
  "message.created": (msg: MessageDto) => void;
  "presence.updated": (payload: { campaignId: string; onlineUserIds: string[] }) => void;
  "session.updated": (payload: { campaignId: string; session: LiveSessionDto | null }) => void;
  "content.updated": (payload: { campaignId: string; kind: string }) => void;
  /** The DM handed a character sheet to this user. */
  "sheet.sent": (payload: { campaignId: string; characterId: string; characterName: string; fromName: string }) => void;
  /** The viewer marked messages read on another device: refresh the unread badge. */
  "message.read": (payload: { campaignId: string; unread: number }) => void;
}

export interface ClientToServerEvents {
  "campaign.join": (campaignId: string, ack: (ok: boolean, error?: string) => void) => void;
  "campaign.leave": (campaignId: string) => void;
}
