-- Pattern charts: finished garment measurements, and ranges (requirements
-- Section 6, CAP-4).
--
-- 1. Patterns get a "Finished garment measurements" chart: one entry per
--    size, view, and measurement, such as finished bust or back length.
-- 2. Body measurement and finished measurement entries can be a range, such
--    as "84-88 cm": amount holds the top, amount_min the bottom, and
--    original_text what was printed (UNIT-1).
--
-- Charts live in the pattern's attributes (JSONB), so this only adds the
-- attribute definition and updates the documented field lists. No item data
-- changes. seed.sql sets the same for new projects. Safe to run more than once.

insert into public.attribute_definitions
  (item_type_id, key, label, data_type, is_multi_value, list_key, allowed_units, config, sort_order)
select it.id, 'finished_measurements', 'Finished garment measurements', 'structured', true, null, null,
  '{"shape": "finished_measurement_entry", "fields": ["size", "view", "measurement", "amount", "amount_min", "unit", "original_text"]}'::jsonb,
  14
from public.item_types it
join public.collection_types c on c.id = it.collection_type_id and c.key = 'sewing'
where it.key = 'pattern'
on conflict (item_type_id, key) do nothing;

update public.attribute_definitions d
set config = jsonb_set(
  d.config,
  '{fields}',
  '["size", "measurement_type", "amount", "amount_min", "unit", "original_text"]'::jsonb
)
from public.item_types it
join public.collection_types c on c.id = it.collection_type_id and c.key = 'sewing'
where d.item_type_id = it.id
  and it.key = 'pattern'
  and d.key = 'body_measurement_chart';
