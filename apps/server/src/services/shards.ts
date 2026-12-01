import { lowestFreeSlot, slotsFree, type CharacterView, type ShardCastInput, type ShardDto, type ShardInput, type ShardSlots } from "@neom/shared";
import { prisma } from "../db.js";
import { forbidden, notFound, ruleViolation } from "../errors.js";
import { emitCharacterUpdated, emitToCampaign } from "../realtime/io.js";
import { requireCharacterAccess } from "./access.js";
import { buildView, loadFull } from "./characters.js";
import { logEvent } from "./events.js";
import { toShardDto } from "./mappers.js";

const order = [{ sortOrder: "asc" as const }, { ramCost: "asc" as const }, { name: "asc" as const }];

/**
 * The shard database. The DM sees everything; a player only sees it if one of their characters is a netrunner
 * (and then only the published shards), so the feature stays invisible to everyone else.
 */
export async function listShards(campaignId: string, viewer: { userId: string; isDm: boolean }): Promise<ShardDto[]> {
  if (!viewer.isDm) {
    const runner = await prisma.character.count({ where: { campaignId, ownerUserId: viewer.userId, isNetrunner: true } });
    if (runner === 0) return [];
  }
  const rows = await prisma.shardDefinition.findMany({ where: viewer.isDm ? { campaignId } : { campaignId, visibleToPlayers: true }, orderBy: order });
  return rows.map(toShardDto);
}

/** Keeps a definition coherent: the maximum slot is never below the shard's level, and upcast rows only exist between the two. */
function normalise(input: ShardInput): ShardInput {
  const maxSlot = Math.max(input.maxSlot, input.ramCost, 1);
  const upcasts = Object.fromEntries(Object.entries(input.upcasts).filter(([l, text]) => Number(l) > input.ramCost && Number(l) <= maxSlot && text.trim() !== ""));
  return { ...input, maxSlot, upcasts };
}

async function assertNameFree(campaignId: string, name: string, exceptId?: string) {
  const clash = await prisma.shardDefinition.findFirst({ where: { campaignId, name, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { id: true } });
  if (clash) throw ruleViolation(`A shard named "${name}" already exists`);
}

export async function createShard(campaignId: string, input: ShardInput): Promise<ShardDto> {
  await assertNameFree(campaignId, input.name);
  const row = await prisma.shardDefinition.create({ data: { campaignId, ...normalise(input) } });
  emitToCampaign(campaignId, "content.updated", { campaignId, kind: "shards" });
  return toShardDto(row);
}

export async function updateShard(campaignId: string, id: string, input: ShardInput): Promise<ShardDto> {
  const existing = await prisma.shardDefinition.findFirst({ where: { id, campaignId } });
  if (!existing) throw notFound("Shard");
  await assertNameFree(campaignId, input.name, id);
  const row = await prisma.shardDefinition.update({ where: { id }, data: normalise(input) });
  emitToCampaign(campaignId, "content.updated", { campaignId, kind: "shards" });
  await refreshHolders(campaignId, id);
  return toShardDto(row);
}

export async function deleteShard(campaignId: string, id: string): Promise<void> {
  const existing = await prisma.shardDefinition.findFirst({ where: { id, campaignId } });
  if (!existing) throw notFound("Shard");
  // Forget it on every sheet that knew it.
  const holders = await prisma.character.findMany({ where: { campaignId, shardIds: { array_contains: [id] } }, select: { id: true, shardIds: true } });
  await prisma.$transaction([
    ...holders.map((h) => prisma.character.update({ where: { id: h.id }, data: { shardIds: ((h.shardIds as unknown as string[]) ?? []).filter((x) => x !== id), version: { increment: 1 } } })),
    prisma.shardDefinition.delete({ where: { id } }),
  ]);
  emitToCampaign(campaignId, "content.updated", { campaignId, kind: "shards" });
  for (const h of holders) emitCharacterUpdated(campaignId, h.id);
}

async function refreshHolders(campaignId: string, shardId: string) {
  const holders = await prisma.character.findMany({ where: { campaignId, shardIds: { array_contains: [shardId] } }, select: { id: true } });
  for (const h of holders) emitCharacterUpdated(campaignId, h.id);
}

/** Owner or DM casts a known shard: RAM is spent and the table sees it. Works in DM-controlled campaigns, like a dice roll. */
export async function castShard(characterId: string, userId: string, input: ShardCastInput): Promise<CharacterView> {
  const { character, membership, isOwner } = await requireCharacterAccess(characterId, userId);
  if (!isOwner && !membership.isDm) throw forbidden("You can only cast with your own character");
  if (!character.isNetrunner) throw ruleViolation(`${character.name} is not a netrunner`);
  const shard = await prisma.shardDefinition.findFirst({ where: { id: input.shardId, campaignId: character.campaignId } });
  if (!shard) throw notFound("Shard");
  const known = ((character.shardIds as unknown as string[]) ?? []).includes(shard.id);
  if (!known && !membership.isDm) throw ruleViolation(`${character.name} does not know ${shard.name}`);
  // 1 RAM = one slot level. A shard burns a slot of its level or higher, up to its maximum casting slot.
  const level = shard.ramCost;
  const max = Math.max(level, shard.maxSlot);
  const upcasts = (shard.upcasts as Record<string, string> | null) ?? {};
  const slots = (character.shardSlots as ShardSlots | null) ?? {};
  const used = (character.shardSlotsUsed as ShardSlots | null) ?? {};
  let slot: number | null = null;
  if (level > 0) {
    if (input.slotLevel !== undefined && input.slotLevel < level) throw ruleViolation(`${shard.name} needs a level ${level} RAM slot or higher`);
    if (input.slotLevel !== undefined && input.slotLevel > max) throw ruleViolation(`${shard.name} cannot be run above a level ${max} slot`);
    slot = input.slotLevel ?? lowestFreeSlot(slots, used, level, max);
    if (slot === null || slotsFree(slots, used, slot) <= 0) throw ruleViolation(input.slotLevel ? `No level ${input.slotLevel} RAM slot left` : max > level ? `No RAM slot of level ${level} to ${max} left` : `No level ${level} RAM slot left`, { level, max, slots, used });
    // Optimistic on the sheet version: two casts racing cannot spend the same slot.
    const spent = await prisma.character.updateMany({ where: { id: characterId, version: character.version }, data: { shardSlotsUsed: { ...used, [String(slot)]: (used[String(slot)] ?? 0) + 1 }, version: { increment: 1 } } });
    if (spent.count === 0) throw ruleViolation("The sheet changed while casting: try again");
  }
  // Upcast rows are cumulative in the database: the row of the slot spent is the whole upgrade.
  const upcast = slot && slot > level ? (upcasts[String(slot)] ?? "") : "";
  await logEvent({
    campaignId: character.campaignId,
    type: "shard.cast",
    actorUserId: userId,
    characterId,
    summary: `${character.name} ran ${shard.name} (${shard.category}, ${level === 0 ? "no RAM" : slot && slot > level ? `level ${level} upcast for ${slot} RAM` : `${level} RAM`})${shard.effect ? `: ${shard.effect}` : ""}${upcast ? ` Upcast (L${slot}): ${upcast}` : ""}${input.note ? ` — ${input.note}` : ""}`,
    payload: { shardId: shard.id, name: shard.name, category: shard.category, ramCost: shard.ramCost, slotLevel: slot, effect: shard.effect, upcast },
    visibility: "public",
  });
  emitCharacterUpdated(character.campaignId, characterId);
  return buildView(await loadFull(characterId), { userId, isDm: membership.isDm });
}
