import type { Metadata } from "next";
import { brand } from "@/config/brand";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = {
  title: `Sign in · ${brand.displayName}`,
};

export default function SignInPage() {
  return (
    // The form sits near the top, not in the middle, so the iPhone keyboard
    // and Safari's address bar don't cover the field being typed in.
    <main className="flex flex-1 flex-col items-center px-6 pt-10 pb-6 standalone:pt-12">
      <div className="w-full max-w-sm">
        <h1 className="text-center text-2xl font-semibold">{brand.displayName}</h1>
        <p className="mt-1 mb-8 text-center text-muted">{brand.tagline}</p>
        <SignInForm />
      </div>
    </main>
  );
}
