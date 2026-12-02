import { AbilityInputSchema, ConditionDefinitionInputSchema, GrantItemSchema, ItemBulkSchema, ItemDefinitionInputSchema, MapInputSchema, MapLocationInputSchema, MapNoteSchema, MapPartySchema, MapPingSchema, MapTerritoryInputSchema, ShardInputSchema } from "@neom/shared";
import { Router } from "express";
import { requireAuth, type AuthedRequest } from "../auth/auth.js";
import { wrap } from "../errors.js";
import { parseBody } from "../middleware/validate.js";
import { requireDm, requireMember } from "../services/access.js";
import * as conditions from "../services/conditions.js";
import * as items from "../services/items.js";
import * as maps from "../services/maps.js";
import * as shards from "../services/shards.js";
import * as progression from "../services/progression.js";

export const contentRouter = Router();
contentRouter.use(requireAuth);
const pid = (req: AuthedRequest) => req.params.campaignId as string;
const id = (req: AuthedRequest) => req.params.id as string;

// Items
contentRouter.get("/:campaignId/items", wrap<AuthedRequest>(async (req, res) => {
  const m = await requireMember(pid(req), req.user.id);
  res.json(await items.listItemDefinitions(pid(req), m.isDm));
}));
contentRouter.post("/:campaignId/items", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  res.status(201).json(await items.createItemDefinition(pid(req), parseBody(ItemDefinitionInputSchema, req.body)));
}));
contentRouter.put("/:campaignId/items/:id", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  res.json(await items.updateItemDefinition(pid(req), id(req), parseBody(ItemDefinitionInputSchema, req.body)));
}));
contentRouter.delete("/:campaignId/items/:id", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  await items.deleteItemDefinition(pid(req), id(req));
  res.json({ ok: true });
}));
contentRouter.post("/:campaignId/items/bulk", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  res.json(await items.bulkUpdateItemDefinitions(pid(req), parseBody(ItemBulkSchema, req.body)));
}));
contentRouter.post("/:campaignId/items/grant", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  res.json(await items.grantItem(pid(req), req.user.id, parseBody(GrantItemSchema, req.body)));
}));

// City maps: everyone reads, pings and keeps private notes; the DM edits the map, its locations, zones and the crew marker
const viewer = (req: AuthedRequest, isDm: boolean) => ({ userId: req.user.id, isDm });
const sub = (req: AuthedRequest, key: string) => req.params[key] as string;
contentRouter.get("/:campaignId/maps", wrap<AuthedRequest>(async (req, res) => {
  const m = await requireMember(pid(req), req.user.id);
  res.json(await maps.listMaps(pid(req), viewer(req, m.isDm)));
}));
contentRouter.put("/:campaignId/maps/:id", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  res.json(await maps.updateMap(pid(req), id(req), parseBody(MapInputSchema, req.body), viewer(req, true)));
}));
contentRouter.put("/:campaignId/maps/:id/party", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  res.json(await maps.setParty(pid(req), id(req), parseBody(MapPartySchema, req.body), viewer(req, true)));
}));
contentRouter.post("/:campaignId/maps/:id/ping", wrap<AuthedRequest>(async (req, res) => {
  const m = await requireMember(pid(req), req.user.id);
  await maps.ping(pid(req), id(req), parseBody(MapPingSchema, req.body), { id: req.user.id, name: req.user.username }, m.isDm);
  res.json({ ok: true });
}));
contentRouter.post("/:campaignId/maps/:id/locations", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  res.status(201).json(await maps.createLocation(pid(req), id(req), parseBody(MapLocationInputSchema, req.body)));
}));
contentRouter.put("/:campaignId/maps/:id/locations/:locationId", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  res.json(await maps.updateLocation(pid(req), id(req), sub(req, "locationId"), parseBody(MapLocationInputSchema, req.body), viewer(req, true)));
}));
contentRouter.delete("/:campaignId/maps/:id/locations/:locationId", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  await maps.deleteLocation(pid(req), id(req), sub(req, "locationId"));
  res.json({ ok: true });
}));
contentRouter.put("/:campaignId/maps/:id/locations/:locationId/note", wrap<AuthedRequest>(async (req, res) => {
  const m = await requireMember(pid(req), req.user.id);
  res.json(await maps.setNote(pid(req), id(req), sub(req, "locationId"), parseBody(MapNoteSchema, req.body), viewer(req, m.isDm)));
}));
contentRouter.post("/:campaignId/maps/:id/territories", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  res.status(201).json(await maps.createTerritory(pid(req), id(req), parseBody(MapTerritoryInputSchema, req.body)));
}));
contentRouter.put("/:campaignId/maps/:id/territories/:territoryId", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  res.json(await maps.updateTerritory(pid(req), id(req), sub(req, "territoryId"), parseBody(MapTerritoryInputSchema, req.body)));
}));
contentRouter.delete("/:campaignId/maps/:id/territories/:territoryId", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  await maps.deleteTerritory(pid(req), id(req), sub(req, "territoryId"));
  res.json({ ok: true });
}));

// Netrunner shards
contentRouter.get("/:campaignId/shards", wrap<AuthedRequest>(async (req, res) => {
  const m = await requireMember(pid(req), req.user.id);
  res.json(await shards.listShards(pid(req), { userId: req.user.id, isDm: m.isDm }));
}));
contentRouter.post("/:campaignId/shards", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  res.status(201).json(await shards.createShard(pid(req), parseBody(ShardInputSchema, req.body)));
}));
contentRouter.put("/:campaignId/shards/:id", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  res.json(await shards.updateShard(pid(req), id(req), parseBody(ShardInputSchema, req.body)));
}));
contentRouter.delete("/:campaignId/shards/:id", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  await shards.deleteShard(pid(req), id(req));
  res.json({ ok: true });
}));

// Conditions
contentRouter.get("/:campaignId/conditions", wrap<AuthedRequest>(async (req, res) => {
  await requireMember(pid(req), req.user.id);
  res.json(await conditions.listConditionDefinitions(pid(req)));
}));
contentRouter.post("/:campaignId/conditions", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  res.status(201).json(await conditions.createConditionDefinition(pid(req), parseBody(ConditionDefinitionInputSchema, req.body)));
}));
contentRouter.put("/:campaignId/conditions/:id", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  res.json(await conditions.updateConditionDefinition(pid(req), id(req), parseBody(ConditionDefinitionInputSchema, req.body)));
}));
contentRouter.delete("/:campaignId/conditions/:id", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  await conditions.deleteConditionDefinition(pid(req), id(req));
  res.json({ ok: true });
}));

// Abilities
contentRouter.get("/:campaignId/abilities", wrap<AuthedRequest>(async (req, res) => {
  await requireMember(pid(req), req.user.id);
  res.json(await progression.listAbilities(pid(req)));
}));
contentRouter.post("/:campaignId/abilities", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  res.status(201).json(await progression.createAbility(pid(req), parseBody(AbilityInputSchema, req.body)));
}));
contentRouter.put("/:campaignId/abilities/:id", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  res.json(await progression.updateAbility(pid(req), id(req), parseBody(AbilityInputSchema, req.body)));
}));
contentRouter.delete("/:campaignId/abilities/:id", wrap<AuthedRequest>(async (req, res) => {
  await requireDm(pid(req), req.user.id);
  await progression.deleteAbility(pid(req), id(req));
  res.json({ ok: true });
}));
