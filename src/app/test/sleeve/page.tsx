import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackButton } from "@/components/BackButton";
import { Screen, ScreenHeader } from "@/components/Screen";
import { brand } from "@/config/brand";
import { SleeveTest } from "./SleeveTest";

export const metadata: Metadata = {
  title: `Sleeve reading test · ${brand.displayName}`,
};

/**
 * A test page for the early sleeve test (M3, architecture Section 11):
 * photograph a pattern sleeve and see everything the app reads from it.
 * Nothing is saved. Previews and local runs only, never the live app.
 */
export default function SleeveTestPage() {
  if (process.env.NEXT_PUBLIC_VERCEL_ENV === "production") notFound();
  return (
    <Screen width="wide">
      <ScreenHeader leading={<BackButton fallbackHref="/" />} />
      <h1 className="-mt-2 text-title">Sleeve reading test</h1>
      <p className="text-small text-subtle">
        Take the front and back of a pattern sleeve. The app shows what it reads, so you can compare it with the
        sleeve. Nothing is saved. This page is only on previews.
      </p>
      <SleeveTest />
    </Screen>
  );
}
