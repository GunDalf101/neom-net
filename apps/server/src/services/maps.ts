import type { CampaignMapDto, MapInput, MapLocationDto, MapLocationInput, MapLocationKind } from "@neom/shared";
import type { Prisma } from "@prisma/client";
import { DEFAULT_MAPS } from "../catalog/maps.js";
import { prisma } from "../db.js";
import { notFound } from "../errors.js";
import { emitToCampaign } from "../realtime/io.js";

type MapRow = Prisma.CampaignMapGetPayload<{ include: { locations: true } }>;
type LocationRow = MapRow["locations"][number];

const toLocationDto = (l: LocationRow): MapLocationDto => ({ id: l.id, mapId: l.mapId, name: l.name, kind: l.kind as MapLocationKind, x: l.x, y: l.y, summary: l.summary, controlledBy: l.controlledBy, description: l.description, visibleToPlayers: l.visibleToPlayers });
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
});
const round = (n: number) => Math.round(n * 100) / 100;

/**
 * Built-in maps a campaign does not have yet are created with their locations. (campaignId, slug) is unique, so
 * two readers arriving together cannot double a map; a map the DM already has is never touched again.
 */
async function ensureDefaultMaps(campaignId: string) {
  const have = new Set((await prisma.campaignMap.findMany({ where: { campaignId }, select: { slug: true } })).map((m) => m.slug));
  for (const [i, d] of DEFAULT_MAPS.entries()) {
    if (have.has(d.slug)) continue;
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
          sortOrder: i,
          locations: { create: d.locations.map((l) => ({ name: l.name, kind: l.kind, x: round((l.px[0] / d.width) * 100), y: round((l.px[1] / d.height) * 100), summary: l.summary ?? "", controlledBy: l.controlledBy ?? "", description: l.description ?? "" })) },
        },
      });
    } catch (e) {
      // P2002: someone else created it in the meantime.
      if ((e as { code?: string }).code !== "P2002") throw e;
    }
  }
}

/** The DM sees every map and pin; players see the published ones. */
export async function listMaps(campaignId: string, isDm: boolean): Promise<CampaignMapDto[]> {
  await ensureDefaultMaps(campaignId);
  const rows = await prisma.campaignMap.findMany({ where: isDm ? { campaignId } : { campaignId, visibleToPlayers: true }, include: { locations: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] } }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
  return rows.map((m) => toMapDto(m, isDm));
}

async function requireMap(campaignId: string, mapId: string) {
  const map = await prisma.campaignMap.findFirst({ where: { id: mapId, campaignId } });
  if (!map) throw notFound("Map");
  return map;
}
const changed = (campaignId: string) => emitToCampaign(campaignId, "content.updated", { campaignId, kind: "maps" });

export async function updateMap(campaignId: string, mapId: string, input: MapInput): Promise<CampaignMapDto> {
  await requireMap(campaignId, mapId);
  const row = await prisma.campaignMap.update({ where: { id: mapId }, data: input, include: { locations: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] } } });
  changed(campaignId);
  return toMapDto(row, true);
}

export async function createLocation(campaignId: string, mapId: string, input: MapLocationInput): Promise<MapLocationDto> {
  await requireMap(campaignId, mapId);
  const row = await prisma.mapLocation.create({ data: { mapId, ...input, x: round(input.x), y: round(input.y) } });
  changed(campaignId);
  return toLocationDto(row);
}

export async function updateLocation(campaignId: string, mapId: string, locationId: string, input: MapLocationInput): Promise<MapLocationDto> {
  await requireMap(campaignId, mapId);
  const existing = await prisma.mapLocation.findFirst({ where: { id: locationId, mapId } });
  if (!existing) throw notFound("Location");
  const row = await prisma.mapLocation.update({ where: { id: locationId }, data: { ...input, x: round(input.x), y: round(input.y) } });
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
