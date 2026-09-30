-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN "pastDueSince" TIMESTAMP(3);

-- Backfill: quem já está PAST_DUE ganha a carência a partir de agora (a data
-- real da falha não foi registrada antes desta coluna existir).
UPDATE "Tenant" SET "pastDueSince" = CURRENT_TIMESTAMP WHERE "status" = 'PAST_DUE';
