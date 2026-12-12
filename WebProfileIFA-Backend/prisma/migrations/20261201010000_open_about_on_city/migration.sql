-- Change the opening scene for existing sites that offer both flight environments.
UPDATE "SiteSetting"
SET "value" = json_set("value", '$.about.default', 'city'),
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'pageThemes'
  AND CASE WHEN json_valid("value") THEN
    json_extract("value", '$.about.default') = 'ocean'
    AND EXISTS (
      SELECT 1 FROM json_each("SiteSetting"."value", '$.about.enabled') AS theme
      WHERE theme.value = 'city'
    )
  ELSE 0 END;
