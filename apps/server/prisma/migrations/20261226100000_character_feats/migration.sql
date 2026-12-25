-- Feats on the sheet: name, text and optional passive effects, stored with the character like its trackers.
ALTER TABLE "Character" ADD COLUMN "feats" JSONB NOT NULL DEFAULT '[]';
