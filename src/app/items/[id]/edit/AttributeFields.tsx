"use client";

import { useState } from "react";
import type { AttributeDefinition, ListValue, Lists } from "@/core/attributes/types";
import type { AttributeForm, FormValue } from "@/core/attributes/values";

type Props = {
  definitions: AttributeDefinition[];
  lists: Lists;
  values: AttributeForm;
  errors: Record<string, string>;
  onChange: (key: string, value: FormValue) => void;
  onAddOwn: (listKey: string, label: string) => Promise<ListValue>;
};

const input =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-base dark:border-zinc-700 dark:bg-zinc-900";
const labelClass = "mb-1 block text-sm font-medium text-zinc-600 dark:text-zinc-400";
const errorText = "mt-1 text-sm text-red-700 dark:text-red-400";
const chip = (on: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm ${
    on
      ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
      : "border-zinc-300 dark:border-zinc-700"
  }`;

/** Example text for a typed field, from its data type and allowed units. */
function placeholder(def: AttributeDefinition, lists: Lists): string {
  const several = def.isMultiValue ? " Separate with commas." : "";
  switch (def.dataType) {
    case "measurement": {
      const unit = def.allowedUnits?.[0];
      const example = unit === "yd" ? "2 1/2 yd" : unit === "in" ? "45 in" : unit === "oz" ? "6 oz" : unit ? `1 ${unit}` : "3, or 1/2 in";
      const labels = def.listKey ? (lists[def.listKey] ?? []).map((v) => v.label.toLowerCase()) : [];
      return labels.length > 0 ? `Such as ${labels[1] ?? labels[0]} or ${example}` : `Such as ${example}.${several}`;
    }
    case "number":
      return "Such as 25";
    case "url":
      return "Such as example.com/fabric";
    default:
      return several ? `Separate with commas` : "";
  }
}

/**
 * The item type's own attributes, built from attribute_definitions, so a
 * new collection type's attributes appear here with no extra code (ARCH-2).
 */
export function AttributeFields({ definitions, lists, values, errors, onChange, onAddOwn }: Props) {
  return (
    <>
      {definitions.map((def) => (
        <div key={def.key}>
          {def.dataType === "list" ? (
            <ListField def={def} options={lists[def.listKey ?? ""] ?? []} value={values[def.key]} onChange={onChange} onAddOwn={onAddOwn} />
          ) : (
            <>
              <label htmlFor={`attr-${def.key}`} className={labelClass}>
                {def.label}
              </label>
              <input
                id={`attr-${def.key}`}
                className={input}
                value={typeof values[def.key] === "string" ? (values[def.key] as string) : ""}
                onChange={(e) => onChange(def.key, e.target.value)}
                placeholder={placeholder(def, lists)}
                inputMode={def.dataType === "number" ? "decimal" : def.dataType === "url" ? "url" : undefined}
                type={def.dataType === "url" ? "url" : "text"}
                autoComplete="off"
                autoCapitalize={def.dataType === "url" ? "none" : undefined}
              />
            </>
          )}
          {errors[def.key] && <p className={errorText}>{errors[def.key]}</p>}
        </div>
      ))}
    </>
  );
}

function ListField({
  def,
  options,
  value,
  onChange,
  onAddOwn,
}: {
  def: AttributeDefinition;
  options: ListValue[];
  value: FormValue | undefined;
  onChange: (key: string, value: FormValue) => void;
  onAddOwn: (listKey: string, label: string) => Promise<ListValue>;
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const selected = new Set(Array.isArray(value) ? value : value ? [value] : []);

  function toggle(v: string) {
    if (def.isMultiValue) {
      const next = new Set(selected);
      if (next.has(v)) next.delete(v);
      else next.add(v);
      // Keep the list's order.
      onChange(def.key, options.map((o) => o.value).filter((o) => next.has(o)));
    } else {
      onChange(def.key, selected.has(v) ? "" : v);
    }
  }

  async function add() {
    if (!def.listKey || draft.trim() === "") return;
    setBusy(true);
    setMessage(null);
    try {
      const added = await onAddOwn(def.listKey, draft);
      if (!selected.has(added.value)) {
        if (def.isMultiValue) onChange(def.key, [...selected, added.value]);
        else onChange(def.key, added.value);
      }
      setDraft("");
      setAdding(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That wasn't added.");
    }
    setBusy(false);
  }

  return (
    <fieldset>
      <legend className={labelClass}>
        {def.label}
        {def.isMultiValue && <span className="font-normal text-zinc-500"> · choose any</span>}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role={def.isMultiValue ? "checkbox" : "radio"}
            aria-checked={selected.has(o.value)}
            onClick={() => toggle(o.value)}
            className={chip(selected.has(o.value))}
          >
            {o.label}
          </button>
        ))}
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="rounded-full border border-dashed border-zinc-400 px-3 py-1.5 text-sm text-zinc-600 dark:border-zinc-600 dark:text-zinc-400"
          >
            + Add your own
          </button>
        )}
      </div>
      {adding && (
        <div className="mt-2 flex gap-2">
          <input
            className={input}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void add();
              }
            }}
            placeholder={`New ${def.label.toLowerCase()}`}
            aria-label={`New ${def.label.toLowerCase()}`}
            autoFocus
          />
          <button
            type="button"
            onClick={add}
            disabled={busy || draft.trim() === ""}
            className="shrink-0 rounded-lg bg-zinc-900 px-4 font-medium text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900"
          >
            {busy ? "Adding…" : "Add"}
          </button>
          <button
            type="button"
            onClick={() => {
              setAdding(false);
              setDraft("");
            }}
            className="shrink-0 px-2 text-sm text-zinc-600 underline dark:text-zinc-400"
          >
            Cancel
          </button>
        </div>
      )}
      {message && <p className={errorText}>{message}</p>}
    </fieldset>
  );
}
