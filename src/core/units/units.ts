/**
 * Units the app understands (UNIT-2), with the spellings people use.
 * Each unit is stored by its code, such as "yd". Conversions between
 * units belong to the Projects and Matching add-on (UNIT-4), not here.
 */
export const units = {
  yd: { label: "yd", spellings: ["yd", "yds", "yard", "yards"] },
  m: { label: "m", spellings: ["m", "meter", "meters", "metre", "metres", "mtr", "mtrs"] },
  in: { label: "in", spellings: ["in", "ins", "inch", "inches", '"', "”", "″"] },
  cm: { label: "cm", spellings: ["cm", "cms", "centimeter", "centimeters", "centimetre", "centimetres"] },
  mm: { label: "mm", spellings: ["mm", "millimeter", "millimeters", "millimetre", "millimetres"] },
  oz: { label: "oz", spellings: ["oz", "ozs", "ounce", "ounces", "oz/yd2", "oz/yd²", "oz/sq yd"] },
  gsm: { label: "gsm", spellings: ["gsm", "g/m2", "g/m²", "gm2", "g/sqm", "grams per square meter"] },
} as const;

export type UnitCode = keyof typeof units;

const bySpelling = new Map<string, UnitCode>(
  (Object.keys(units) as UnitCode[]).flatMap((code) =>
    units[code].spellings.map((spelling) => [spelling.toLowerCase(), code] as const),
  ),
);

/** The unit code for a spelling, such as "yards" → "yd". Undefined if unknown. */
export function unitFromSpelling(spelling: string): UnitCode | undefined {
  return bySpelling.get(spelling.trim().toLowerCase().replace(/\.$/, ""));
}
