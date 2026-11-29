-- Titles for items with no name (requirements Section 6).
--
-- An item with no name shows a title built from some of its details, such
-- as "Navy cotton lawn fabric". This marks which attributes make up each
-- sewing item type's title, and in what order, in attribute_definitions.config:
--
--   "title": 1, 2, ...       the attribute's place in the title
--   "title_names_type": true the value names the thing, such as an other
--                            notion's type ("elastic"), so the item type
--                            isn't added after it
--
-- Data only, no schema change. seed.sql sets the same values for new
-- projects. Safe to run more than once.
--
-- Covers ARCH-2 (collection-type details live in data, not code).

update public.attribute_definitions d
set config = d.config || t.title::jsonb
from public.item_types it
join public.collection_types c on c.id = it.collection_type_id and c.key = 'sewing'
join (values
  ('fabric',       'color',          '{"title": 1}'),
  ('fabric',       'fiber',          '{"title": 2}'),
  ('fabric',       'fabric_type',    '{"title": 3}'),
  ('pattern',      'brand',          '{"title": 1}'),
  ('pattern',      'pattern_number', '{"title": 2}'),
  ('pattern',      'pattern_name',   '{"title": 3}'),
  ('interfacing',  'weight',         '{"title": 1}'),
  ('interfacing',  'application',    '{"title": 2}'),
  ('thread',       'color',          '{"title": 1}'),
  ('thread',       'fiber',          '{"title": 2}'),
  ('zipper',       'color',          '{"title": 1}'),
  ('zipper',       'zipper_type',    '{"title": 2}'),
  ('buttons',      'color',          '{"title": 1}'),
  ('buttons',      'button_type',    '{"title": 2}'),
  ('other_notion', 'color',          '{"title": 1}'),
  ('other_notion', 'notion_type',    '{"title": 2, "title_names_type": true}')
) as t (item_type_key, attribute_key, title) on t.item_type_key = it.key
where d.item_type_id = it.id
  and d.key = t.attribute_key;
