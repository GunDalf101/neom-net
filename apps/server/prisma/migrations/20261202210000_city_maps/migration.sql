-- City maps with clickable, DM-editable locations.
CREATE TABLE "CampaignMap" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "subtitle" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "imageUrl" TEXT NOT NULL,
    "width" INTEGER NOT NULL DEFAULT 1536,
    "height" INTEGER NOT NULL DEFAULT 1024,
    "visibleToPlayers" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CampaignMap_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "MapLocation" (
    "id" TEXT NOT NULL,
    "mapId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'landmark',
    "x" DOUBLE PRECISION NOT NULL,
    "y" DOUBLE PRECISION NOT NULL,
    "summary" TEXT NOT NULL DEFAULT '',
    "controlledBy" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "visibleToPlayers" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MapLocation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CampaignMap_campaignId_slug_key" ON "CampaignMap"("campaignId", "slug");
CREATE INDEX "CampaignMap_campaignId_idx" ON "CampaignMap"("campaignId");
CREATE INDEX "MapLocation_mapId_idx" ON "MapLocation"("mapId");
ALTER TABLE "CampaignMap" ADD CONSTRAINT "CampaignMap_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MapLocation" ADD CONSTRAINT "MapLocation_mapId_fkey" FOREIGN KEY ("mapId") REFERENCES "CampaignMap"("id") ON DELETE CASCADE ON UPDATE CASCADE;
