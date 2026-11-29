"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { buttonClass, join, type ButtonSize, type ButtonVariant } from "./Button";

type BackButtonProps = {
  /** Where to go when there's no earlier screen in the app, such as when the app opened here. */
  fallbackHref: string;
  /** The words on the button. Defaults to "‹ Back". */
  children?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
};

/**
 * Returns to the screen you came from. The home screen app has no browser
 * back button, so every screen that isn't a starting point needs a way out.
 * By default it's "‹ Back" for a screen's top-left corner.
 */
export function BackButton({ fallbackHref, children, variant = "quiet", size, className }: BackButtonProps) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={join(buttonClass({ variant, size }), children ? null : "-ml-2", className)}
      onClick={() => {
        // A home screen app starts with one page in its history, so more
        // than one means there's an earlier screen in the app to go back to.
        if (window.history.length > 1) router.back();
        else router.push(fallbackHref);
      }}
    >
      {children ?? "‹ Back"}
    </button>
  );
}
