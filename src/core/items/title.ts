import type { AttributeDefinition, Lists } from "@/core/attributes/types";
import { formatAttribute, type Attributes } from "@/core/attributes/values";

/**
 * The title an item shows when it has no name: built from the details the
 * item type marks for titles, such as "Navy cotton lawn fabric" or
 * "Simplicity 8137 pattern" (requirements Section 6). Nothing is stored, so
 * the title follows later edits, and a name the user typed always wins.
 *
 * Which details are used, and in what order, is data, not code: an
 * attribute's config has "title": 1, 2, ... (ARCH-2). An attribute with
 * "title_names_type": true names the thing itself, such as an other notion's
 * type ("elastic"), so the item type isn't added after it.
 */

/** At most this many values of one attribute go in a title, such as two colors. */
const valuesPerAttribute = 2;

export function itemTitle(
  item: { name: string | null; attributes: Attributes },
  typeLabel: string,
  definitions: AttributeDefinition[],
  lists: Lists,
): string {
  const name = item.name?.trim();
  if (name) return name;

  const titled = definitions
    .filter((d) => typeof d.config.title === "number")
    .sort((a, b) => (a.config.title as number) - (b.config.title as number));

  const parts: string[] = [];
  let namesType = false;
  for (const def of titled) {
    const text = titleText(def, item.attributes[def.key], lists);
    if (!text) continue;
    parts.push(text);
    if (def.config.title_names_type === true) namesType = true;
  }

  const type = typeLabel.trim().toLowerCase() || "item";
  if (parts.length === 0) return capitalize(type);
  return capitalize(namesType ? parts.join(" ") : `${parts.join(" ")} ${type}`);
}

/** One attribute's value as title words. List labels are lowercased; typed text keeps its case. */
function titleText(def: AttributeDefinition, stored: unknown, lists: Lists): string | null {
  const values = (Array.isArray(stored) ? stored : stored == null ? [] : [stored]).slice(0, valuesPerAttribute);
  const words = values
    .map((v) => {
      const shown = formatAttribute(def, v, lists);
      if (!shown) return null;
      const fromList = def.dataType === "list" || (typeof v === "object" && v !== null && "label" in v);
      return fromList ? shown.toLowerCase() : shown;
    })
    .filter((w): w is string => w !== null);
  return words.length === 0 ? null : words.join(" and ");
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
