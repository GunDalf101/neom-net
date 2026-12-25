import type { FeatInput } from "./schemas/api.js";
import type { PassiveEffect } from "./rules/effects.js";

const add = (target: string, value: number): PassiveEffect => ({ kind: "modifier", target, value, op: "add" });

/**
 * Common feats as starting points for the editor, summarised in our own words. A preset fills the form; everything
 * in it can be changed before saving, and nothing links the saved feat back to this list.
 */
export const FEAT_PRESETS: readonly Omit<FeatInput, "id" | "level">[] = [
  { name: "Actor", icon: "drama", description: "A convincing mimic: copies a voice or a manner after hearing it for a while.", hpPerLevel: 0, effects: [add("attr.cha", 1), { kind: "advantage", on: "skill.deception", mode: "advantage", note: "while passing as someone else" }, { kind: "advantage", on: "skill.performance", mode: "advantage", note: "while passing as someone else" }] },
  { name: "Alert", icon: "siren", description: "Always first to notice trouble. Cannot be surprised while conscious, and hidden attackers get no edge.", hpPerLevel: 0, effects: [add("initiative", 5)] },
  { name: "Athlete", icon: "dumbbell", description: "Stands up from prone cheaply, climbs at full speed, and needs only a short run-up to jump.", hpPerLevel: 0, effects: [add("attr.str", 1)] },
  { name: "Crossbow Expert", icon: "crosshair", description: "No loading delay and no penalty for shooting at someone within arm's reach.", hpPerLevel: 0, effects: [] },
  { name: "Dual Wielder", icon: "swords", description: "Fights with a full-size weapon in each hand and parries with both.", hpPerLevel: 0, effects: [add("ac", 1)] },
  { name: "Durable", icon: "heart-pulse", description: "Recovers better: hit dice spent on a rest never heal less than twice the CON modifier.", hpPerLevel: 0, effects: [add("attr.con", 1)] },
  { name: "Great Weapon Master", icon: "hammer", description: "Heavy melee weapons: trade 5 to hit for 10 damage, and swing again after a crit or a kill.", hpPerLevel: 0, effects: [] },
  { name: "Lucky", icon: "clover", description: "Three luck points per long rest. Spend one to roll an extra d20 and choose which counts.", hpPerLevel: 0, effects: [] },
  { name: "Mobile", icon: "wind", description: "Dashes through rough ground without slowing, and slips away from anyone just attacked.", hpPerLevel: 0, effects: [add("speed", 3)] },
  { name: "Resilient", icon: "shield-check", description: "Toughens one attribute: +1 to it and proficiency in its saves. Set to CON here; change both lines for another.", hpPerLevel: 0, effects: [add("attr.con", 1), { kind: "proficiency", target: "save.con", level: "proficient" }] },
  { name: "Sentinel", icon: "shield", description: "Opportunity attacks stop the target dead, even one who disengaged.", hpPerLevel: 0, effects: [] },
  { name: "Sharpshooter", icon: "target", description: "Long range and partial cover do not matter. Ranged weapons: trade 5 to hit for 10 damage.", hpPerLevel: 0, effects: [] },
  { name: "Skilled", icon: "graduation-cap", description: "Proficiency in three skills. Pick them in the bonuses below.", hpPerLevel: 0, effects: [{ kind: "proficiency", target: "skill.perception", level: "proficient" }, { kind: "proficiency", target: "skill.investigation", level: "proficient" }, { kind: "proficiency", target: "skill.stealth", level: "proficient" }] },
  { name: "Tough", icon: "heart", description: "Hard to put down: extra hit points for every level, past and future.", hpPerLevel: 2, effects: [] },
  { name: "War Caster", icon: "zap", description: "Keeps a shard running through pain, and can answer an opening with one instead of a weapon.", hpPerLevel: 0, effects: [] },
];
