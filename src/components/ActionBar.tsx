import type { ReactNode } from "react";

/**
 * A row of buttons pinned to the bottom of the screen, in thumb reach
 * for one-handed use (MOB-3). Put it last in a Screen with bottomBar,
 * and it stays on screen while the content above it scrolls.
 *
 * The home screen app reaches the bottom edge of the iPhone, where the home
 * indicator sits, and the phone's own safe-area value isn't given to the page
 * there. So it gets a fixed extra space at the bottom.
 */
export function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-gutter mt-auto flex gap-3 border-t border-line-soft bg-background px-gutter pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] standalone:pb-[max(2rem,env(safe-area-inset-bottom))]">
      {children}
    </div>
  );
}
