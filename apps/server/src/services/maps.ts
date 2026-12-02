import type { CampaignMapDto, MapInput, MapLocationDto, MapLocationInput, MapLocationKind, MapNoteInput, MapPartyInput, MapPingInput, MapTerritoryColor, MapTerritoryDto, MapTerritoryInput } from "@neom/shared";
import type { Prisma } from "@prisma/client";
import { DEFAULT_MAPS, MAP_SEED_VERSION, RETIRED_TERRITORY_PINS } from "../catalog/maps.js";
import { prisma } from "../db.js";
import { notFound, ruleViolation } from "../errors.js";
import { emitToCampaign } from "../realtime/io.js";

type Viewer = { userId: string; isDm: boolean };
const include = (userId: string) => ({ locations: { orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }], include: { notes: { where: { userId } } } }, territories: { orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }] } });
type MapRow = Prisma.CampaignMapGetPayload<{ include: ReturnType<typeof include> }>;
type LocationRow = Prisma.MapLocationGetPayload<{ include: { notes: true } }> | (Prisma.MapLocationGetPayload<Record<string, never>> & { notes?: { body: string }[] });
type TerritoryRow = Prisma.MapTerritoryGetPayload<Record<string, never>>;

const ids = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const round = (n: number) => Math.round(n * 100) / 100;
const toLocationDto = (l: LocationRow): MapLocationDto => ({
  id: l.id,
  mapId: l.mapId,
  name: l.name,
  kind: l.kind as MapLocationKind,
  x: l.x,
  y: l.y,
  summary: l.summary,
  controlledBy: l.controlledBy,
  description: l.description,
  visibleToPlayers: l.visibleToPlayers,
  linkMapId: l.linkMapId,
  entryIds: ids(l.entryIds),
  missionIds: ids(l.missionIds),
  myNote: l.notes?.[0]?.body ?? "",
});
const toTerritoryDto = (t: TerritoryRow): MapTerritoryDto => ({ id: t.id, mapId: t.mapId, name: t.name, color: t.color as MapTerritoryColor, points: (Array.isArray(t.points) ? t.points : []) as [number, number][], controlPercent: t.controlPercent, summary: t.summary, description: t.description, visibleToPlayers: t.visibleToPlayers });
const toMapDto = (m: MapRow, isDm: boolean): CampaignMapDto => ({
  id: m.id,
  campaignId: m.campaignId,
  slug: m.slug,
  name: m.name,
  subtitle: m.subtitle,
  description: m.description,
  imageUrl: m.imageUrl,
  width: m.width,
  height: m.height,
  visibleToPlayers: m.visibleToPlayers,
  sortOrder: m.sortOrder,
  locations: m.locations.filter((l) => isDm || l.visibleToPlayers).map(toLocationDto),
  territories: m.territories.filter((t) => isDm || t.visibleToPlayers).map(toTerritoryDto),
  party: m.partyX !== null && m.partyY !== null ? { x: m.partyX, y: m.partyY } : null,
});

/**
 * Built-in maps a campaign does not have yet are created with their locations, and maps from an earlier release
 * are brought up to date once (territories, travel links). (campaignId, slug) is unique and the version bump is
 * conditional, so two readers arriving together cannot double anything; what the DM edited is never rewritten.
 */
async function ensureDefaultMaps(campaignId: string) {
  const existing = await prisma.campaignMap.findMany({ where: { campaignId }, select: { id: true, slug: true, seedVersion: true } });
  const have = new Set(existing.map((m) => m.slug));
  const missing = DEFAULT_MAPS.filter((d) => !have.has(d.slug));
  if (missing.length === 0 && existing.every((m) => m.seedVersion >= MAP_SEED_VERSION || !DEFAULT_MAPS.some((d) => d.slug === m.slug))) return;
  for (const d of missing) {
    try {
      await prisma.campaignMap.create({
        data: {
          campaignId,
          slug: d.slug,
          name: d.name,
          subtitle: d.subtitle,
          description: d.description,
          imageUrl: d.imageUrl,
          width: d.width,
          height: d.height,
          sortOrder: DEFAULT_MAPS.indexOf(d),
          locations: { create: d.locations.map((l) => ({ name: l.name, kind: l.kind, x: round((l.px[0] / d.width) * 100), y: round((l.px[1] / d.height) * 100), summary: l.summary ?? "", controlledBy: l.controlledBy ?? "", description: l.description ?? "" })) },
        },
      });
    } catch (e) {
      // P2002: someone else created it in the meantime.
      if ((e as { code?: string }).code !== "P2002") throw e;
    }
  }
  const maps = await prisma.campaignMap.findMany({ where: { campaignId }, select: { id: true, slug: true, seedVersion: true } });
  const bySlug = new Map(maps.map((m) => [m.slug, m.id]));
  for (const m of maps) {
    const d = DEFAULT_MAPS.find((x) => x.slug === m.slug);
    if (!d || m.seedVersion >= MAP_SEED_VERSION) continue;
    // Whoever bumps the version does the upgrade.
    const claimed = await prisma.campaignMap.updateMany({ where: { id: m.id, seedVersion: m.seedVersion }, data: { seedVersion: MAP_SEED_VERSION } });
    if (claimed.count === 0) continue;
    if (d.territories.length > 0 && (await prisma.mapTerritory.count({ where: { mapId: m.id } })) === 0) {
      await prisma.mapTerritory.createMany({ data: d.territories.map((t) => ({ mapId: m.id, name: t.name, color: t.color, controlPercent: t.controlPercent, summary: t.summary, points: t.px.map(([x, y]) => [round((x / d.width) * 100), round((y / d.height) * 100)]) })) });
      // The zone pins of the first release say the same thing: drop the ones nobody rewrote or linked.
      await prisma.mapLocation.deleteMany({ where: { mapId: m.id, kind: "territory", name: { in: RETIRED_TERRITORY_PINS[d.slug] ?? [] }, description: { startsWith: "Controls roughly" }, notes: { none: {} } } });
    }
    for (const l of d.locations) {
      const target = l.linkSlug ? bySlug.get(l.linkSlug) : undefined;
      if (target) await prisma.mapLocation.updateMany({ where: { mapId: m.id, name: l.name, linkMapId: null }, data: { linkMapId: target } });
    }
  }
}

/** The DM sees every map, pin and zone; players see the published ones. Private notes are the viewer's own. */
export async function listMaps(campaignId: string, viewer: Viewer): Promise<CampaignMapDto[]> {
  await ensureDefaultMaps(campaignId);
  const rows = await prisma.campaignMap.findMany({ where: viewer.isDm ? { campaignId } : { campaignId, visibleToPlayers: true }, include: include(viewer.userId), orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
  return rows.map((m) => toMapDto(m, viewer.isDm));
}

async function requireMap(campaignId: string, mapId: string) {
  const map = await prisma.campaignMap.findFirst({ where: { id: mapId, campaignId } });
  if (!map) throw notFound("Map");
  return map;
}
const changed = (campaignId: string) => emitToCampaign(campaignId, "content.updated", { campaignId, kind: "maps" });

export async function updateMap(campaignId: string, mapId: string, input: MapInput, viewer: Viewer): Promise<CampaignMapDto> {
  await requireMap(campaignId, mapId);
  const row = await prisma.campaignMap.update({ where: { id: mapId }, data: input, include: include(viewer.userId) });
  changed(campaignId);
  return toMapDto(row, true);
}

/** The crew is on one map at a time: placing the marker takes it off every other map. */
export async function setParty(campaignId: string, mapId: string, input: MapPartyInput, viewer: Viewer): Promise<CampaignMapDto> {
  await requireMap(campaignId, mapId);
  const p = input.position;
  const row = await prisma.$transaction(async (tx) => {
    if (p) await tx.campaignMap.updateMany({ where: { campaignId, id: { not: mapId } }, data: { partyX: null, partyY: null } });
    return tx.campaignMap.update({ where: { id: mapId }, data: { partyX: p ? round(p.x) : null, partyY: p ? round(p.y) : null }, include: include(viewer.userId) });
  });
  changed(campaignId);
  return toMapDto(row, true);
}

const lastPing = new Map<string, number>();
/** Flash a spot for everyone looking at the maps. Nothing is stored. */
export async function ping(campaignId: string, mapId: string, input: MapPingInput, user: { id: string; name: string }, isDm: boolean): Promise<void> {
  const map = await requireMap(campaignId, mapId);
  if (!isDm && !map.visibleToPlayers) throw notFound("Map");
  const now = Date.now();
  if (now - (lastPing.get(user.id) ?? 0) < 700) throw ruleViolation("Easy on the pings");
  lastPing.set(user.id, now);
  emitToCampaign(campaignId, "map.ping", { campaignId, mapId, x: round(input.x), y: round(input.y), userId: user.id, name: user.name });
}

async function locationData(campaignId: string, mapId: string, input: MapLocationInput) {
  if (input.linkMapId) {
    if (input.linkMapId === mapId) throw ruleViolation("A location cannot lead to its own map");
    await requireMap(campaignId, input.linkMapId);
  }
  return { ...input, x: round(input.x), y: round(input.y), entryIds: [...new Set(input.entryIds)], missionIds: [...new Set(input.missionIds)] };
}

export async function createLocation(campaignId: string, mapId: string, input: MapLocationInput): Promise<MapLocationDto> {
  await requireMap(campaignId, mapId);
  const row = await prisma.mapLocation.create({ data: { mapId, ...(await locationData(campaignId, mapId, input)) } });
  changed(campaignId);
  return toLocationDto(row);
}

export async function updateLocation(campaignId: string, mapId: string, locationId: string, input: MapLocationInput, viewer: Viewer): Promise<MapLocationDto> {
  await requireMap(campaignId, mapId);
  const existing = await prisma.mapLocation.findFirst({ where: { id: locationId, mapId } });
  if (!existing) throw notFound("Location");
  const row = await prisma.mapLocation.update({ where: { id: locationId }, data: await locationData(campaignId, mapId, input), include: { notes: { where: { userId: viewer.userId } } } });
  changed(campaignId);
  return toLocationDto(row);
}

export async function deleteLocation(campaignId: string, mapId: string, locationId: string): Promise<void> {
  await requireMap(campaignId, mapId);
  const existing = await prisma.mapLocation.findFirst({ where: { id: locationId, mapId } });
  if (!existing) throw notFound("Location");
  await prisma.mapLocation.delete({ where: { id: locationId } });
  changed(campaignId);
}

/** A member's private note on a location they can see. Only they ever read it; an empty body removes it. */
export async function setNote(campaignId: string, mapId: string, locationId: string, input: MapNoteInput, viewer: Viewer): Promise<MapLocationDto> {
  const map = await requireMap(campaignId, mapId);
  const location = await prisma.mapLocation.findFirst({ where: { id: locationId, mapId } });
  if (!location || (!viewer.isDm && (!map.visibleToPlayers || !location.visibleToPlayers))) throw notFound("Location");
  const body = input.body.trim();
  if (body) await prisma.mapNote.upsert({ where: { locationId_userId: { locationId, userId: viewer.userId } }, create: { locationId, userId: viewer.userId, body }, update: { body } });
  else await prisma.mapNote.deleteMany({ where: { locationId, userId: viewer.userId } });
  return toLocationDto({ ...location, notes: body ? [{ body }] : [] });
}

const territoryData = (input: MapTerritoryInput) => ({ ...input, points: input.points.map(([x, y]) => [round(x), round(y)]) });

export async function createTerritory(campaignId: string, mapId: string, input: MapTerritoryInput): Promise<MapTerritoryDto> {
  await requireMap(campaignId, mapId);
  const row = await prisma.mapTerritory.create({ data: { mapId, ...territoryData(input) } });
  changed(campaignId);
  return toTerritoryDto(row);
}

export async function updateTerritory(campaignId: string, mapId: string, territoryId: string, input: MapTerritoryInput): Promise<MapTerritoryDto> {
  await requireMap(campaignId, mapId);
  const existing = await prisma.mapTerritory.findFirst({ where: { id: territoryId, mapId } });
  if (!existing) throw notFound("Territory");
  const row = await prisma.mapTerritory.update({ where: { id: territoryId }, data: territoryData(input) });
  changed(campaignId);
  return toTerritoryDto(row);
}

export async function deleteTerritory(campaignId: string, mapId: string, territoryId: string): Promise<void> {
  await requireMap(campaignId, mapId);
  const existing = await prisma.mapTerritory.findFirst({ where: { id: territoryId, mapId } });
  if (!existing) throw notFound("Territory");
  await prisma.mapTerritory.delete({ where: { id: territoryId } });
  changed(campaignId);
}
