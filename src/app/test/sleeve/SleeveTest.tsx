"use client";

import { useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { ErrorText } from "@/components/Field";
import { PhotoTile, RemovePhotoButton } from "@/components/PhotoTile";
import type { SleeveProposal } from "@/core/ai";
import { maxSleevePhotos } from "@/core/ai/readPatternSleeve";
import { viewCaption } from "@/core/attributes/patternViews";
import type { AttributeDefinition, Lists } from "@/core/attributes/types";
import { preparePhoto } from "@/core/capture/preparePhoto";
import { units, type UnitCode } from "@/core/units/units";

type Result = { proposal: SleeveProposal; definitions: AttributeDefinition[]; lists: Lists; seconds: number };
type Photo = { key: string; photo: Blob; preview: string };

/** Photos of the sleeve and/or instructions in, everything read out. Nothing is saved. */
export function SleeveTest() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [state, setState] = useState<"idle" | "reading">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function onChosen(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    for (const file of files) {
      try {
        const prepared = await preparePhoto(file);
        const added = { key: crypto.randomUUID(), photo: prepared.photo, preview: URL.createObjectURL(prepared.photo) };
        setPhotos((p) => [...p, added].slice(0, maxSleevePhotos));
      } catch {
        setMessage("A photo couldn't be opened.");
      }
    }
  }

  async function read() {
    setState("reading");
    setMessage(null);
    setResult(null);
    const body = new FormData();
    photos.forEach((p, i) => body.append("photos", p.photo, `page-${i + 1}.jpg`));
    try {
      const response = await fetch("/api/sleeve/read", { method: "POST", body });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.proposal) setResult(data as Result);
      else setMessage(data?.error?.message ?? "Something went wrong. Try again.");
    } catch {
      setMessage("No connection. Try again when you're back online.");
    }
    setState("idle");
  }

  return (
    <div className="flex flex-col gap-6">
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={onChosen} />
      <section className="flex flex-col gap-3">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {photos.map((p, i) => (
            <PhotoTile key={p.key} src={p.preview} alt={`Photo ${i + 1}`}>
              <RemovePhotoButton
                onClick={() => setPhotos((all) => all.filter((x) => x.key !== p.key))}
                aria-label={`Remove photo ${i + 1}`}
              />
            </PhotoTile>
          ))}
        </div>
        {photos.length < maxSleevePhotos && (
          <Button variant="secondary" onClick={() => input.current?.click()}>
            {photos.length === 0 ? "Take or choose a photo" : `Add another page (${photos.length} of ${maxSleevePhotos})`}
          </Button>
        )}
        <Button onClick={read} disabled={photos.length === 0 || state === "reading"}>
          {state === "reading" ? "Reading… this can take a minute" : "Read the pattern"}
        </Button>
        <ErrorText>{message}</ErrorText>
      </section>
      {result && <SleeveResult result={result} />}
    </div>
  );
}

/**
 * Details first, then views, fabric recommendations, and notions, since
 * the fabric advice matters before the amounts, then the charts.
 */
function SleeveResult({ result }: { result: Result }) {
  const { proposal, lists } = result;
  const { charts } = proposal;
  const measurementName = (value: string) => (lists.measurement_type ?? []).find((v) => v.value === value)?.label ?? value;
  const sizes = [
    ...new Set([
      ...charts.yardage_chart.map((e) => e.size),
      ...charts.body_measurement_chart.map((e) => e.size),
      ...charts.finished_measurements.map((e) => e.size),
    ]),
  ];
  const measures = [...new Set(charts.body_measurement_chart.map((e) => e.measurement_type))];
  const view = (v: string | null) => viewCaption(v, charts.views, { maxNameLength: 24 });

  return (
    <div className="flex flex-col gap-6">
      <p className="text-small text-subtle">Read in {result.seconds} seconds.</p>

      {proposal.toCheck.length > 0 && (
        <Block title="Needs checking">
          <ul className="list-disc pl-5">{proposal.toCheck.map((u) => <li key={u}>{u}</li>)}</ul>
        </Block>
      )}

      <Block title="Details">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          {proposal.values.map((v) => (
            <div key={v.key} className="contents">
              <dt className="text-muted">{v.label}</dt>
              <dd>{v.text}</dd>
            </div>
          ))}
        </dl>
        {proposal.notes && <p className="mt-2">Notes: {proposal.notes}</p>}
      </Block>

      {charts.views.length > 0 && (
        <Block title="Views">
          <ul>{charts.views.map((v) => <li key={v.label + v.name}>{v.label}: {v.name}</li>)}</ul>
        </Block>
      )}

      {charts.fabric_recommendations.length > 0 && (
        <Block title="Fabric recommendations">
          <ul>{charts.fabric_recommendations.map((f, i) => <li key={i}>{f.view ? `${view(f.view)}: ` : ""}{f.note}</li>)}</ul>
        </Block>
      )}

      {charts.notions_required.length > 0 && (
        <Block title="Notions">
          <ul>{charts.notions_required.map((n, i) => <li key={i}>{n.view ? `${view(n.view)}: ` : ""}{n.note}</li>)}</ul>
        </Block>
      )}

      {charts.yardage_chart.length > 0 && (
        <Block title="Yardage chart">
          {groupsOf(charts.yardage_chart, (e) => [e.material, e.view ?? "", e.fabric_width?.text ?? "", e.nap ?? ""].join("|")).map((rows) => {
            const first = rows[0];
            const caption = [first.material, view(first.view), first.fabric_width ? `${shown(first.fabric_width)} wide` : "no width", first.nap]
              .filter(Boolean)
              .join(", ");
            return (
              <Table
                key={caption}
                caption={caption}
                head={["Size", "Amount"]}
                rows={sizes.flatMap((s) => rows.filter((r) => r.size === s).map((r) => [s, shown(r)]))}
              />
            );
          })}
        </Block>
      )}

      {charts.body_measurement_chart.length > 0 && (
        <Block title="Body measurement chart">
          <Table
            head={["Size", ...measures.map(measurementName)]}
            rows={sizes
              .filter((s) => charts.body_measurement_chart.some((e) => e.size === s))
              .map((s) => [
                s,
                ...measures.map((m) => {
                  const e = charts.body_measurement_chart.find((x) => x.size === s && x.measurement_type === m);
                  return e ? shown(e) : "";
                }),
              ])}
          />
        </Block>
      )}

      {charts.finished_measurements.length > 0 && (
        <Block title="Finished garment measurements">
          {groupsOf(charts.finished_measurements, (e) => e.view ?? "").map((rows) => {
            const names = [...new Set(rows.map((e) => e.measurement))];
            return (
              <Table
                key={rows[0].view ?? ""}
                caption={view(rows[0].view) ?? "All views"}
                head={["Size", ...names]}
                rows={sizes
                  .filter((s) => rows.some((e) => e.size === s))
                  .map((s) => [
                    s,
                    ...names.map((n) => {
                      const e = rows.find((x) => x.size === s && x.measurement === n);
                      return e ? shown(e) : "";
                    }),
                  ])}
              />
            );
          })}
        </Block>
      )}
    </div>
  );
}

/** Rows grouped by key, in the order first read. */
function groupsOf<T>(rows: T[], key: (row: T) => string): T[][] {
  const groups = new Map<string, T[]>();
  for (const row of rows) groups.set(key(row), [...(groups.get(key(row)) ?? []), row]);
  return [...groups.values()];
}

/**
 * An amount for display, with the app's own unit name, such as "2 5/8 yd"
 * for "2 5/8 Yd". The text as printed is still what's stored (UNIT-1).
 */
function shown(m: { text?: string; original_text?: string; unit: string | null }): string {
  const text = (m.original_text ?? m.text ?? "").trim();
  if (!m.unit || !(m.unit in units)) return text;
  const label = units[m.unit as UnitCode].label;
  const match = /^(.*?\d[^A-Za-z"”″]*?)\s*[A-Za-z"”″][^\d]*$/.exec(text);
  return match ? `${match[1].trim()} ${label}` : text;
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-section">{title}</h2>
      {children}
    </section>
  );
}

function Table({ caption, head, rows }: { caption?: string; head: string[]; rows: string[][] }) {
  return (
    <div>
      {/* Above the table, so a long caption wraps instead of widening the table. */}
      {caption && <p className="mb-1 text-small text-muted">{caption}</p>}
      <div className="overflow-x-auto">
        <table className="text-small">
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h} className="border-b border-line-soft px-2 py-1 text-left align-bottom font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  // Values stay on one line, such as "30 1/2 in".
                  <td key={j} className="whitespace-nowrap border-b border-line-soft px-2 py-1 tabular-nums">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
