import type { ComponentProps } from "react";
import { join } from "./Button";

type ChipProps = Omit<ComponentProps<"button">, "type"> & {
  /** Whether the chip is chosen. */
  selected: boolean;
  /**
   * "large" for a grid of big choices, such as item type on the capture screen;
   * "medium" for a row of item types; "small" for values inside filters and forms.
   */
  size?: ChipSize;
  /**
   * How the chip reports being chosen to screen readers:
   * "checkbox" when several can be chosen, "radio" when one can,
   * "pressed" for a toggle such as a type chip in a row.
   */
  kind?: "checkbox" | "radio" | "pressed";
};

type ChipSize = "large" | "medium" | "small";

const chipSizes: Record<ChipSize, string> = {
  large: "min-h-12 rounded-xl px-3 text-body",
  medium: "min-h-tap rounded-full px-4 text-small",
  small: "min-h-tap rounded-full px-3 text-small",
};

export function chipClass(selected: boolean, size: ChipSize = "small"): string {
  return join(
    "inline-flex shrink-0 items-center justify-center border",
    chipSizes[size],
    selected ? "border-primary bg-primary text-on-primary" : "border-line",
  );
}

/** A filter chip or choice chip: tap to choose, tap again to clear. */
export function Chip({ selected, size = "small", kind = "checkbox", className, ...rest }: ChipProps) {
  const state = kind === "pressed" ? { "aria-pressed": selected } : { role: kind, "aria-checked": selected };
  return <button type="button" className={join(chipClass(selected, size), className)} {...state} {...rest} />;
}

/** A dashed chip for "+ Add your own" style actions next to a row of chips. */
export function AddChip({ className, ...rest }: Omit<ComponentProps<"button">, "type">) {
  return (
    <button
      type="button"
      className={join(
        "inline-flex min-h-tap items-center rounded-full border border-dashed border-line px-3 text-small text-muted",
        className,
      )}
      {...rest}
    />
  );
}
