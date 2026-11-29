import type { ComponentProps, ReactNode } from "react";
import { join } from "./Button";

/** The look shared by text boxes, menus, and text areas. 16 px text stops iPhone zooming in. */
export const fieldClass =
  "block w-full rounded-lg border border-line bg-field px-3 py-2.5 text-body disabled:opacity-60";

export const labelClass = "block text-label text-muted";

type FieldProps = {
  label: ReactNode;
  /** The id of the input inside, so tapping the label focuses it. */
  htmlFor?: string;
  /** Extra words after the label, such as "· choose any". */
  labelNote?: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  className?: string;
};

/** A labelled form field with an optional hint and error message. */
export function Field({ label, htmlFor, labelNote, hint, error, children, className }: FieldProps) {
  return (
    <div className={join("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className={labelClass}>
        {label}
        {labelNote && <span className="font-normal text-subtle"> {labelNote}</span>}
      </label>
      {children}
      {hint && <p className="text-caption text-subtle">{hint}</p>}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

/** A group of choices, such as chips, with one heading (a fieldset with a legend). */
export function FieldGroup({ label, labelNote, hint, error, children, className }: Omit<FieldProps, "htmlFor">) {
  return (
    <fieldset className={join("flex flex-col gap-1.5", className)}>
      <legend className={join(labelClass, "mb-1.5")}>
        {label}
        {labelNote && <span className="font-normal text-subtle"> {labelNote}</span>}
      </legend>
      {children}
      {hint && <p className="text-caption text-subtle">{hint}</p>}
      <ErrorText>{error}</ErrorText>
    </fieldset>
  );
}

export function TextInput({ className, ...rest }: ComponentProps<"input">) {
  return <input className={join(fieldClass, "min-h-tap", className)} {...rest} />;
}

export function TextArea({ className, ...rest }: ComponentProps<"textarea">) {
  return <textarea className={join(fieldClass, "min-h-24", className)} {...rest} />;
}

export function Select({ className, ...rest }: ComponentProps<"select">) {
  return <select className={join(fieldClass, "min-h-tap", className)} {...rest} />;
}

/** A tick box with its words beside it. The whole row is the tap area. */
export function Checkbox({ label, className, ...rest }: Omit<ComponentProps<"input">, "type"> & { label: ReactNode }) {
  return (
    <label className={join("flex min-h-tap items-center gap-3 text-small", className)}>
      <input type="checkbox" className="h-5 w-5 shrink-0 accent-primary" {...rest} />
      {label}
    </label>
  );
}

/** An error message, or nothing. Read out by screen readers when it appears. */
export function ErrorText({ children, className }: { children?: ReactNode; className?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className={join("text-small text-danger", className)}>
      {children}
    </p>
  );
}
