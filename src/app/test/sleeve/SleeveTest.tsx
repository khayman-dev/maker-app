"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Button } from "@/components/Button";
import { ErrorText } from "@/components/Field";
import { PhotoTile, RemovePhotoButton } from "@/components/PhotoTile";
import type { SleeveProposal } from "@/core/ai";
import { viewCaption } from "@/core/attributes/patternViews";
import type { AttributeDefinition, Lists } from "@/core/attributes/types";
import { preparePhoto } from "@/core/capture/preparePhoto";

type Result = { proposal: SleeveProposal; definitions: AttributeDefinition[]; lists: Lists; seconds: number };
type Photo = { key: string; photo: Blob; preview: string };

/** Front and back photos in, everything read out. Nothing is saved. */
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
        setPhotos((p) => [...p, { key: crypto.randomUUID(), photo: prepared.photo, preview: URL.createObjectURL(prepared.photo) }].slice(0, 2));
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
    photos.forEach((p, i) => body.append("photos", p.photo, `${i === 0 ? "front" : "back"}.jpg`));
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
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {photos.map((p, i) => (
            <PhotoTile key={p.key} src={p.preview} alt={i === 0 ? "Front" : "Back"}>
              <RemovePhotoButton onClick={() => setPhotos((all) => all.filter((x) => x.key !== p.key))} aria-label="Remove photo" />
            </PhotoTile>
          ))}
        </div>
        {photos.length < 2 && (
          <Button variant="secondary" onClick={() => input.current?.click()}>
            {photos.length === 0 ? "Take or choose the front" : "Add the back"}
          </Button>
        )}
        <Button onClick={read} disabled={photos.length === 0 || state === "reading"}>
          {state === "reading" ? "Reading the sleeve… this can take a minute" : "Read the sleeve"}
        </Button>
        <ErrorText>{message}</ErrorText>
      </section>
      {result && <SleeveResult result={result} />}
    </div>
  );
}

function SleeveResult({ result }: { result: Result }) {
  const { proposal, lists } = result;
  const { charts } = proposal;
  const measurementLabel = (value: string) =>
    (lists.measurement_type ?? []).find((v) => v.value === value)?.label ?? `${value} (not on the list)`;
  // One table per material, view, and fabric width, in the order read.
  const groups = [...new Set(charts.yardage_chart.map((e) => groupKey(e)))];
  const sizes = [...new Set([...charts.yardage_chart.map((e) => e.size), ...charts.body_measurement_chart.map((e) => e.size)])];
  const measures = [...new Set(charts.body_measurement_chart.map((e) => e.measurement_type))];

  return (
    <div className="flex flex-col gap-6">
      <p className="text-small text-subtle">Read in {result.seconds} seconds.</p>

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

      <Block title={`Yardage chart (${charts.yardage_chart.length} entries)`}>
        {groups.map((group) => {
          const rows = charts.yardage_chart.filter((e) => groupKey(e) === group);
          const first = rows[0];
          const caption = [
            first.material,
            viewCaption(first.view, charts.views, { maxNameLength: 24 }),
            first.fabric_width ? `${first.fabric_width.text} wide` : "no width",
            first.nap,
          ]
            .filter(Boolean)
            .join(", ");
          return (
            <Table
              key={group}
              caption={caption}
              head={["Size", "Amount"]}
              rows={sizes.flatMap((s) => rows.filter((r) => r.size === s).map((r) => [s, r.original_text]))}
            />
          );
        })}
      </Block>

      <Block title={`Body measurement chart (${charts.body_measurement_chart.length} entries)`}>
        <Table
          head={["Size", ...measures.map(measurementLabel)]}
          rows={sizes
            .filter((s) => charts.body_measurement_chart.some((e) => e.size === s))
            .map((s) => [s, ...measures.map((m) => charts.body_measurement_chart.find((e) => e.size === s && e.measurement_type === m)?.original_text ?? "")])}
        />
      </Block>

      {charts.fabric_recommendations.length > 0 && (
        <Block title="Fabric recommendations">
          <ul>{charts.fabric_recommendations.map((f, i) => <li key={i}>{f.view ? `${viewCaption(f.view, charts.views)}: ` : ""}{f.note}</li>)}</ul>
        </Block>
      )}
      {charts.notions_required.length > 0 && (
        <Block title="Notions">
          <ul>{charts.notions_required.map((n, i) => <li key={i}>{n.view ? `${viewCaption(n.view, charts.views)}: ` : ""}{n.note}</li>)}</ul>
        </Block>
      )}
      {proposal.toCheck.length > 0 && (
        <Block title="Needs checking">
          <ul>{proposal.toCheck.map((u) => <li key={u}>{u}</li>)}</ul>
        </Block>
      )}
    </div>
  );
}

const groupKey = (e: SleeveProposal["charts"]["yardage_chart"][number]) =>
  [e.material, e.view ?? "", e.fabric_width?.text ?? "", e.nap ?? ""].join("|");

function Block({ title, children }: { title: string; children: React.ReactNode }) {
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
          <tr>{head.map((h) => <th key={h} className="border-b border-line-soft px-2 py-1 text-left font-medium">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => <td key={j} className="border-b border-line-soft px-2 py-1 tabular-nums">{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}
