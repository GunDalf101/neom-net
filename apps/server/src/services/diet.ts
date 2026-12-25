import { ATTRIBUTES, ATTRIBUTE_META, DIET_BONUS, isTopPlan, roll, type PassiveEffect } from "@neom/shared";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db.js";
import { logger } from "../logger.js";
import { emitCharacterUpdated, emitToCampaign } from "../realtime/io.js";
import { loadCampaignFull, type FullCharacter } from "./characters.js";
import { logEvent } from "./events.js";
import { toRollDto } from "./mappers.js";

/** Marks the active effect a diet roll leaves on the sheet, so the next session can replace it. */
const DIET_SOURCE = "diet";

/**
 * Session start: everyone on the campaign's best food plan gets 1d6 rolled for them, one face per attribute, and
 * that attribute is raised until the next session starts. Last session's bonus always goes first, so it never
 * stacks and disappears for anyone who has since changed diet.
 */
export async function rollDiets(campaignId: string, dmUserId: string): Promise<void> {
  const plans = await prisma.planDefinition.findMany({ where: { campaignId, kind: "food" } });
  for (const full of await loadCampaignFull(campaignId)) {
    try {
      const held = full.plans.find((p) => p.plan.kind === "food" && isTopPlan(p.plan, plans));
      const stale = full.activeEffects.some((e) => e.sourceType === DIET_SOURCE);
      if (held) await rollDiet(full, held, dmUserId);
      else if (stale) await prisma.$transaction([clearDiet(full.id), bumpVersion(full.id)]);
      if (held || stale) emitCharacterUpdated(campaignId, full.id);
    } catch (err) {
      // The session is already live: one failed roll must not stop it or the rest of the crew's.
      logger.error({ err, characterId: full.id }, "Diet roll failed");
    }
  }
}

const clearDiet = (characterId: string) => prisma.activeEffect.deleteMany({ where: { characterId, sourceType: DIET_SOURCE } });
const bumpVersion = (characterId: string) => prisma.character.update({ where: { id: characterId }, data: { version: { increment: 1 } } });

async function rollDiet(full: FullCharacter, held: FullCharacter["plans"][number], dmUserId: string): Promise<void> {
  const result = roll(`1d${ATTRIBUTES.length}`);
  const attribute = ATTRIBUTES[result.total - 1]!;
  const label = `${held.plan.name}: +${DIET_BONUS} ${ATTRIBUTE_META[attribute].short}`;
  const effects: PassiveEffect[] = [{ kind: "modifier", target: `attr.${attribute}`, value: DIET_BONUS, op: "add", label: held.plan.name }];
  const [, , , row] = await prisma.$transaction([
    clearDiet(full.id),
    prisma.activeEffect.create({ data: { characterId: full.id, label, sourceType: DIET_SOURCE, sourceId: held.planId, effects: effects as unknown as Prisma.InputJsonValue } }),
    bumpVersion(full.id),
    prisma.diceRoll.create({
      data: { campaignId: full.campaignId, characterId: full.id, userId: dmUserId, expression: result.expression, category: "custom", label, mode: result.mode, result: result as unknown as Prisma.InputJsonValue, total: result.total },
      include: { user: { select: { username: true } }, character: { select: { name: true } } },
    }),
  ]);
  emitToCampaign(full.campaignId, "roll.created", toRollDto(row));
  await logEvent({
    campaignId: full.campaignId,
    type: "diet.rolled",
    actorUserId: dmUserId,
    characterId: full.id,
    summary: `${full.name} is on ${held.plan.name}: rolled ${result.total}, +${DIET_BONUS} ${ATTRIBUTE_META[attribute].name} until the next session`,
    payload: { planId: held.planId, roll: result.total, attribute, bonus: DIET_BONUS },
    visibility: "owner",
    ownerUserId: full.ownerUserId,
  });
}
