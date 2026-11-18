CREATE TYPE "ResetInterval" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY');
ALTER TABLE "counters" ADD COLUMN "reset_interval" "ResetInterval",
    ADD COLUMN "reset_zone" VARCHAR(64),
    ADD COLUMN "period_start" TIMESTAMP(3);
