-- Interactive maps: crew marker, travel links, links to entries and missions, drawn territories, private notes.
ALTER TABLE "CampaignMap" ADD COLUMN "partyX" DOUBLE PRECISION, ADD COLUMN "partyY" DOUBLE PRECISION, ADD COLUMN "seedVersion" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "MapLocation" ADD COLUMN "linkMapId" TEXT, ADD COLUMN "entryIds" JSONB NOT NULL DEFAULT '[]', ADD COLUMN "missionIds" JSONB NOT NULL DEFAULT '[]';
CREATE TABLE "MapTerritory" (
    "id" TEXT NOT NULL,
    "mapId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT 'crimson',
    "points" JSONB NOT NULL,
    "controlPercent" DOUBLE PRECISION,
    "summary" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "visibleToPlayers" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MapTerritory_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "MapNote" (
    "id" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "MapNote_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "MapTerritory_mapId_idx" ON "MapTerritory"("mapId");
CREATE UNIQUE INDEX "MapNote_locationId_userId_key" ON "MapNote"("locationId", "userId");
ALTER TABLE "MapTerritory" ADD CONSTRAINT "MapTerritory_mapId_fkey" FOREIGN KEY ("mapId") REFERENCES "CampaignMap"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MapNote" ADD CONSTRAINT "MapNote_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "MapLocation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
