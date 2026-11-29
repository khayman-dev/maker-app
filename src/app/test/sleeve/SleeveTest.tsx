"use client";

import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { ErrorText } from "@/components/Field";
import { PhotoTile, RemovePhotoButton } from "@/components/PhotoTile";
import { SizeChart } from "@/components/SizeChart";
import type { SleeveProposal } from "@/core/ai";
import { maxSleevePhotos } from "@/core/ai/readPatternSleeve";
import { gridRows, sizeOrder } from "@/core/attributes/chartGrid";
import { viewCaption } from "@/core/attributes/patternViews";
import type { Lists } from "@/core/attributes/types";
import { preparePhoto } from "@/core/capture/preparePhoto";
import { startPatternRead, waitForPatternRead, type PatternReadOutcome } from "@/core/capture/readPattern";
import { keepScreenOn } from "@/core/capture/wakeLock";

type Result = { proposal: SleeveProposal; lists: Lists; seconds: number };

// The read in progress, so a page the phone reloaded after sleeping picks it up again.
const JOB_KEY = "stash-sleeve-test-job";
const remember = (job: string | null) => {
  try {
    if (job) sessionStorage.setItem(JOB_KEY, job);
    else sessionStorage.removeItem(JOB_KEY);
  } catch {}
};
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

  // Keeps the screen on while reading. The phone drops the lock when the
  // screen is hidden, so it's asked for again on coming back.
  const releaseLock = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (state !== "reading") return;
    const take = () => {
      if (document.visibilityState === "visible") {
        void keepScreenOn().then((release) => {
          releaseLock.current?.();
          releaseLock.current = release;
        });
      }
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      document.removeEventListener("visibilitychange", take);
      releaseLock.current?.();
      releaseLock.current = null;
    };
  }, [state]);

  function finish(outcome: PatternReadOutcome) {
    remember(null);
    if (outcome.ok) setResult(outcome.read);
    else setMessage(outcome.failure.message);
    setState("idle");
  }

  // A read started before the phone reloaded the page is picked up again.
  useEffect(() => {
    let job: string | null = null;
    try {
      job = sessionStorage.getItem(JOB_KEY);
    } catch {}
    if (!job) return;
    let cancelled = false;
    queueMicrotask(() => !cancelled && setState("reading"));
    void waitForPatternRead(job).then((outcome) => !cancelled && finish(outcome));
    return () => {
      cancelled = true;
    };
  }, []);

  async function read() {
    setState("reading");
    setMessage(null);
    setResult(null);
    finish(await startPatternRead(photos.map((p) => p.photo), { onStarted: remember }));
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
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
        {state === "reading" && (
          <p className="text-small text-subtle" role="status">
            The read keeps going even if your phone sleeps. Come back here and it will show up.
          </p>
        )}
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
  // Every chart shares one set of size columns, in the sleeve's order.
  const sizes = sizeOrder(charts.body_measurement_chart, charts.yardage_chart, charts.finished_measurements);
  const view = (v: string | null) => viewCaption(v, charts.views, { maxNameLength: 24 });

  return (
    <div className="flex min-w-0 flex-col gap-6">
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
          {groupsOf(charts.yardage_chart, (e) => `${e.material}|${e.view ?? ""}`).map((rows) => {
            // A nap note every row shares goes in the title, so rows just name the width.
            const naps = new Set(rows.map((e) => e.nap ?? ""));
            const sharedNap = naps.size === 1 ? [...naps][0] : null;
            const width = (e: (typeof rows)[number]) =>
              e.fabric_width ? `${e.fabric_width.amount}${e.fabric_width.unit === "in" ? '"' : ` ${e.fabric_width.unit ?? ""}`}` : "No width";
            return (
              <SizeChart
                key={`${rows[0].material}|${rows[0].view ?? ""}`}
                title={[rows[0].material, view(rows[0].view), sharedNap].filter(Boolean).join(", ")}
                sizes={sizes}
                rows={gridRows(rows, sizes, (e) => (sharedNap !== null ? width(e) : [width(e), e.nap].filter(Boolean).join(", ")))}
              />
            );
          })}
        </Block>
      )}

      {charts.body_measurement_chart.length > 0 && (
        <Block title="Body measurements">
          <SizeChart sizes={sizes} rows={gridRows(charts.body_measurement_chart, sizes, (e) => measurementName(e.measurement_type))} />
        </Block>
      )}

      {charts.finished_measurements.length > 0 && (
        <Block title="Finished garment measurements">
          <SizeChart
            sizes={sizes}
            rows={gridRows(charts.finished_measurements, sizes, (e) => (e.view ? `${e.view} ${e.measurement}` : e.measurement))}
          />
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

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h2 className="text-section">{title}</h2>
      {children}
    </section>
  );
}
