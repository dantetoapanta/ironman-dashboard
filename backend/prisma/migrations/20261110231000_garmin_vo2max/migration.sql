-- VO2 max from Garmin: per activity, and the latest value per day.
ALTER TABLE "GarminActivity" ADD COLUMN "vo2Max" DOUBLE PRECISION;
ALTER TABLE "DailyMetric" ADD COLUMN "garminVo2Max" DOUBLE PRECISION;
