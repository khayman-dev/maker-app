"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { addOwnListValue } from "@/core/attributes/ownValues";
import type { AttributeDefinition, ListValue, Lists } from "@/core/attributes/types";
import {
  mergeAttributes,
  validateAttributes,
  type AttributeForm,
  type Attributes,
  type FormValue,
} from "@/core/attributes/values";
import type { DatePrecision } from "@/core/items/dates";
import { deleteItem, updateItem, validateItemForm, type FormErrors, type ItemForm } from "@/core/items/editItem";
import { createClient } from "@/lib/supabase/client";
import { AttributeFields } from "./AttributeFields";
import { ItemPhotos, type EditablePhoto } from "./ItemPhotos";

type Props = {
  itemId: string;
  typeLabel: string;
  initial: ItemForm;
  /** The name as saved, which decides whether the last photo can go. */
  savedName: string | null;
  initialPhotos: EditablePhoto[];
  statusOptions: { value: string; label: string }[];
  isConsumable: boolean;
  locations: string[];
  collectionTypeId: string;
  /** The item type's editable attributes, from attribute_definitions. */
  definitions: AttributeDefinition[];
  initialLists: Lists;
  initialAttributes: AttributeForm;
  savedAttributes: Attributes;
};

const precisions: { value: DatePrecision; label: string }[] = [
  { value: "year", label: "Year" },
  { value: "month", label: "Month" },
  { value: "day", label: "Full date" },
];

/** The edit form for an item's shared fields. Every field may be blank (STASH-2). */
export function EditItemForm({
  itemId,
  typeLabel,
  initial,
  savedName,
  initialPhotos,
  statusOptions,
  isConsumable,
  locations,
  collectionTypeId,
  definitions,
  initialLists,
  initialAttributes,
  savedAttributes,
}: Props) {
  const router = useRouter();
  const [form, setForm] = useState<ItemForm>(initial);
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState<"saving" | "deleting" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [photos, setPhotos] = useState<EditablePhoto[]>(initialPhotos);
  const photoCount = photos.length;
  const [attributes, setAttributes] = useState<AttributeForm>(initialAttributes);
  const [attributeErrors, setAttributeErrors] = useState<Record<string, string>>({});
  const [lists, setLists] = useState<Lists>(initialLists);

  const setAttribute = (key: string, value: FormValue) => setAttributes((a) => ({ ...a, [key]: value }));

  // Adds the user's own list value straight away (STASH-3), then offers it.
  async function addOwn(listKey: string, label: string): Promise<ListValue> {
    const added = await addOwnListValue(createClient(), listKey, label, collectionTypeId, lists[listKey] ?? []);
    setLists((current) => {
      const list = current[listKey] ?? [];
      return list.some((v) => v.id === added.id) ? current : { ...current, [listKey]: [...list, added] };
    });
    return added;
  }

  const set = <K extends keyof ItemForm>(key: K, value: ItemForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function onSave(event: FormEvent) {
    event.preventDefault();
    const result = validateItemForm(form, initial, {
      photoCount,
      statusOptions: statusOptions.map((s) => s.value),
      isConsumable,
    });
    const attrs = validateAttributes(definitions, attributes, initialAttributes, lists);
    setErrors(result.ok ? {} : result.errors);
    setAttributeErrors(attrs.ok ? {} : attrs.errors);
    if (!result.ok || !attrs.ok) {
      setErrors((e) => ({ ...e, form: "Check the fields marked above." }));
      return;
    }
    const update = { ...result.update };
    if (Object.keys(attrs.changes).length > 0) update.attributes = mergeAttributes(savedAttributes, attrs.changes);
    setBusy("saving");
    try {
      await updateItem(createClient(), itemId, update);
      router.replace(`/items/${itemId}`);
      router.refresh();
    } catch (error) {
      setErrors({ form: error instanceof Error ? error.message : "The changes weren't saved." });
      setBusy(null);
    }
  }

  async function onDelete() {
    setBusy("deleting");
    try {
      await deleteItem(createClient(), itemId);
      router.replace("/items");
      router.refresh();
    } catch (error) {
      setErrors({ form: error instanceof Error ? error.message : "The item wasn't deleted." });
      setBusy(null);
      setConfirmDelete(false);
    }
  }

  const label = "mb-1 block text-sm font-medium text-zinc-600 dark:text-zinc-400";
  const input =
    "w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-base dark:border-zinc-700 dark:bg-zinc-900";
  const errorText = "mt-1 text-sm text-red-700 dark:text-red-400";
  const segment = (active: boolean) =>
    `flex-1 rounded-md px-2 py-2 text-sm ${active ? "bg-white font-medium shadow-sm dark:bg-zinc-700" : "text-zinc-600 dark:text-zinc-400"}`;

  return (
    <form onSubmit={onSave} className="flex flex-col gap-5" noValidate>
      <ItemPhotos itemId={itemId} savedName={savedName} photos={photos} onChange={setPhotos} />

      <div>
        <label htmlFor="name" className={label}>
          Name or description
        </label>
        <input
          id="name"
          className={input}
          value={form.name}
          onChange={(e) => set("name", e.target.value)}
          placeholder={`Rough ${typeLabel.toLowerCase()}`}
          autoComplete="off"
        />
        {errors.name && <p className={errorText}>{errors.name}</p>}
      </div>

      {definitions.length > 0 && (
        <section className="flex flex-col gap-5" aria-label={`${typeLabel} details`}>
          <h2 className="-mb-2 text-base font-semibold">{typeLabel} details</h2>
          <AttributeFields
            definitions={definitions}
            lists={lists}
            values={attributes}
            errors={attributeErrors}
            onChange={setAttribute}
            onAddOwn={addOwn}
          />
        </section>
      )}

      <h2 className="-mb-2 text-base font-semibold">Where and when</h2>

      <div>
        <label htmlFor="location" className={label}>
          Storage location
        </label>
        <input
          id="location"
          className={input}
          value={form.storageLocation}
          onChange={(e) => set("storageLocation", e.target.value)}
          list="locations"
          placeholder="Such as blue bin in the closet"
          autoComplete="off"
        />
        {/* Previous locations, offered for reuse (requirements Section 6). */}
        <datalist id="locations">
          {locations.map((l) => (
            <option key={l} value={l} />
          ))}
        </datalist>
      </div>

      <div>
        <span className={label}>Date acquired</span>
        <div className="mb-2 flex gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800" role="radiogroup" aria-label="How much of the date you know">
          {precisions.map((p) => (
            <button
              key={p.value}
              type="button"
              role="radio"
              aria-checked={form.datePrecision === p.value}
              className={segment(form.datePrecision === p.value)}
              onClick={() => setForm((f) => ({ ...f, datePrecision: p.value, dateValue: "" }))}
            >
              {p.label}
            </button>
          ))}
        </div>
        {form.datePrecision === "year" ? (
          <input
            className={input}
            inputMode="numeric"
            placeholder="Such as 2023"
            maxLength={4}
            value={form.dateValue}
            onChange={(e) => set("dateValue", e.target.value.replace(/\D/g, ""))}
            aria-label="Year acquired"
          />
        ) : (
          <input
            // iPhone gives month and date boxes a built-in minimum width, which
            // pushed this one past the screen edge. Reset it to fit the column.
            className={`${input} block min-h-[3.25rem] min-w-0 appearance-none text-left [&::-webkit-date-and-time-value]:text-left`}
            type={form.datePrecision === "month" ? "month" : "date"}
            value={form.dateValue}
            onChange={(e) => set("dateValue", e.target.value)}
            aria-label={form.datePrecision === "month" ? "Month acquired" : "Date acquired"}
          />
        )}
        {errors.dateValue && <p className={errorText}>{errors.dateValue}</p>}
      </div>

      <div>
        <label htmlFor="status" className={label}>
          Status
        </label>
        <select id="status" className={input} value={form.status} onChange={(e) => set("status", e.target.value)}>
          {statusOptions.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        {errors.status && <p className={errorText}>{errors.status}</p>}
      </div>

      {isConsumable && (
        <div>
          <label htmlFor="remaining" className={label}>
            Remaining amount
          </label>
          <input
            id="remaining"
            className={input}
            value={form.remaining}
            onChange={(e) => set("remaining", e.target.value)}
            placeholder="Such as 2 1/2 yd or 1.5 m"
            autoComplete="off"
          />
          {errors.remaining && <p className={errorText}>{errors.remaining}</p>}
        </div>
      )}

      <div>
        <label htmlFor="notes" className={label}>
          Notes
        </label>
        <textarea
          id="notes"
          className={`${input} min-h-24`}
          value={form.notes}
          onChange={(e) => set("notes", e.target.value)}
          placeholder="Such as where it was bought, or a planned use"
        />
      </div>

      {errors.form && <p className={errorText}>{errors.form}</p>}

      <button
        type="submit"
        disabled={busy !== null}
        className="flex w-full items-center justify-center rounded-xl bg-zinc-900 px-4 py-4 text-lg font-medium text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {busy === "saving" ? "Saving…" : "Save"}
      </button>

      <div className="mt-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
        {confirmDelete ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm">Delete this {typeLabel.toLowerCase()} and its photos for good? This can&rsquo;t be undone.</p>
            <button
              type="button"
              onClick={onDelete}
              disabled={busy !== null}
              className="w-full rounded-xl bg-red-700 px-4 py-3 font-medium text-white disabled:opacity-40"
            >
              {busy === "deleting" ? "Deleting…" : "Delete for good"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              disabled={busy !== null}
              className="w-full rounded-xl border border-zinc-300 px-4 py-3 font-medium dark:border-zinc-700"
            >
              Keep it
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="w-full py-2 text-sm text-red-700 underline dark:text-red-400"
          >
            Delete this item
          </button>
        )}
      </div>
    </form>
  );
}
