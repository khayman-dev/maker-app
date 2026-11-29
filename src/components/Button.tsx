import Link from "next/link";
import type { ComponentProps } from "react";

export type ButtonVariant = "primary" | "secondary" | "danger" | "quiet" | "quietDanger";
export type ButtonSize = "large" | "medium" | "small";

type Style = { variant?: ButtonVariant; size?: ButtonSize; fullWidth?: boolean };

const variants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary font-medium",
  secondary: "border border-line font-medium",
  danger: "bg-danger-fill text-on-danger font-medium",
  // Text buttons, such as Done in a header or Sign out.
  quiet: "text-muted underline",
  quietDanger: "text-danger underline",
};

const boxSizes: Record<ButtonSize, string> = {
  // The main action on a screen: easy to hit with a thumb.
  large: "min-h-14 rounded-xl px-4 py-3 text-lg",
  medium: "min-h-tap rounded-xl px-4 py-2 text-body",
  small: "min-h-tap rounded-lg px-3 py-2 text-small",
};

/** Text buttons stay small to look at but keep a full-size tap area. */
const quietSizes: Record<ButtonSize, string> = {
  large: "min-h-tap px-2 text-body",
  medium: "min-h-tap px-2 text-small",
  small: "min-h-tap px-1 text-small",
};

/** The classes for a button, for the rare case a component can't be used. */
export function buttonClass({ variant = "primary", size = "medium", fullWidth = false }: Style = {}): string {
  const quiet = variant === "quiet" || variant === "quietDanger";
  return [
    "inline-flex items-center justify-center gap-2 text-center disabled:opacity-40",
    variants[variant],
    quiet ? quietSizes[size] : boxSizes[size],
    fullWidth ? "w-full" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

type ButtonProps = ComponentProps<"button"> & Style;

/** A button. Defaults to type="button" so it never submits a form by accident. */
export function Button({ variant, size, fullWidth, className, type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={join(buttonClass({ variant, size, fullWidth }), className)} {...rest} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & Style;

/** A link that looks like a button. */
export function ButtonLink({ variant, size, fullWidth, className, ...rest }: ButtonLinkProps) {
  return <Link className={join(buttonClass({ variant, size, fullWidth }), className)} {...rest} />;
}

export function join(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}
