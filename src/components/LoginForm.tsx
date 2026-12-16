"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createSupabaseBrowserClient } from "@/utils/supabase/client";

type Method = "phone" | "email" | "password";

function isSameOriginPath(path: string) {
  return path.startsWith("/") && !path.startsWith("//");
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get("redirect");
  const target =
    redirectParam && isSameOriginPath(redirectParam) ? redirectParam : "/account";

  const [method, setMethod] = useState<Method>("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [pendingPhone, setPendingPhone] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const hasKey =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

  // Shared post-success handler: refresh the session, then land on the target.
  function succeed() {
    startTransition(async () => {
      router.push(target);
      router.refresh();
    });
  }

  function clearFeedback() {
    setError(null);
    setNotice(null);
  }

  async function handlePhoneOtp() {
    clearFeedback();
    const number = phone.trim();
    if (!number || number.replace(/\D/g, "").length < 8) {
      setError("Enter a full phone number with country code, e.g. +91 98…");
      return;
    }
    startTransition(async () => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOtp({
        phone: number,
        options: { channel: "sms" },
      });
      if (error) {
        setError(error.message);
      } else {
        setPendingPhone(number);
        setCode("");
        setNotice(`Code sent to ${number}. Check your SMS.`);
      }
    });
  }

  async function handleVerifyCode() {
    clearFeedback();
    if (!pendingPhone) return;
    if (code.trim().length < 4) {
      setError("Enter the 6-digit code from your SMS.");
      return;
    }
    startTransition(async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase.auth.verifyOtp({
        phone: pendingPhone,
        token: code.trim(),
        type: "sms",
      });
      if (error) {
        setError(error.message);
      } else if (data.user) {
        setPendingPhone(null);
        succeed();
      } else {
        setNotice("Almost there — check your SMS for the code.");
      }
    });
  }

  async function handleEmailLink() {
    clearFeedback();
    const addr = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(addr)) {
      setError("Enter a valid email address.");
      return;
    }
    startTransition(async () => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOtp({
        email: addr,
        options: { emailRedirectTo: window.location.origin + target },
      });
      if (error) {
        setError(error.message);
      } else {
        setNotice(`Sign-in link sent to ${addr}. Open it in your email.`);
      }
    });
  }

  async function handlePassword() {
    clearFeedback();
    const addr = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(addr)) {
      setError("Enter a valid email address.");
      return;
    }
    startTransition(async () => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: addr,
        password,
      });
      if (error) {
        setError(error.message);
      } else {
        succeed();
      }
    });
  }

  if (!hasKey) {
    return (
      <div className="rounded-lg border border-sand bg-white/60 p-4 text-sm text-ink">
        <p className="font-medium">Supabase is not connected yet.</p>
        <p className="mt-1 text-mist">
          Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>{" "}
          to <code className="font-mono">.env.local</code>, then restart the dev server.
        </p>
      </div>
    );
  }

  const tabClass = (active: boolean) =>
    `flex-1 rounded-t-lg px-3 py-2 text-sm transition-colors ${
      active
        ? "bg-white text-indigo"
        : "bg-cream-deep text-mist hover:bg-sand/50 hover:text-ink"
    }`;

  return (
    <div>
      <h1 className="font-serif text-3xl text-indigo">Sign in</h1>
      <p className="mt-1 text-sm text-mist">
        Track your orders or manage customization requests.
      </p>

      <div className="mt-6 flex gap-1 rounded-lg border border-sand p-1">
        <button
          type="button"
          className={tabClass(method === "phone")}
          onClick={() => {
            setMethod("phone");
            clearFeedback();
          }}
        >
          Phone
        </button>
        <button
          type="button"
          className={tabClass(method === "email")}
          onClick={() => {
            setMethod("email");
            clearFeedback();
          }}
        >
          Email
        </button>
        <button
          type="button"
          className={tabClass(method === "password")}
          onClick={() => {
            setMethod("password");
            clearFeedback();
          }}
        >
          Password
        </button>
      </div>

      <div className="rounded-b-lg border border-t-0 border-sand bg-white p-4">
        {method === "phone" &&
          (pendingPhone ? (
            <div className="flex flex-col gap-3">
              <label className="text-sm text-mist">
                Verification code · {pendingPhone}
                <input
                  className="mt-1 w-full rounded-md border border-sand bg-cream px-3 py-2 text-ink outline-none focus:border-indigo"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="6-digit code"
                />
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={handleVerifyCode}
                className="w-full rounded-full bg-indigo px-4 py-2.5 font-medium text-cream transition-colors hover:bg-indigo-deep disabled:opacity-50"
              >
                {busy ? "Verifying…" : "Verify & sign in"}
              </button>
              <button
                type="button"
                onClick={() => setPendingPhone(null)}
                className="text-xs text-mist hover:text-ink"
              >
                Use a different number
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <label className="text-sm text-mist">
                Phone number
                <input
                  className="mt-1 w-full rounded-md border border-sand bg-cream px-3 py-2 text-ink outline-none focus:border-indigo"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="+91 98765 43210"
                />
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={handlePhoneOtp}
                className="w-full rounded-full bg-indigo px-4 py-2.5 font-medium text-cream transition-colors hover:bg-indigo-deep disabled:opacity-50"
              >
                {busy ? "Sending code…" : "Send code"}
              </button>
            </div>
          ))}

        {method === "email" && (
          <div className="flex flex-col gap-3">
            <label className="text-sm text-mist">
              Email address
              <input
                className="mt-1 w-full rounded-md border border-sand bg-cream px-3 py-2 text-ink outline-none focus:border-indigo"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
              />
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={handleEmailLink}
              className="w-full rounded-full bg-indigo px-4 py-2.5 font-medium text-cream transition-colors hover:bg-indigo-deep disabled:opacity-50"
            >
              {busy ? "Sending link…" : "Send magic link"}
            </button>
          </div>
        )}

        {method === "password" && (
          <div className="flex flex-col gap-3">
            <label className="text-sm text-mist">
              Email address
              <input
                className="mt-1 w-full rounded-md border border-sand bg-cream px-3 py-2 text-ink outline-none focus:border-indigo"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
              />
            </label>
            <label className="text-sm text-mist">
              Password
              <input
                className="mt-1 w-full rounded-md border border-sand bg-cream px-3 py-2 text-ink outline-none focus:border-indigo"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
              />
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={handlePassword}
              className="w-full rounded-full bg-indigo px-4 py-2.5 font-medium text-cream transition-colors hover:bg-indigo-deep disabled:opacity-50"
            >
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </div>
        )}

        {error && (
          <p className="mt-3 rounded-md bg-terracotta/10 px-3 py-2 text-sm text-terracotta-deep">
            {error}
          </p>
        )}
        {notice && (
          <p className="mt-3 rounded-md bg-sage/15 px-3 py-2 text-sm text-ink">
            {notice}
          </p>
        )}
      </div>
    </div>
  );
}
