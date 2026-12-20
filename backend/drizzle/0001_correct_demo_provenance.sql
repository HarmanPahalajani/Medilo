UPDATE "providers"
SET "verified" = false, "updated_at" = now()
WHERE "is_demo" = true AND "verified" = true;
--> statement-breakpoint

UPDATE "data_sources"
SET
  "name" = 'Synthetic provider-style tariff sample (demo)',
  "publisher" = 'Hackathon demo data',
  "type" = 'synthetic_demo',
  "description" = 'Invented price ranges formatted like a provider tariff for demonstration. No provider submitted these figures.',
  "updated_at" = now()
WHERE "name" = 'Provider-submitted illustrative tariff (demo)' AND "is_demo" = true;
--> statement-breakpoint

UPDATE "data_sources"
SET
  "name" = 'Synthetic regional benchmark (demo)',
  "publisher" = 'Hackathon demo data',
  "type" = 'synthetic_demo',
  "description" = 'Invented regional price ranges for demonstrating comparisons. Not based on a government, insurer or provider tariff.',
  "updated_at" = now()
WHERE "name" = 'Public scheme reference rates (illustrative)' AND "is_demo" = true;
