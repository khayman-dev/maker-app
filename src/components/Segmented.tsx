import { join } from "./Button";

type SegmentedProps<T extends string> = {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
};

/** A row of two to four choices where exactly one is on, such as Grid / List. */
export function Segmented<T extends string>({ label, options, value, onChange, className }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className={join("flex gap-1 rounded-lg bg-surface p-1", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={join(
              "min-h-9 flex-1 rounded-md px-3 text-small",
              on ? "bg-raised font-medium shadow-sm" : "text-muted",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
