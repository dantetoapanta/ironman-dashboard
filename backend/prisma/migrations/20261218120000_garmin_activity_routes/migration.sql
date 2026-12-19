-- Additive: GPS route line (encoded polyline) for outdoor activities.
ALTER TABLE "GarminActivity" ADD COLUMN "routePolyline" TEXT,
ADD COLUMN "routeChecked" BOOLEAN NOT NULL DEFAULT false;
