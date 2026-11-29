-- Yardage chart entries record what each amount is for (requirements Section 6).
--
-- Pattern yardage charts list separate amounts for the main fabric, contrast,
-- lining, and interfacing. Each entry now records that as "material", as
-- printed, and any nap note, such as "with nap". The chart lives in the
-- pattern's attributes (JSONB), so this only updates the documented field
-- list in attribute_definitions.config. No item data changes.
--
-- seed.sql sets the same list for new projects. Safe to run more than once.

update public.attribute_definitions d
set config = jsonb_set(
  d.config,
  '{fields}',
  '["material", "size", "view", "fabric_width", "nap", "amount", "unit", "original_text"]'::jsonb
)
from public.item_types it
join public.collection_types c on c.id = it.collection_type_id and c.key = 'sewing'
where d.item_type_id = it.id
  and it.key = 'pattern'
  and d.key = 'yardage_chart';
