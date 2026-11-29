"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { ErrorText } from "@/components/Field";
import { PatternCharts } from "@/components/PatternCharts";
import type { ListValue } from "@/core/attributes/types";
import { disagreements } from "@/core/capture/patternRead";
import { startPatternRead, type PatternRead as PatternReadResult } from "@/core/capture/readPattern";
import { keepScreenOn } from "@/core/capture/wakeLock";
import { startPhotoReview, type Review } from "@/core/voice/review";
import type { SpotCheck } from "@/core/capture/spotCheck";
import { ReviewPanel } from "./ReviewPanel";
import { SpotCheckPanel } from "./SpotCheckPanel";

/**
 * Reads a pattern from its photos on Add an item (CAP-4). The short details
 * are reviewed before saving, like voice entry (CAP-6). The views, fabric
 * recommendations, notions, and charts are shown as read, and the charts are
 * saved marked "not checked yet" until the spot check arrives (decision 0014).
 *
 * The read finishes on the server even if the phone sleeps, and the screen
 * is kept on while it runs where the phone allows.
 */
export function PatternRead({
  photos,
  photoPreviews,
  spotCheck,
  onSpotCheck,
  read,
  onRead,
  onChartsCorrected,
  review,
  onReview,
  voiceReview,
  onAddOwn,
  onWorking,
  disabled,
}: {
  photos: Blob[];
  /** Preview addresses of the same photos, to compare with in the spot check. */
  photoPreviews: string[];
  spotCheck: SpotCheck | null;
  onSpotCheck: (check: SpotCheck) => void;
  read: PatternReadResult | null;
  /** A new read. */
  onRead: (read: PatternReadResult | null) => void;
  /** A chart entry corrected in the spot check. */
  onChartsCorrected: (charts: PatternReadResult["proposal"]["charts"]) => void;
  review: Review | null;
  onReview: (review: Review | null) => void;
  /** A spoken description's review, to point out details the two disagree on. */
  voiceReview: Review | null;
  onAddOwn: (listKey: string, label: string) => Promise<ListValue>;
  onWorking: (working: boolean) => void;
  disabled: boolean;
}) {
  const [reading, setReading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [readPhotoCount, setReadPhotoCount] = useState(0);
  // Charts aren't checked or edited here yet, so they start folded away.
  const [showCharts, setShowCharts] = useState(false);

  useEffect(() => onWorking(reading), [reading, onWorking]);

  // Keeps the screen on while reading. The phone drops the lock when the
  // screen is hidden, so it's asked for again on coming back.
  const releaseLock = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!reading) return;
    const take = () => {
      if (document.visibilityState !== "visible") return;
      void keepScreenOn().then((release) => {
        releaseLock.current?.();
        releaseLock.current = release;
      });
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      document.removeEventListener("visibilitychange", take);
      releaseLock.current?.();
      releaseLock.current = null;
    };
  }, [reading]);

  async function readPattern() {
    setReading(true);
    setMessage(null);
    const outcome = await startPatternRead(photos);
    setReading(false);
    if (outcome.ok) {
      setReadPhotoCount(photos.length);
      onRead(outcome.read);
      onReview(startPhotoReview(outcome.read));
    } else {
      // The photos stay, so the item can still be saved and filled in by hand (CAP-7).
      setMessage(`${outcome.failure.message} You can still save the photos and add details later.`);
    }
  }

  const conflicts = review && voiceReview ? disagreements(review, voiceReview) : [];
  const toCheck = [...(read?.proposal.toCheck ?? []), ...conflicts];

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {!read || readPhotoCount !== photos.length ? (
        <>
          <Button variant="secondary" size="large" fullWidth onClick={readPattern} disabled={disabled || reading}>
            {reading ? "Reading the pattern…" : read ? "Read again with these photos" : "Read the pattern"}
          </Button>
          <p className="text-small text-subtle" role={reading ? "status" : undefined}>
            {reading
              ? "This can take a minute. It keeps going even if your phone sleeps."
              : "Fills in the details and charts from the sleeve and instruction photos, up to six."}
          </p>
        </>
      ) : null}
      <ErrorText>{message}</ErrorText>

      {read && review && (
        <>
          {toCheck.length > 0 && (
            <div className="rounded-xl border border-line p-4">
              <h3 className="text-body font-medium">Needs checking</h3>
              <ul className="mt-1 list-disc pl-5 text-small">
                {toCheck.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          )}
          <ReviewPanel review={review} onChange={onReview} onAddOwn={onAddOwn} disabled={disabled} />
          {spotCheck && (
            <SpotCheckPanel
              check={spotCheck}
              onCheck={onSpotCheck}
              charts={read.proposal.charts}
              onCharts={onChartsCorrected}
              lists={read.lists}
              photos={photoPreviews}
              disabled={disabled}
            />
          )}
          {/* Fabric advice stays in view; the charts fold away until wanted. */}
          <PatternCharts charts={read.proposal.charts} lists={read.lists} headingLevel="h3" parts="lists" />
          {countCharts(read) > 0 && (
            <Button variant="secondary" onClick={() => setShowCharts((v) => !v)} aria-expanded={showCharts}>
              {showCharts ? "Hide charts" : `Show charts (${countCharts(read)})`}
            </Button>
          )}
          {showCharts && (
            <PatternCharts
              charts={read.proposal.charts}
              lists={read.lists}
              headingLevel="h3"
              parts="charts"
              chartNote="Charts you spot-check above are saved as spot-checked. You can check and edit whole charts on a computer later."
            />
          )}
        </>
      )}
    </div>
  );
}

/** How many of the three charts have entries. */
function countCharts(read: PatternReadResult): number {
  const c = read.proposal.charts;
  return [c.yardage_chart, c.body_measurement_chart, c.finished_measurements].filter((e) => e.length > 0).length;
}
