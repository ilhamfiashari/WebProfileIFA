-- This legacy homepage entry used one Indonesian description for both locales.
-- Use the localized defaults unless the stored pair has been edited.
UPDATE "StaticPageSeo"
SET "title" = NULL, "description" = NULL, "updatedAt" = CURRENT_TIMESTAMP
WHERE "pageKey" = 'home'
  AND "title" = 'Home'
  AND "description" = 'Ilham Firman Ashari — dosen Informatika di Institut Teknologi Sumatera (ITERA), fokus pada keamanan siber, IoT, dan pengembangan web/mobile.';
