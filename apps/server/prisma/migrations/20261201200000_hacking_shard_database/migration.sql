-- The Neon City Hacking Shard Database replaces the 5e-equivalent spellbook.
-- Catalog rows of the old spellbook all carried a 5e equivalent: those go. Shards the DM wrote by hand are kept and converted.
DELETE FROM "ShardDefinition" WHERE "equivalent" <> '';

ALTER TABLE "ShardDefinition"
  ADD COLUMN "category" TEXT NOT NULL DEFAULT 'Combat',
  ADD COLUMN "access" TEXT NOT NULL DEFAULT 'ALL',
  ADD COLUMN "price" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "dropChance" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "maxSlot" INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN "upcasts" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "notes" TEXT NOT NULL DEFAULT '';

UPDATE "ShardDefinition" SET
  "category" = CASE "school" WHEN 'offensive' THEN 'Combat' WHEN 'illusionist' THEN 'Illusion' WHEN 'controller' THEN 'Control' ELSE 'Support' END,
  "notes" = "description",
  "ramCost" = LEAST("ramCost", 5);

ALTER TABLE "ShardDefinition"
  DROP COLUMN "school",
  DROP COLUMN "tier",
  DROP COLUMN "action",
  DROP COLUMN "range",
  DROP COLUMN "duration",
  DROP COLUMN "equivalent",
  DROP COLUMN "description";

-- Sheets forget the shards that no longer exist.
UPDATE "Character" c SET
  "shardIds" = COALESCE((SELECT jsonb_agg(x) FROM jsonb_array_elements_text(c."shardIds") AS x WHERE x IN (SELECT "id" FROM "ShardDefinition")), '[]'::jsonb),
  "version" = c."version" + 1
WHERE jsonb_typeof(c."shardIds") = 'array' AND jsonb_array_length(c."shardIds") > 0;

-- No slot above level 5 exists in this ruleset.
UPDATE "Character" SET
  "shardSlots" = "shardSlots" - '6' - '7' - '8' - '9',
  "shardSlotsUsed" = "shardSlotsUsed" - '6' - '7' - '8' - '9'
WHERE "shardSlots" ?| ARRAY['6','7','8','9'] OR "shardSlotsUsed" ?| ARRAY['6','7','8','9'];
