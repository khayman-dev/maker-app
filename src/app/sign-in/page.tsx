import type { Metadata } from "next";
import { brand } from "@/config/brand";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = {
  title: `Sign in · ${brand.displayName}`,
};

export default function SignInPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <h1 className="text-center text-2xl font-semibold">{brand.displayName}</h1>
        <p className="mt-1 mb-8 text-center text-zinc-600 dark:text-zinc-400">{brand.tagline}</p>
        <SignInForm />
      </div>
    </main>
  );
}
