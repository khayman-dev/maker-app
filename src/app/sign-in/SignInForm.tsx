"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Email sign-in with a one-time code. A code, not a link: on iPhone a link
 * opens Safari, which has separate storage from the home screen app, so the
 * app itself would stay signed out (decision 0006).
 */
export function SignInForm() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function sendCode(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const { error } = await createClient().auth.signInWithOtp({
      email: email.trim(),
      // The email links back to whichever address the app is running on.
      options: { emailRedirectTo: window.location.origin },
    });
    setBusy(false);
    if (error) {
      setMessage(error.message);
      return;
    }
    setStep("code");
  }

  async function checkCode(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const { error } = await createClient().auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: "email",
    });
    if (error) {
      setBusy(false);
      setMessage("That code didn't work. Check it, or send a new one.");
      return;
    }
    router.replace("/");
    router.refresh();
  }

  const input =
    "w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-base dark:border-zinc-700 dark:bg-zinc-900";
  const button =
    "w-full rounded-lg bg-zinc-900 px-3 py-3 font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900";

  if (step === "email") {
    return (
      <form onSubmit={sendCode} className="flex flex-col gap-3">
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={input}
        />
        <button type="submit" disabled={busy} className={button}>
          {busy ? "Sending…" : "Email me a sign-in code"}
        </button>
        {message && <p className="text-sm text-red-700 dark:text-red-400">{message}</p>}
      </form>
    );
  }

  return (
    <form onSubmit={checkCode} className="flex flex-col gap-3">
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        We sent a code to <span className="font-medium">{email}</span>. Enter it here.
      </p>
      <label htmlFor="code" className="text-sm font-medium">
        Sign-in code
      </label>
      <input
        id="code"
        type="text"
        autoComplete="one-time-code"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={10}
        required
        value={code}
        onChange={(e) => setCode(e.target.value)}
        className={`${input} tracking-widest`}
      />
      <button type="submit" disabled={busy} className={button}>
        {busy ? "Checking…" : "Sign in"}
      </button>
      {message && <p className="text-sm text-red-700 dark:text-red-400">{message}</p>}
      <button
        type="button"
        onClick={() => {
          setStep("email");
          setCode("");
          setMessage(null);
        }}
        className="text-sm text-zinc-600 underline dark:text-zinc-400"
      >
        Use a different email or send a new code
      </button>
    </form>
  );
}
