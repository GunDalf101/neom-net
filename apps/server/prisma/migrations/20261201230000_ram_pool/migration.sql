-- Slots convert to one RAM pool (a slot is worth its level) that is spent freely, so only the RAM spent is tracked.
ALTER TABLE "Character" ADD COLUMN "ramUsed" INTEGER NOT NULL DEFAULT 0;
UPDATE "Character" c SET "ramUsed" = COALESCE((SELECT SUM(e.key::int * (e.value)::int) FROM jsonb_each_text(c."shardSlotsUsed") AS e WHERE e.key ~ '^[0-9]+$' AND e.value ~ '^[0-9]+$'), 0)
WHERE jsonb_typeof(c."shardSlotsUsed") = 'object' AND c."shardSlotsUsed" <> '{}'::jsonb;
ALTER TABLE "Character" DROP COLUMN "shardSlotsUsed";
