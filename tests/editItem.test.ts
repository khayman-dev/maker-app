import { describe, expect, it } from "vitest";
import { dateFormValue, formatDateAcquired, readDateAcquired } from "@/core/items/dates";
import { validateItemForm, type ItemForm } from "@/core/items/editItem";

const today = new Date("2026-11-28T12:00:00Z");

describe("date acquired: full date, month and year, or year (requirements Section 6)", () => {
  it.each([
    ["year", "2023", "2023-01-01"],
    ["month", "2023-05", "2023-05-01"],
    ["day", "2023-05-05", "2023-05-05"],
  ] as const)("%s %s is stored as %s", (precision, value, date) => {
    expect(readDateAcquired(precision, value, today)).toEqual({ ok: true, date, precision });
  });

  it("shows each at its precision", () => {
    expect(formatDateAcquired("2023-01-01", "year")).toBe("2023");
    expect(formatDateAcquired("2023-05-01", "month")).toBe("May 2023");
    expect(formatDateAcquired("2023-05-05", "day")).toBe("May 5, 2023");
    expect(formatDateAcquired(null, null)).toBeNull();
  });

  it("round-trips through the form", () => {
    expect(dateFormValue("2023-05-01", "month")).toBe("2023-05");
    expect(dateFormValue("2023-01-01", "year")).toBe("2023");
    expect(dateFormValue(null, null)).toBe("");
  });

  it("leaves a blank date blank", () => {
    expect(readDateAcquired("year", "  ", today)).toEqual({ ok: true, date: null, precision: null });
  });

  it.each([
    ["year", "23"],
    ["year", "2027"],
    ["year", "1850"],
    ["month", "2023-13"],
    ["day", "2023-02-30"],
  ] as const)("refuses %s %s", (precision, value) => {
    expect(readDateAcquired(precision, value, today).ok).toBe(false);
  });
});

const blank: ItemForm = {
  name: "",
  storageLocation: "",
  datePrecision: "year",
  dateValue: "",
  status: "available",
  remaining: "",
  notes: "",
};
const fabric = { photoCount: 1, hasDetails: false, statusOptions: ["wishlist", "available", "used", "removed"], isConsumable: true };
const check = (changes: Partial<ItemForm>, context = fabric, original = blank) =>
  validateItemForm({ ...original, ...changes }, original, context, today);

describe("editing shared fields (STASH-1, STASH-2)", () => {
  it("saves only what changed, trimmed", () => {
    expect(check({ name: "  Navy cotton lawn ", storageLocation: "Blue bin in the closet" })).toEqual({
      ok: true,
      update: { name: "Navy cotton lawn", storage_location: "Blue bin in the closet" },
    });
  });

  it("saves nothing when nothing changed", () => {
    expect(check({})).toEqual({ ok: true, update: {} });
  });

  it("lets every field stay blank on a rough record with a photo", () => {
    expect(check({}, { ...fabric, photoCount: 1 }).ok).toBe(true);
  });

  it("needs a name, a photo, details, or notes, so the item isn't empty (requirements Section 6)", () => {
    expect(check({ storageLocation: "Shelf" }, { ...fabric, photoCount: 0 })).toEqual({
      ok: false,
      errors: { name: "Add a name, a photo, or some details, so the item isn't empty." },
    });
    expect(check({ name: "Tweed" }, { ...fabric, photoCount: 0 }).ok).toBe(true);
    expect(check({}, { ...fabric, photoCount: 0, hasDetails: true }).ok).toBe(true);
    expect(check({ notes: "From a market" }, { ...fabric, photoCount: 0 }).ok).toBe(true);
  });

  it("clears a field the user empties", () => {
    const original = { ...blank, storageLocation: "Shelf" };
    expect(check({ storageLocation: "  " }, fabric, original)).toEqual({ ok: true, update: { storage_location: null } });
  });

  it("stores the date with its precision", () => {
    expect(check({ datePrecision: "month", dateValue: "2023-05" })).toEqual({
      ok: true,
      update: { date_acquired: "2023-05-01", date_acquired_precision: "month" },
    });
  });

  it("stores the remaining amount as amount, unit, and text (INV-4, UNIT-1)", () => {
    expect(check({ remaining: "1 1/2 yd" })).toEqual({
      ok: true,
      update: { remaining_amount: 1.5, remaining_unit: "yd", remaining_text: "1 1/2 yd" },
    });
  });

  it("reports an unreadable amount", () => {
    const result = check({ remaining: "lots" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.remaining).toMatch(/Start with a number/);
  });

  it("ignores remaining amount for a pattern, which isn't consumable", () => {
    expect(check({ remaining: "2 yd" }, { ...fabric, isConsumable: false })).toEqual({ ok: true, update: {} });
  });
});

describe("status (INV-1, INV-5, MOD-5)", () => {
  it("saves a status the item type allows", () => {
    expect(check({ status: "used" })).toEqual({ ok: true, update: { status: "used" } });
  });

  it("refuses used for a pattern", () => {
    const pattern = { ...fabric, isConsumable: false, statusOptions: ["wishlist", "available", "removed"] };
    expect(check({ status: "used" }, pattern).ok).toBe(false);
  });

  it("leaves an allocated item allocated when the add-on is off and status isn't touched", () => {
    // The screen shows allocated as available and starts the form there.
    const shownAsAvailable = { ...blank, status: "available", notes: "" };
    expect(check({ notes: "Lining" }, fabric, shownAsAvailable)).toEqual({ ok: true, update: { notes: "Lining" } });
  });
});
