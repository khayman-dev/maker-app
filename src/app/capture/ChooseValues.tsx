"use client";

import { Chip } from "@/components/Chip";
import type { Choice, Conflict } from "@/core/capture/patternRead";

/**
 * Details the photos and the spoken description give differently, such as
 * sizes 6 to 22 on the sleeve and 6 to 24 said out loud. Both are shown and
 * the user picks one for each before saving (VOICE-7).
 */
export function ChooseValues({
  conflicts,
  choices,
  onChoose,
  disabled,
}: {
  conflicts: Conflict[];
  choices: Record<string, Choice>;
  onChoose: (key: string, choice: Choice) => void;
  disabled: boolean;
}) {
  return (
    // Styled like the spot check panel, so it stands out the same way.
    <section className="flex flex-col gap-3 rounded-xl bg-surface p-4">
      <div>
        <h2 className="text-body font-medium">Choose one</h2>
        <p className="mt-1 text-small text-muted">
          The photos and what you said give {conflicts.length === 1 ? "this detail" : "these details"} differently. Choose
          which to keep.
        </p>
      </div>
      {conflicts.map((c) => (
        <div key={c.key} className="flex flex-col gap-2 rounded-lg bg-background p-3" role="radiogroup" aria-label={c.label}>
          <p className="text-small text-muted">{c.label}</p>
          {(
            [
              ["photo", "From the photos", c.photo],
              ["voice", "What you said", c.voice],
            ] as const
          ).map(([choice, source, value]) => (
            <Chip
              key={choice}
              kind="radio"
              size="large"
              selected={choices[c.key] === choice}
              onClick={() => onChoose(c.key, choice)}
              disabled={disabled}
              className="flex-col !items-start py-2 text-left"
            >
              <span className="text-caption opacity-80">{source}</span>
              <span className="break-words">{value}</span>
            </Chip>
          ))}
        </div>
      ))}
    </section>
  );
}
