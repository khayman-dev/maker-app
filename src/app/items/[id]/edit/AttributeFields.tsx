"use client";

import { useState } from "react";
import type { AttributeDefinition, ListValue, Lists } from "@/core/attributes/types";
import type { AttributeForm, FormValue } from "@/core/attributes/values";
import { Button } from "@/components/Button";
import { AddChip, Chip } from "@/components/Chip";
import { ErrorText, Field, FieldGroup, TextInput } from "@/components/Field";

type Props = {
  definitions: AttributeDefinition[];
  lists: Lists;
  values: AttributeForm;
  errors: Record<string, string>;
  onChange: (key: string, value: FormValue) => void;
  onAddOwn: (listKey: string, label: string) => Promise<ListValue>;
};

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
      return "A web address";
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
      {definitions.map((def) =>
        def.dataType === "list" ? (
          <ListField
            key={def.key}
            def={def}
            options={lists[def.listKey ?? ""] ?? []}
            value={values[def.key]}
            error={errors[def.key]}
            onChange={onChange}
            onAddOwn={onAddOwn}
          />
        ) : (
          <Field key={def.key} label={def.label} htmlFor={`attr-${def.key}`} error={errors[def.key]}>
            <TextInput
              id={`attr-${def.key}`}
              value={typeof values[def.key] === "string" ? (values[def.key] as string) : ""}
              onChange={(e) => onChange(def.key, e.target.value)}
              placeholder={placeholder(def, lists)}
              inputMode={def.dataType === "number" ? "decimal" : def.dataType === "url" ? "url" : undefined}
              type={def.dataType === "url" ? "url" : "text"}
              autoComplete="off"
              autoCapitalize={def.dataType === "url" ? "none" : undefined}
            />
          </Field>
        ),
      )}
    </>
  );
}

function ListField({
  def,
  options,
  value,
  error,
  onChange,
  onAddOwn,
}: {
  def: AttributeDefinition;
  options: ListValue[];
  value: FormValue | undefined;
  error: string | undefined;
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
    <FieldGroup label={def.label} labelNote={def.isMultiValue ? "· choose any" : null} error={error}>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <Chip
            key={o.id}
            kind={def.isMultiValue ? "checkbox" : "radio"}
            selected={selected.has(o.value)}
            onClick={() => toggle(o.value)}
          >
            {o.label}
          </Chip>
        ))}
        {!adding && <AddChip onClick={() => setAdding(true)}>+ Add your own</AddChip>}
      </div>
      {adding && (
        <div className="mt-1 flex gap-2">
          <TextInput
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
          <Button onClick={add} disabled={busy || draft.trim() === ""} className="shrink-0">
            {busy ? "Adding…" : "Add"}
          </Button>
          <Button
            variant="quiet"
            className="shrink-0"
            onClick={() => {
              setAdding(false);
              setDraft("");
            }}
          >
            Cancel
          </Button>
        </div>
      )}
      <ErrorText>{message}</ErrorText>
    </FieldGroup>
  );
}
