"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FieldInput } from "@/components/Field";
import { DEFAULT_SITE_URL } from "@/lib/brand";
import {
  LAST_EMAIL_STORAGE_KEY,
  readRememberPreferenceClient,
  writeRememberPreference,
} from "@/lib/supabase/auth-cookie";
import { createClient } from "@/lib/supabase/client";
import {
  forgotPasswordSchema,
  isValidUsername,
  normalizeUsername,
  RESERVED_USERNAMES,
  signinSchema,
  signupSchema,
} from "@/lib/validation";

type AuthMode = "signup" | "login" | "forgot";
type UsernameStatus = "idle" | "checking" | "available" | "taken" | "invalid";

function getSiteOrigin(): string {
  if (typeof window !== "undefined") {
    const origin = window.location.origin;
    if (!origin.includes("localhost") && !origin.includes("127.0.0.1")) {
      return origin;
    }
    return origin;
  }
  return process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL;
}

function parseMode(raw: string | null): AuthMode {
  if (raw === "login" || raw === "forgot") return raw;
  return "signup";
}

export function AuthCard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const mode = parseMode(searchParams.get("mode"));
  const callbackError = searchParams.get("error") === "auth_callback";

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [checkedUsername, setCheckedUsername] = useState<{
    value: string;
    available: boolean;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string>(
    callbackError ? "That email link expired or could not be verified. Please try again." : ""
  );
  const [notice, setNotice] = useState<string>("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const id = window.setTimeout(() => {
      const remembered = readRememberPreferenceClient();
      setRememberMe(remembered);
      if (remembered) {
        try {
          const savedEmail = window.localStorage.getItem(LAST_EMAIL_STORAGE_KEY);
          if (savedEmail) {
            setEmail((curr) => curr || savedEmail);
          }
        } catch {
          // Storage may be blocked in private browsing modes.
        }
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const cleanUsername = normalizeUsername(username);
  let usernameStatus: UsernameStatus = "idle";
  let usernameNote = "";

  if (mode === "signup" && cleanUsername) {
    if (!isValidUsername(cleanUsername)) {
      usernameStatus = "invalid";
      usernameNote =
        "Use 3–24 letters, numbers, underscores, or dots (no leading, trailing, or double dots).";
    } else if (RESERVED_USERNAMES.has(cleanUsername)) {
      usernameStatus = "taken";
      usernameNote = "That username is reserved. Try another one.";
    } else if (checkedUsername?.value === cleanUsername) {
      usernameStatus = checkedUsername.available ? "available" : "taken";
      usernameNote = checkedUsername.available
        ? `@${cleanUsername} is available.`
        : `@${cleanUsername} is already taken.`;
    } else {
      usernameStatus = "checking";
      usernameNote = "Checking availability...";
    }
  }

  useEffect(() => {
    if (mode !== "signup") return;
    if (
      !cleanUsername ||
      !isValidUsername(cleanUsername) ||
      RESERVED_USERNAMES.has(cleanUsername)
    ) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase.rpc("is_username_available", {
          candidate: cleanUsername,
        });
        if (cancelled || error) return;
        setCheckedUsername({ value: cleanUsername, available: data === true });
      } catch {
        // Leave status unresolved if offline; server trigger still enforces uniqueness.
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cleanUsername, mode]);

  function switchMode(next: AuthMode) {
    setFormError("");
    setNotice("");
    setFieldErrors({});
    const target = next === "signup" ? "/signup" : `/signup?mode=${next}`;
    router.replace(target, { scroll: false });
  }

  function clearFieldError(field: string) {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  async function handleSignup(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError("");
    setNotice("");
    setFieldErrors({});

    const parsed = signupSchema.safeParse({
      username,
      email,
      password,
      ageConfirmed,
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || "form");
        if (!errs[key]) errs[key] = issue.message;
      }
      setFieldErrors(errs);
      return;
    }

    if (usernameStatus === "taken") {
      setFieldErrors({ username: `@${parsed.data.username} is already taken.` });
      return;
    }

    setSubmitting(true);
    try {
      writeRememberPreference(true);
      const supabase = createClient({ remember: true });
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: `${getSiteOrigin()}/auth/callback?next=/setup`,
          data: {
            username: parsed.data.username,
            age_confirmed: true,
          },
        },
      });

      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes("database error saving new user")) {
          setFormError("That username was just claimed. Please pick another one.");
        } else if (msg.includes("already registered")) {
          setFormError("An account with that email already exists. Try signing in instead.");
        } else {
          setFormError(error.message);
        }
        setSubmitting(false);
        return;
      }

      try {
        window.localStorage.setItem(LAST_EMAIL_STORAGE_KEY, parsed.data.email);
      } catch {
        // Storage may be blocked in private browsing modes.
      }

      if (data.session) {
        window.location.assign("/my-link");
        return;
      }

      setNotice(
        `Check ${parsed.data.email} to confirm @${parsed.data.username}. Once confirmed, open your Questions hub right away.`
      );
      setSubmitting(false);
    } catch {
      setFormError("Network error while creating your account. Please try again.");
      setSubmitting(false);
    }
  }

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError("");
    setNotice("");
    setFieldErrors({});

    const parsed = signinSchema.safeParse({ email, password });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || "form");
        if (!errs[key]) errs[key] = issue.message;
      }
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      writeRememberPreference(rememberMe);
      const supabase = createClient({ remember: rememberMe });
      const { data, error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (error || !data.session) {
        const msg = error?.message?.toLowerCase() || "";
        if (msg.includes("email not confirmed")) {
          setFormError("Please confirm your email first, then try signing in again.");
        } else {
          setFormError("Email or password didn't match. Try again or reset your password.");
        }
        setSubmitting(false);
        return;
      }

      try {
        if (rememberMe) {
          window.localStorage.setItem(LAST_EMAIL_STORAGE_KEY, parsed.data.email);
        } else {
          window.localStorage.removeItem(LAST_EMAIL_STORAGE_KEY);
        }
      } catch {
        // Storage may be blocked in private browsing modes.
      }

      // Full navigation ensures fresh Supabase auth cookies reach proxy.ts and /my-link.
      window.location.assign("/my-link");
    } catch {
      setFormError("Network error while signing in. Please try again.");
      setSubmitting(false);
    }
  }

  async function handleForgot(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError("");
    setNotice("");
    setFieldErrors({});

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldErrors({ email: parsed.error.issues[0]?.message || "Enter a valid email." });
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
        redirectTo: `${getSiteOrigin()}/auth/callback?next=/reset-password`,
      });
      if (error) {
        setFormError("Could not send the reset link right now. Please wait a moment and try again.");
        return;
      }
      setNotice(
        "If an account exists for that email, a password reset link is on its way. Sign in afterward to view your @username."
      );
    } catch {
      setFormError("Network error while sending the reset link. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card as="section" padding="lg" className="animate-hero-rise">
      {mode !== "forgot" ? (
        <div
          className="mb-6 grid grid-cols-2 gap-1.5 rounded-full bg-surface-soft p-1 border border-surface-border"
          role="tablist"
          aria-label="Account access"
        >
          <button
            type="button"
            role="tab"
            id="tab-signup"
            aria-selected={mode === "signup"}
            onClick={() => switchMode("signup")}
            className={`min-h-11 rounded-full px-3 text-[0.9375rem] font-bold transition-colors cursor-pointer ${
              mode === "signup"
                ? "bg-ink-primary text-white shadow-sm"
                : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            Sign up
          </button>
          <button
            type="button"
            role="tab"
            id="tab-login"
            aria-selected={mode === "login"}
            onClick={() => switchMode("login")}
            className={`min-h-11 rounded-full px-3 text-[0.9375rem] font-bold transition-colors cursor-pointer ${
              mode === "login"
                ? "bg-ink-primary text-white shadow-sm"
                : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            Sign in
          </button>
        </div>
      ) : null}

      {mode === "signup" ? (
        <>
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-[0.75rem] font-extrabold text-violet-deep">
              Step 1 of 2
            </p>
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-soft" aria-hidden="true">
              <div className="h-full w-1/2 rounded-full bg-violet-brand transition-transform duration-300" />
            </div>
          </div>
          <h1 className="text-section text-ink-primary">Claim your link</h1>
          <p className="mt-1.5 text-[0.9375rem] text-ink-secondary">
            Pick your handle first. You’ll set your custom question and icon on the next step.
          </p>

          <form onSubmit={handleSignup} className="mt-5 flex flex-col gap-4" noValidate>
            <div>
              <FieldInput
                id="signup-username"
                label="Username"
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="ankit.yadav"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  clearFieldError("username");
                }}
                error={fieldErrors.username}
              />
              {!fieldErrors.username && usernameNote ? (
                <p
                  aria-live="polite"
                  className={`mt-1.5 text-[0.8125rem] font-semibold ${
                    usernameStatus === "available"
                      ? "text-success"
                      : usernameStatus === "taken" || usernameStatus === "invalid"
                      ? "text-danger"
                      : "text-ink-muted"
                  }`}
                >
                  {usernameNote}
                </p>
              ) : !fieldErrors.username ? (
                <p className="mt-1.5 text-[0.75rem] font-semibold text-ink-muted">
                  Letters, numbers, underscores, and dots allowed.
                </p>
              ) : null}
            </div>

            <FieldInput
              id="signup-email"
              label="Email (private, for reset only)"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clearFieldError("email");
              }}
              error={fieldErrors.email}
            />

            <div>
              <FieldInput
                id="signup-password"
                label="Password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearFieldError("password");
                }}
                error={fieldErrors.password}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="mt-1 min-h-11 px-1 text-[0.8125rem] font-bold text-violet-deep underline underline-offset-4 cursor-pointer"
              >
                {showPassword ? "Hide password" : "Show password"}
              </button>
            </div>

            <div>
              <label
                htmlFor="signup-age"
                className="flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl border border-surface-border bg-surface-soft px-3.5 py-2.5"
              >
                <input
                  id="signup-age"
                  type="checkbox"
                  checked={ageConfirmed}
                  aria-invalid={fieldErrors.ageConfirmed ? true : undefined}
                  aria-describedby={fieldErrors.ageConfirmed ? "signup-age-error" : undefined}
                  onChange={(e) => {
                    setAgeConfirmed(e.target.checked);
                    clearFieldError("ageConfirmed");
                  }}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-violet-brand"
                />
                <span className="text-[0.875rem] leading-[1.4] font-semibold text-ink-primary">
                  I confirm that I am 18 years old or older.
                </span>
              </label>
              {fieldErrors.ageConfirmed ? (
                <p
                  id="signup-age-error"
                  className="mt-1.5 flex items-center gap-1.5 text-[0.8125rem] font-semibold text-danger"
                >
                  <span aria-hidden="true">!</span>
                  <span>{fieldErrors.ageConfirmed}</span>
                </p>
              ) : null}
            </div>

            {formError ? (
              <p
                role="alert"
                className="rounded-2xl border border-danger/50 bg-danger-bg px-4 py-3 text-[0.875rem] font-semibold text-danger"
              >
                {formError}
              </p>
            ) : null}

            {notice ? (
              <p
                role="status"
                className="rounded-2xl border border-success/40 bg-success-bg px-4 py-3 text-[0.875rem] font-semibold text-success"
              >
                {notice}
              </p>
            ) : null}

            <Button type="submit" variant="primary" fullWidth disabled={submitting}>
              {submitting ? "Creating link..." : "Next: set question & icon →"}
            </Button>
          </form>
        </>
      ) : null}

      {mode === "login" ? (
        <>
          <h1 className="text-section text-ink-primary">Welcome back</h1>
          <p className="mt-1.5 text-[0.9375rem] text-ink-secondary">
            Sign in with your email. We’ll show your @username and link right after.
          </p>

          <form
            method="post"
            autoComplete="on"
            onSubmit={handleLogin}
            className="mt-5 flex flex-col gap-4"
            noValidate
          >
            <FieldInput
              id="login-email"
              label="Email"
              name="email"
              type="email"
              autoComplete="username email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clearFieldError("email");
              }}
              error={fieldErrors.email}
            />

            <div>
              <FieldInput
                id="login-password"
                label="Password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearFieldError("password");
                }}
                error={fieldErrors.password}
              />
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="min-h-11 px-1 text-[0.8125rem] font-bold text-ink-secondary underline underline-offset-4 cursor-pointer"
                >
                  {showPassword ? "Hide password" : "Show password"}
                </button>
                <button
                  type="button"
                  id="forgot-password-btn"
                  onClick={() => switchMode("forgot")}
                  className="min-h-11 px-1 text-[0.8125rem] font-bold text-violet-deep underline underline-offset-4 cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            </div>

            <label
              htmlFor="login-remember"
              className="flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl border border-surface-border bg-surface-soft px-3.5 py-2.5"
            >
              <input
                id="login-remember"
                name="remember"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => {
                  const next = e.target.checked;
                  setRememberMe(next);
                  writeRememberPreference(next);
                  if (!next) {
                    try {
                      window.localStorage.removeItem(LAST_EMAIL_STORAGE_KEY);
                    } catch {
                      // Storage may be blocked in private browsing modes.
                    }
                  }
                }}
                className="mt-0.5 h-5 w-5 shrink-0 accent-violet-brand"
              />
              <span className="text-[0.875rem] leading-[1.35] font-semibold text-ink-primary">
                Remember me on this device
                <span className="block text-[0.75rem] font-medium text-ink-muted">
                  Stay signed in automatically next time you open the link.
                </span>
              </span>
            </label>

            {formError ? (
              <p
                role="alert"
                className="rounded-2xl border border-danger/50 bg-danger-bg px-4 py-3 text-[0.875rem] font-semibold text-danger"
              >
                {formError}
              </p>
            ) : null}

            <Button type="submit" variant="primary" fullWidth disabled={submitting}>
              {submitting ? "Signing in..." : "Sign in"}
            </Button>
          </form>
        </>
      ) : null}

      {mode === "forgot" ? (
        <>
          <h1 className="text-section text-ink-primary">Reset password</h1>
          <p className="mt-1.5 text-[0.9375rem] text-ink-secondary">
            Enter your account email and we’ll send a reset link. Your @username stays shown once you sign back in.
          </p>

          <form onSubmit={handleForgot} className="mt-5 flex flex-col gap-4" noValidate>
            <FieldInput
              id="forgot-email"
              label="Account email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clearFieldError("email");
              }}
              error={fieldErrors.email}
            />

            {formError ? (
              <p
                role="alert"
                className="rounded-2xl border border-danger/50 bg-danger-bg px-4 py-3 text-[0.875rem] font-semibold text-danger"
              >
                {formError}
              </p>
            ) : null}

            {notice ? (
              <p
                role="status"
                className="rounded-2xl border border-success/40 bg-success-bg px-4 py-3 text-[0.875rem] font-semibold text-success"
              >
                {notice}
              </p>
            ) : null}

            <Button type="submit" variant="primary" fullWidth disabled={submitting}>
              {submitting ? "Sending link..." : "Send reset link"}
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => switchMode("login")}
            >
              Back to sign in
            </Button>
          </form>
        </>
      ) : null}
    </Card>
  );
}
