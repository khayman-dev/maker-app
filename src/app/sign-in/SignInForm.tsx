"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/Button";
import { ErrorText, Field, TextInput } from "@/components/Field";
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
      // New accounts aren't made here: accounts are added in Supabase, so a
      // stranger who finds the address can't sign up (BETA-1, decision 0017).
      // The real lock is Supabase's "Allow new users to sign up" setting.
      options: { emailRedirectTo: window.location.origin, shouldCreateUser: false },
    });
    setBusy(false);
    if (error) {
      setMessage(
        /sign ?ups? not allowed|not found/i.test(error.message)
          ? "There's no account for that email. Accounts are by invitation only."
          : error.message,
      );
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

  if (step === "email") {
    return (
      <form onSubmit={sendCode} className="flex flex-col gap-3">
        <Field label="Email" htmlFor="email">
          <TextInput
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Button type="submit" disabled={busy} fullWidth>
          {busy ? "Sending…" : "Email me a sign-in code"}
        </Button>
        <ErrorText>{message}</ErrorText>
      </form>
    );
  }

  return (
    <form onSubmit={checkCode} className="flex flex-col gap-3">
      <p className="text-small text-muted">
        We sent a code to <span className="font-medium">{email}</span>. Enter it here.
      </p>
      <Field label="Sign-in code" htmlFor="code">
        <TextInput
          id="code"
          type="text"
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={10}
          required
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="tracking-widest"
        />
      </Field>
      <Button type="submit" disabled={busy} fullWidth>
        {busy ? "Checking…" : "Sign in"}
      </Button>
      <ErrorText>{message}</ErrorText>
      <Button
        variant="quiet"
        onClick={() => {
          setStep("email");
          setCode("");
          setMessage(null);
        }}
      >
        Use a different email or send a new code
      </Button>
    </form>
  );
}
