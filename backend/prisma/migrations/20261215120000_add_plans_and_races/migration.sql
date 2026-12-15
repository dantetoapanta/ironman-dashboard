-- Multiple plans: archive the existing 21-week plan (kept, viewable) and make room for the 2027 plan.
-- Additive and backward compatible: new columns are nullable/defaulted, old rows are backfilled into an ARCHIVED plan.

-- DropIndex
DROP INDEX "Phase_order_key";

-- DropIndex
DROP INDEX "Week_weekNumber_key";

-- AlterTable
ALTER TABLE "Phase" ADD COLUMN     "kind" TEXT,
ADD COLUMN     "planId" INTEGER;

-- AlterTable
ALTER TABLE "Week" ADD COLUMN     "bikeHours" DOUBLE PRECISION,
ADD COLUMN     "kind" TEXT,
ADD COLUMN     "longRideMi" DOUBLE PRECISION,
ADD COLUMN     "longRunMi" DOUBLE PRECISION,
ADD COLUMN     "planId" INTEGER,
ADD COLUMN     "provisional" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "strengthCount" INTEGER,
ADD COLUMN     "totalHours" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "Plan" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,

    CONSTRAINT "Plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Race" (
    "id" SERIAL NOT NULL,
    "planId" INTEGER,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "location" TEXT NOT NULL,
    "locationKey" TEXT,
    "distance" TEXT,
    "priority" TEXT NOT NULL DEFAULT 'A',
    "goals" TEXT,
    "recommended" TEXT,
    "notes" TEXT,
    "result" TEXT,
    "decisionDate" TIMESTAMP(3),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Race_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Plan_key_key" ON "Plan"("key");

-- CreateIndex
CREATE UNIQUE INDEX "Race_key_key" ON "Race"("key");

-- CreateIndex
CREATE UNIQUE INDEX "Phase_planId_order_key" ON "Phase"("planId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "Week_planId_weekNumber_key" ON "Week"("planId", "weekNumber");

-- AddForeignKey
ALTER TABLE "Phase" ADD CONSTRAINT "Phase_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Week" ADD CONSTRAINT "Week_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Race" ADD CONSTRAINT "Race_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Backfill: the existing weeks/phases become the ARCHIVED "2026-703-florida" plan (only if any exist).
INSERT INTO "Plan" ("key", "name", "startDate", "endDate", "status", "notes")
SELECT '2026-703-florida',
       'IRONMAN 70.3 Florida build (Jul 20 - Dec 13, 2026)',
       MIN("startDate"), MAX("endDate"), 'ARCHIVED',
       'Archived Dec 2026 after the race. Original 21-week plan, kept intact for reference.'
FROM "Week"
HAVING COUNT(*) > 0;

UPDATE "Phase" SET "planId" = (SELECT "id" FROM "Plan" WHERE "key" = '2026-703-florida')
WHERE "planId" IS NULL AND EXISTS (SELECT 1 FROM "Plan" WHERE "key" = '2026-703-florida');

UPDATE "Week" SET "planId" = (SELECT "id" FROM "Plan" WHERE "key" = '2026-703-florida')
WHERE "planId" IS NULL AND EXISTS (SELECT 1 FROM "Plan" WHERE "key" = '2026-703-florida');

UPDATE "Phase" SET "kind" = CASE "name"
  WHEN 'Reconstruction' THEN 'RECOVERY' WHEN 'Base' THEN 'BASE' WHEN 'Build' THEN 'BUILD'
  WHEN 'Peak' THEN 'PEAK' WHEN 'Taper' THEN 'TAPER' ELSE NULL END
WHERE "kind" IS NULL;
