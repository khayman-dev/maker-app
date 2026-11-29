import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { addDescriptionToItem, mergeDescription } from "@/core/voice/addDescription";

// Sample data only (OSS-3).
const yardage = { amount: 2.5, unit: "yd", text: "2.5 yd" };
const details = { attributes: { yardage, color: ["navy"] }, notes: "From a market.", spokenText: "Two and a half yards of navy." };

describe("mergeDescription (VOICE-8)", () => {
  it("adds the reviewed details, keeping other details and earlier notes", () => {
    const merged = mergeDescription({ attributes: { fiber: ["cotton"], color: ["red"] }, notes: "Prewashed." }, details);
    expect(merged).toEqual({
      attributes: { fiber: ["cotton"], color: ["navy"], yardage },
      notes: "Prewashed.\n\nFrom a market.",
    });
  });

  it("leaves notes blank when neither has any", () => {
    expect(mergeDescription({ attributes: {}, notes: null }, { ...details, notes: null }).notes).toBeNull();
  });
});

function fakeSupabase(fail: { text?: boolean; item?: boolean } = {}) {
  const log: string[] = [];
  const client = {
    from: (table: string) => ({
      insert: async (row: { text: string }) => {
        if (fail.text) return { error: { message: "text failed" } };
        log.push(`insert ${table} ${row.text}`);
        return { error: null };
      },
      update: (row: { notes: string | null }) => ({
        eq: async () => {
          if (fail.item) return { error: { message: "item failed" } };
          log.push(`update ${table} ${row.notes}`);
          return { error: null };
        },
      }),
      delete: () => ({
        eq: async () => {
          log.push(`delete ${table}`);
          return { error: null };
        },
      }),
    }),
  };
  return { client: client as unknown as SupabaseClient, log };
}

describe("addDescriptionToItem (VOICE-8, VOICE-6)", () => {
  const current = { attributes: {}, notes: null };

  it("saves the description's text, then the details", async () => {
    const { client, log } = fakeSupabase();
    await addDescriptionToItem(client, "item-1", current, details);
    expect(log).toEqual(["insert spoken_descriptions Two and a half yards of navy.", "update items From a market."]);
  });

  it("removes the text again if the details don't save, so trying again doesn't add it twice", async () => {
    const { client, log } = fakeSupabase({ item: true });
    await expect(addDescriptionToItem(client, "item-1", current, details)).rejects.toThrow("The details weren't saved");
    expect(log).toEqual(["insert spoken_descriptions Two and a half yards of navy.", "delete spoken_descriptions"]);
  });

  it("changes nothing if the text doesn't save", async () => {
    const { client, log } = fakeSupabase({ text: true });
    await expect(addDescriptionToItem(client, "item-1", current, details)).rejects.toThrow("The description wasn't saved");
    expect(log).toEqual([]);
  });
});
