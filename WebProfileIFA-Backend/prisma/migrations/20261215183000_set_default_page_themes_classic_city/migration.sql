-- Ensure default public page themes open Beranda on Classic ("classic")
-- and Tentang Saya on Cyberpunk City ("city") while keeping all themes enabled.
INSERT INTO "SiteSetting" ("key", "value", "updatedAt")
VALUES (
  'pageThemes',
  '{"home":{"enabled":["classic","window"],"default":"classic"},"about":{"enabled":["city","ocean"],"default":"city"}}',
  CURRENT_TIMESTAMP
)
ON CONFLICT("key") DO UPDATE SET
  "value" = '{"home":{"enabled":["classic","window"],"default":"classic"},"about":{"enabled":["city","ocean"],"default":"city"}}',
  "updatedAt" = CURRENT_TIMESTAMP;
