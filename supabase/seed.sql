-- Sewing: item types, attributes, starting lists, and default rules.
-- From requirements Section 6 (attributes) and Section 7 (size, match, and
-- unit rules). Safe to run more than once: existing rows are left alone.
--
-- Run after the configuration tables migration. Starting values have no
-- user_id, so every user sees them.

begin;

-- ---------------------------------------------------------------------------
-- Craft
-- ---------------------------------------------------------------------------
insert into public.crafts (key, label, sort_order)
values ('sewing', 'Sewing', 1)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Item types
-- ---------------------------------------------------------------------------
insert into public.item_types (craft_id, key, label, is_consumable, allowed_statuses, sort_order)
select c.id, t.key, t.label, t.is_consumable, t.allowed_statuses, t.sort_order
from public.crafts c
cross join (values
  ('fabric',       'Fabric',       true,  array['wishlist','available','allocated','used','removed'], 1),
  ('pattern',      'Pattern',      false, array['wishlist','available','allocated','removed'],        2),
  ('interfacing',  'Interfacing',  true,  array['wishlist','available','allocated','used','removed'], 3),
  ('thread',       'Thread',       true,  array['wishlist','available','allocated','used','removed'], 4),
  ('zipper',       'Zipper',       true,  array['wishlist','available','allocated','used','removed'], 5),
  ('buttons',      'Buttons',      true,  array['wishlist','available','allocated','used','removed'], 6),
  ('other_notion', 'Other notion', true,  array['wishlist','available','allocated','used','removed'], 7)
) as t (key, label, is_consumable, allowed_statuses, sort_order)
where c.key = 'sewing'
on conflict (craft_id, key) do nothing;

-- ---------------------------------------------------------------------------
-- Attribute definitions
-- Columns: item type, key, label, data type, multi-value, list key,
-- allowed units, config, sort order.
-- ---------------------------------------------------------------------------
insert into public.attribute_definitions
  (item_type_id, key, label, data_type, is_multi_value, list_key, allowed_units, config, sort_order)
select it.id, a.key, a.label, a.data_type, a.is_multi_value, a.list_key, a.allowed_units, a.config::jsonb, a.sort_order
from public.item_types it
join public.crafts c on c.id = it.craft_id and c.key = 'sewing'
join (values
  -- Fabric
  ('fabric', 'fiber',          'Fiber',          'list',        true,  'fiber',              null::text[],                    '{}', 1),
  ('fabric', 'construction',   'Construction',   'list',        false, 'fabric_construction', null,                           '{}', 2),
  ('fabric', 'fabric_type',    'Fabric type',    'list',        false, 'fabric_type',        null,                            '{}', 3),
  ('fabric', 'color',          'Color',          'list',        true,  'color',              null,                            '{}', 4),
  ('fabric', 'print',          'Print',          'list',        false, 'print',              null,                            '{}', 5),
  ('fabric', 'yardage',        'Yardage',        'measurement', false, null,                 array['yd','m','in','cm'],       '{}', 6),
  ('fabric', 'width',          'Width',          'measurement', false, null,                 array['in','cm'],                '{}', 7),
  ('fabric', 'stretch_percent','% stretch',      'number',      false, null,                 null,                            '{"min": 0}', 8),
  ('fabric', 'weight',         'Weight',         'measurement', false, 'fabric_weight',      array['oz','gsm'],
     '{"accepts_label": true, "note": "Either a label from the list or an amount in oz or gsm"}', 9),
  ('fabric', 'purchase_link',  'Purchase link',  'url',         false, null,                 null,                            '{}', 10),

  -- Pattern
  ('pattern', 'brand',                  'Brand',                     'text',       false, null,           null, '{}', 1),
  ('pattern', 'pattern_name',           'Pattern name',              'text',       false, null,           null, '{}', 2),
  ('pattern', 'pattern_number',         'Pattern number',            'text',       false, null,           null, '{}', 3),
  ('pattern', 'format',                 'Format',                    'list',       false, 'pattern_format', null, '{}', 4),
  ('pattern', 'garment_type',           'Garment type',              'list',       true,  'garment_type', null, '{}', 5),
  ('pattern', 'garment_description',    'Other garment description', 'text',       true,  null,           null, '{}', 6),
  ('pattern', 'views',                  'Views',                     'structured', true,  null,           null,
     '{"shape": "view", "fields": ["label", "name"]}', 7),
  ('pattern', 'fabric_recommendations', 'Fabric recommendations',    'structured', true,  null,           null,
     '{"shape": "fabric_recommendation", "fields": ["fiber", "construction", "fabric_type", "stretch_percent", "weight", "view", "note"], "uses_attributes_of": "fabric"}', 8),
  ('pattern', 'yardage_chart',          'Yardage chart',             'structured', true,  null,           null,
     '{"shape": "yardage_entry", "fields": ["size", "view", "fabric_width", "amount", "unit", "original_text"]}', 9),
  ('pattern', 'body_measurement_chart', 'Body measurement chart',    'structured', true,  null,           null,
     '{"shape": "body_measurement_entry", "fields": ["size", "measurement_type", "amount", "unit", "original_text"], "measurement_type_list": "measurement_type"}', 10),
  ('pattern', 'notions_required',       'Notions required',          'structured', true,  null,           null,
     '{"shape": "notion_requirement", "fields": ["notion_type", "quantity", "measurements", "view", "note"]}', 11),
  ('pattern', 'sizes',                  'Sizes',                     'text',       true,  null,           null, '{}', 12),
  ('pattern', 'pattern_link',           'Pattern link',              'url',        false, null,           null, '{}', 13),

  -- Interfacing
  ('interfacing', 'application',  'Application',  'list',        false, 'interfacing_application',  null,                      '{}', 1),
  ('interfacing', 'construction', 'Construction', 'list',        false, 'interfacing_construction', null,                      '{}', 2),
  ('interfacing', 'weight',       'Weight',       'list',        false, 'interfacing_weight',       null,                      '{}', 3),
  ('interfacing', 'color',        'Color',        'list',        true,  'color',                    null,                      '{}', 4),
  ('interfacing', 'yardage',      'Yardage',      'measurement', false, null,                       array['yd','m','in','cm'], '{}', 5),
  ('interfacing', 'width',        'Width',        'measurement', false, null,                       array['in','cm'],          '{}', 6),

  -- Thread
  ('thread', 'color',  'Color',  'list',        true,  'color', null,                      '{}', 1),
  ('thread', 'fiber',  'Fiber',  'list',        false, 'fiber', null,                      '{}', 2),
  ('thread', 'length', 'Length', 'measurement', false, null,    array['yd','m'],           '{}', 3),

  -- Zipper
  ('zipper', 'color',       'Color',       'list',        true,  'color',           null,              '{}', 1),
  ('zipper', 'material',    'Material',    'list',        false, 'zipper_material', null,              '{}', 2),
  ('zipper', 'zipper_type', 'Zipper type', 'list',        false, 'zipper_type',     null,              '{}', 3),
  ('zipper', 'length',      'Length',      'measurement', false, null,              array['in','cm'],  '{}', 4),

  -- Buttons
  ('buttons', 'color',        'Color',           'list',        true,  'color',        null,                  '{}', 1),
  ('buttons', 'quantity',     'Quantity',        'number',      false, null,           null,                  '{"min": 0, "integer": true}', 2),
  ('buttons', 'diameter',     'Diameter',        'measurement', false, null,           array['in','mm','cm'], '{}', 3),
  ('buttons', 'button_type',  'Button type',     'list',        false, 'button_type',  null,                  '{}', 4),
  ('buttons', 'holes',        'Number of holes', 'list',        false, 'button_holes', null,                  '{}', 5),

  -- Other notion
  ('other_notion', 'notion_type',  'Notion type',  'list',        false, 'notion_type', null, '{}', 1),
  ('other_notion', 'color',        'Color',        'list',        true,  'color',       null, '{}', 2),
  ('other_notion', 'quantity',     'Quantity',     'measurement', false, null,          null,
     '{"note": "A number, or an amount with a unit"}', 3),
  ('other_notion', 'measurements', 'Measurements', 'measurement', true,  null,          null, '{}', 4)
) as a (item_type_key, key, label, data_type, is_multi_value, list_key, allowed_units, config, sort_order)
  on a.item_type_key = it.key
on conflict (item_type_id, key) do nothing;

-- ---------------------------------------------------------------------------
-- Starting lists (STASH-3). Users can add their own values later.
-- craft_id null = shared across crafts (person relationships and
-- measurement types, ARCH-9).
-- ---------------------------------------------------------------------------
insert into public.list_values (list_key, craft_id, value, label, sort_order, user_id)
select v.list_key,
       case when v.shared then null else c.id end,
       v.value, v.label, v.sort_order, null
from public.crafts c
cross join (values
  -- Fiber (fabric and thread)
  ('fiber', false, 'cotton',    'Cotton',    1),
  ('fiber', false, 'linen',     'Linen',     2),
  ('fiber', false, 'wool',      'Wool',      3),
  ('fiber', false, 'silk',      'Silk',      4),
  ('fiber', false, 'nylon',     'Nylon',     5),
  ('fiber', false, 'bamboo',    'Bamboo',    6),
  ('fiber', false, 'polyester', 'Polyester', 7),
  ('fiber', false, 'rayon',     'Rayon',     8),
  ('fiber', false, 'lyocell',   'Lyocell',   9),
  ('fiber', false, 'hemp',      'Hemp',      10),
  ('fiber', false, 'spandex',   'Spandex',   11),
  ('fiber', false, 'acrylic',   'Acrylic',   12),

  -- Fabric construction
  ('fabric_construction', false, 'woven', 'Woven', 1),
  ('fabric_construction', false, 'knit',  'Knit',  2),

  -- Fabric type
  ('fabric_type', false, 'quilting',     'Quilting',     1),
  ('fabric_type', false, 'muslin',       'Muslin',       2),
  ('fabric_type', false, 'lawn',         'Lawn',         3),
  ('fabric_type', false, 'voile',        'Voile',        4),
  ('fabric_type', false, 'poplin',       'Poplin',       5),
  ('fabric_type', false, 'jersey',       'Jersey',       6),
  ('fabric_type', false, 'ribbed',       'Ribbed',       7),
  ('fabric_type', false, 'gauze',        'Gauze',        8),
  ('fabric_type', false, 'double_gauze', 'Double gauze', 9),
  ('fabric_type', false, 'chambray',     'Chambray',     10),
  ('fabric_type', false, 'denim',        'Denim',        11),
  ('fabric_type', false, 'twill',        'Twill',        12),
  ('fabric_type', false, 'canvas',       'Canvas',       13),
  ('fabric_type', false, 'flannel',      'Flannel',      14),
  ('fabric_type', false, 'french_terry', 'French terry', 15),
  ('fabric_type', false, 'interlock',    'Interlock',    16),
  ('fabric_type', false, 'fleece',       'Fleece',       17),
  ('fabric_type', false, 'crepe',        'Crepe',        18),
  ('fabric_type', false, 'chiffon',      'Chiffon',      19),
  ('fabric_type', false, 'satin',        'Satin',        20),
  ('fabric_type', false, 'velvet',       'Velvet',       21),
  ('fabric_type', false, 'corduroy',     'Corduroy',     22),

  -- Color
  ('color', false, 'black',      'Black',      1),
  ('color', false, 'white',      'White',      2),
  ('color', false, 'cream',      'Cream',      3),
  ('color', false, 'gray',       'Gray',       4),
  ('color', false, 'beige',      'Beige',      5),
  ('color', false, 'brown',      'Brown',      6),
  ('color', false, 'red',        'Red',        7),
  ('color', false, 'pink',       'Pink',       8),
  ('color', false, 'orange',     'Orange',     9),
  ('color', false, 'yellow',     'Yellow',     10),
  ('color', false, 'green',      'Green',      11),
  ('color', false, 'blue',       'Blue',       12),
  ('color', false, 'navy',       'Navy',       13),
  ('color', false, 'purple',     'Purple',     14),
  ('color', false, 'multicolor', 'Multicolor', 15),

  -- Print
  ('print', false, 'solid',     'Solid',     1),
  ('print', false, 'floral',    'Floral',    2),
  ('print', false, 'stripe',    'Stripe',    3),
  ('print', false, 'plaid',     'Plaid',     4),
  ('print', false, 'gingham',   'Gingham',   5),
  ('print', false, 'polka_dot', 'Polka dot', 6),
  ('print', false, 'geometric', 'Geometric', 7),
  ('print', false, 'abstract',  'Abstract',  8),
  ('print', false, 'novelty',   'Novelty',   9),

  -- Fabric weight labels (the other choice is an amount in oz or gsm)
  ('fabric_weight', false, 'light',  'Light',  1),
  ('fabric_weight', false, 'medium', 'Medium', 2),
  ('fabric_weight', false, 'heavy',  'Heavy',  3),

  -- Pattern format
  ('pattern_format', false, 'pdf',   'PDF',   1),
  ('pattern_format', false, 'paper', 'Paper', 2),

  -- Garment type
  ('garment_type', false, 'top',      'Top',      1),
  ('garment_type', false, 'pants',    'Pants',    2),
  ('garment_type', false, 'skirt',    'Skirt',    3),
  ('garment_type', false, 'dress',    'Dress',    4),
  ('garment_type', false, 'coat',     'Coat',     5),
  ('garment_type', false, 'jacket',   'Jacket',   6),
  ('garment_type', false, 'shorts',   'Shorts',   7),
  ('garment_type', false, 'jumpsuit', 'Jumpsuit', 8),

  -- Interfacing
  ('interfacing_application', false, 'fusible', 'Fusible', 1),
  ('interfacing_application', false, 'sew_in',  'Sew-in',  2),
  ('interfacing_construction', false, 'woven',    'Woven',    1),
  ('interfacing_construction', false, 'knit',     'Knit',     2),
  ('interfacing_construction', false, 'nonwoven', 'Nonwoven', 3),
  ('interfacing_weight', false, 'light',  'Light',  1),
  ('interfacing_weight', false, 'medium', 'Medium', 2),
  ('interfacing_weight', false, 'heavy',  'Heavy',  3),
  ('interfacing_weight', false, 'other',  'Other',  4),

  -- Zipper
  ('zipper_material', false, 'metal',   'Metal',   1),
  ('zipper_material', false, 'plastic', 'Plastic', 2),
  ('zipper_type', false, 'standard',  'Standard',  1),
  ('zipper_type', false, 'invisible', 'Invisible', 2),
  ('zipper_type', false, 'jacket',    'Jacket',    3),

  -- Buttons
  ('button_type', false, 'plain', 'Plain', 1),
  ('button_type', false, 'shank', 'Shank', 2),
  ('button_holes', false, '1', 'One',  1),
  ('button_holes', false, '2', 'Two',  2),
  ('button_holes', false, '4', 'Four', 3),

  -- Other notion
  ('notion_type', false, 'hook_and_eye', 'Hook-and-eye closure', 1),
  ('notion_type', false, 'elastic',      'Elastic',              2),
  ('notion_type', false, 'other',        'Other',                3),

  -- Person relationship (shared across crafts)
  ('relationship', true, 'self',   'Self',   1),
  ('relationship', true, 'child',  'Child',  2),
  ('relationship', true, 'spouse', 'Spouse', 3),
  ('relationship', true, 'friend', 'Friend', 4),
  ('relationship', true, 'client', 'Client', 5),
  ('relationship', true, 'other',  'Other',  6),

  -- Measurement types (MEAS-2, shared across crafts)
  ('measurement_type', true, 'bust',        'Bust',        1),
  ('measurement_type', true, 'high_bust',   'High bust',   2),
  ('measurement_type', true, 'chest',       'Chest',       3),
  ('measurement_type', true, 'waist',       'Waist',       4),
  ('measurement_type', true, 'hip',         'Hip',         5),
  ('measurement_type', true, 'height',      'Height',      6),
  ('measurement_type', true, 'inseam',      'Inseam',      7),
  ('measurement_type', true, 'underbust',   'Underbust',   8),
  ('measurement_type', true, 'neck',        'Neck',        9),
  ('measurement_type', true, 'shoulder',    'Shoulder',    10),
  ('measurement_type', true, 'arm_length',  'Arm length',  11),
  ('measurement_type', true, 'back_length', 'Back length', 12),
  ('measurement_type', true, 'thigh',       'Thigh',       13)
) as v (list_key, shared, value, label, sort_order)
where c.key = 'sewing'
on conflict on constraint list_values_unique do nothing;

-- ---------------------------------------------------------------------------
-- Default rules (ARCH-3). Values marked proposed in the requirements are
-- here so they can change without a code change.
-- ---------------------------------------------------------------------------
insert into public.rule_sets (craft_id, key, rules, user_id)
select c.id, r.key, r.rules::jsonb, null
from public.crafts c
cross join (values
  ('size', '{
    "description": "Size suggestions (SIZE-1 to SIZE-4)",
    "fits_when": "person_measurement_at_or_below_chart_value",
    "tolerance": {"amount": 0.25, "unit": "in"},
    "between_sizes": "suggest_larger_and_show_both",
    "measurements_by_garment_type": {
      "top": ["bust"],
      "pants": ["waist", "hip"],
      "skirt": ["waist", "hip"],
      "dress": ["bust", "waist", "hip"]
    }
  }'),
  ('match', '{
    "description": "Rule-based matching (MATCH-1 to MATCH-8)",
    "multi_value": "one_shared_value_is_enough",
    "stretch_percent": "at_least_recommended",
    "weight_labels": ["light", "medium", "heavy"],
    "weight_label_vs_measured": "possible_match",
    "informational_only": ["color", "print"],
    "tolerances": {
      "fabric_amount": {"rule": "at_least_required"},
      "interfacing_amount": {"rule": "at_least_required"},
      "fabric_width": {"rule": "within", "amount": 2, "unit": "in"},
      "interfacing_width": {"rule": "within", "amount": 2, "unit": "in"},
      "button_diameter": {"rule": "within", "amount": 1, "unit": "mm"},
      "fabric_weight": {"rule": "within_percent", "percent": 10},
      "zipper_length": {"rule": "at_least_required"}
    }
  }')
) as r (key, rules)
where c.key = 'sewing'
on conflict on constraint rule_sets_unique do nothing;

commit;
