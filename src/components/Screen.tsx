import type { ReactNode } from "react";
import { join } from "./Button";

type ScreenProps = {
  /** "narrow" for forms and single items; "wide" for the stash grid; "full" for computer-only screens such as chart editing. */
  width?: "narrow" | "wide" | "full";
  /** Space between the screen's parts: "normal", or "loose" for screens with a few big parts. */
  spacing?: "normal" | "loose";
  /** True when the screen ends with an ActionBar, which brings its own bottom space. */
  bottomBar?: boolean;
  children: ReactNode;
  className?: string;
};

/** A screen's main area, with the standard side space and width. */
export function Screen({ width = "narrow", spacing = "normal", bottomBar = false, children, className }: ScreenProps) {
  return (
    <main
      className={join(
        "mx-auto flex w-full flex-1 flex-col px-gutter pt-2 standalone:pt-6",
        bottomBar ? "pb-0" : "pb-10",
        spacing === "loose" ? "gap-6" : "gap-4",
        width === "full" ? "max-w-6xl" : width === "wide" ? "max-w-3xl" : "max-w-md",
        className,
      )}
    >
      {children}
    </main>
  );
}

type ScreenHeaderProps = {
  /** The screen's title. Leave out for screens whose title sits in the content. */
  title?: ReactNode;
  /** Links or buttons on the left, such as a back link. */
  leading?: ReactNode;
  /** Links or buttons on the right, such as Done. */
  actions?: ReactNode;
};

/** The row at the top of a screen: back link, title, and actions. */
export function ScreenHeader({ title, leading, actions }: ScreenHeaderProps) {
  return (
    <header className="flex min-h-tap items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
        {leading}
        {title && <h1 className="truncate text-title">{title}</h1>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </header>
  );
}
