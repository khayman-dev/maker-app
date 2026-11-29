"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SpotCheckPanel } from "@/app/capture/SpotCheckPanel";
import { Button } from "@/components/Button";
import { ErrorText } from "@/components/Field";
import type { SleeveCharts } from "@/core/ai/readPatternSleeve";
import type { Lists } from "@/core/attributes/types";
import type { Attributes } from "@/core/attributes/values";
import { withSpotCheck } from "@/core/capture/patternRead";
import { chartChecks, startSpotCheck, type ChartKey, type SpotCheck } from "@/core/capture/spotCheck";
import { createClient } from "@/lib/supabase/client";

/**
 * The spot check for a pattern saved with charts not checked yet (CAP-6,
 * decision 0014). The same check as on Add an item, for those charts only.
 * Fixes and marks are saved when the user taps Save. A chart whose entries
 * are all confirmed is marked spot-checked; the others stay not checked yet.
 */
export function SavedSpotCheck({
  itemId,
  attributes,
  charts: savedCharts,
  unchecked,
  lists,
  photos,
}: {
  itemId: string;
  attributes: Attributes;
  charts: SleeveCharts;
  unchecked: ChartKey[];
  lists: Lists;
  photos: string[];
}) {
  const router = useRouter();
  const [charts, setCharts] = useState(savedCharts);
  const [check, setCheck] = useState<SpotCheck | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  function start() {
    setCharts(savedCharts);
    setCheck(startSpotCheck(savedCharts, unchecked));
    setMessage(null);
    setDone(null);
  }

  async function save() {
    if (!check) return;
    setSaving(true);
    setMessage(null);
    const marks = chartChecks(check);
    const { error } = await createClient()
      .from("items")
      .update({ attributes: withSpotCheck(attributes, charts, unchecked, marks) })
      .eq("id", itemId);
    setSaving(false);
    if (error) {
      setMessage(`The check wasn't saved: ${error.message}`);
      return;
    }
    const checked = unchecked.filter((key) => marks[key] === "spot_checked").length;
    setCheck(null);
    setDone(
      checked === unchecked.length
        ? "Charts saved as spot-checked."
        : checked === 0
          ? "Fixes saved. The charts are still not checked yet."
          : `${checked} of ${unchecked.length} charts saved as spot-checked.`,
    );
    router.refresh();
  }

  if (unchecked.length === 0) return done ? <p className="text-small text-subtle" role="status">{done}</p> : null;

  if (!check) {
    return (
      <section className="flex flex-col gap-3 rounded-xl bg-surface p-4">
        <div>
          <h2 className="text-body font-medium">Charts not checked yet</h2>
          <p className="mt-1 text-small text-muted">
            {unchecked.length === 1 ? "One chart was" : "Some charts were"} saved as read. Compare a few entries with
            the photos to mark {unchecked.length === 1 ? "it" : "them"} spot-checked.
          </p>
        </div>
        {done && (
          <p className="text-small text-subtle" role="status">
            {done}
          </p>
        )}
        <Button onClick={start}>Spot-check the charts</Button>
      </section>
    );
  }

  const confirmed = check.items.some((i) => i.status === "confirmed");
  return (
    <section className="flex flex-col gap-3">
      <SpotCheckPanel
        check={check}
        onCheck={setCheck}
        charts={charts}
        onCharts={setCharts}
        lists={lists}
        photos={photos}
        disabled={saving}
      />
      <ErrorText>{message}</ErrorText>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => setCheck(null)} disabled={saving}>
          Cancel
        </Button>
        <Button className="flex-1" onClick={save} disabled={saving || !confirmed}>
          {saving ? "Saving…" : "Save the check"}
        </Button>
      </div>
    </section>
  );
}
