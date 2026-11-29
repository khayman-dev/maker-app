# 0013. Unnamed items show a title built from details chosen in data

**Status:** Accepted
**Date:** 2026-11-29

## Context

Items saved by voice can have details and no photo. The rule in requirements Section 6 needed a name or a photo, so these items couldn't be edited without typing a name. The name often just repeated the details, such as "Brown wool". Unnamed items showed as "Rough fabric", which could read as a description of the fabric.

## Decision

- Requirements Section 6 now says a saved item needs an item type and at least one of these: name, photo, attribute value, notes, or spoken description text.
- An item with no name shows a title built from some of its details, such as "Navy cotton lawn fabric", then the item type. With no details, it shows only the item type, such as "Fabric". The word "rough" isn't shown in the app. It stays in the requirements as the term for a partly filled-in item.
- The title is worked out when it's shown, in `src/core/items/title.ts`. It isn't stored. A typed name always wins.
- Which attributes make up the title, and in what order, is set in `attribute_definitions.config` with `"title": 1, 2, ...`. An attribute with `"title_names_type": true` names the thing itself, such as an other notion's type, so the item type isn't added after it. Migration `20261129000000_item_titles.sql` sets these for sewing, and `seed.sql` sets them for new projects.

## Why

- A title worked out when shown follows later edits to the details. A stored name wouldn't.
- Keeping the choice in data means a new collection type picks its own title details with no code change (ARCH-2).

## Consequences

- Keyword search doesn't match the title itself. It already matches the attributes that make it up.
- Each new collection type should mark its title attributes in its seed data. Without them, its items show only the item type.
