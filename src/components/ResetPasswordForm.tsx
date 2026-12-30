"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FieldInput } from "@/components/Field";
import { createClient } from "@/lib/supabase/client";
import { resetPasswordSchema } from "@/lib/validation";

export function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});

    const parsed = resetPasswordSchema.safeParse({ password, confirmPassword });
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
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: parsed.data.password,
      });

      if (error) {
        setFormError(
          "Your reset link may have expired. Request a fresh link from Sign in."
        );
        return;
      }

      router.push("/my-link");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card as="section" padding="lg" className="animate-hero-rise">
      <h1 className="text-section text-ink-primary">Choose a new password</h1>
      <p className="mt-1.5 text-[0.9375rem] text-ink-secondary">
        Use at least 8 characters. Once saved, you’ll go straight to your link.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4" noValidate>
        <FieldInput
          id="reset-password"
          label="New password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
        />

        <div>
          <FieldInput
            id="reset-confirm"
            label="Confirm new password"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Re-enter your password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            error={fieldErrors.confirmPassword}
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            className="mt-1 min-h-11 px-1 text-[0.8125rem] font-bold text-violet-deep underline underline-offset-4 cursor-pointer"
          >
            {showPassword ? "Hide passwords" : "Show passwords"}
          </button>
        </div>

        {formError ? (
          <p
            role="alert"
            className="rounded-2xl border border-danger/50 bg-danger-bg px-4 py-3 text-[0.875rem] font-semibold text-danger"
          >
            {formError}
          </p>
        ) : null}

        <Button type="submit" variant="primary" fullWidth disabled={submitting}>
          {submitting ? "Saving password..." : "Save new password"}
        </Button>
      </form>
    </Card>
  );
}
