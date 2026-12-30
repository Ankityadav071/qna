"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { FieldInput, FieldTextarea } from "@/components/Field";
import { PromptBadge } from "@/components/PromptBadge";
import { PromptPicker } from "@/components/PromptPicker";
import { type PromptIconId } from "@/lib/prompt-icons";
import { pickRandomPrompt } from "@/lib/random-prompts";
import { createClient } from "@/lib/supabase/client";

interface SettingsCardProps {
  userId: string;
  username: string;
  initialPrompt: string;
  initialPaused: boolean;
  initialPromptIcon?: string | null;
  initialPromptImageUrl?: string | null;
}

export function SettingsCard({
  userId,
  username,
  initialPrompt,
  initialPaused,
  initialPromptIcon,
  initialPromptImageUrl,
}: SettingsCardProps) {
  const router = useRouter();
  const [prompt, setPrompt] = useState(initialPrompt);
  const [savedPrompt, setSavedPrompt] = useState(initialPrompt);
  const [promptIcon, setPromptIcon] = useState<PromptIconId>(
    (initialPromptIcon as PromptIconId) || "spark"
  );
  const [savedIcon, setSavedIcon] = useState<PromptIconId>(
    (initialPromptIcon as PromptIconId) || "spark"
  );
  const [promptImageUrl, setPromptImageUrl] = useState<string | null>(
    initialPromptImageUrl ?? null
  );
  const [savedImageUrl, setSavedImageUrl] = useState<string | null>(
    initialPromptImageUrl ?? null
  );

  const [paused, setPaused] = useState(initialPaused);
  const [savingPrompt, setSavingPrompt] = useState(false);
  const [togglingPause, setTogglingPause] = useState(false);
  const [promptStatus, setPromptStatus] = useState("");
  const [promptError, setPromptError] = useState("");
  const [pauseStatus, setPauseStatus] = useState("");

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmUsername, setConfirmUsername] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const deleteDialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (deleteOpen && !dialog.open) {
      dialog.showModal();
    } else if (!deleteOpen && dialog.open) {
      dialog.close();
    }
  }, [deleteOpen]);

  async function handleSavePrompt(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPromptStatus("");
    setPromptError("");
    const cleaned = prompt.trim();
    if (!cleaned) {
      setPromptError("Your prompt can’t be empty.");
      return;
    }
    if (cleaned.length > 140) {
      setPromptError("Keep your prompt under 140 characters.");
      return;
    }

    setSavingPrompt(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("users")
        .update({
          prompt: cleaned,
          prompt_icon: promptIcon,
          prompt_image_url: promptImageUrl,
        })
        .eq("id", userId);
      if (error) {
        setPromptError("Could not save your question settings right now.");
        return;
      }
      await supabase
        .from("questions")
        .update({
          text: cleaned,
          prompt_icon: promptIcon,
          prompt_image_url: promptImageUrl,
        })
        .eq("user_id", userId)
        .eq("is_primary", true);
      setSavedPrompt(cleaned);
      setSavedIcon(promptIcon);
      setSavedImageUrl(promptImageUrl);
      setPrompt(cleaned);
      setPromptStatus("Question & icon saved!");
    } finally {
      setSavingPrompt(false);
    }
  }

  async function handleTogglePause() {
    setPauseStatus("");
    setTogglingPause(true);
    const nextPaused = !paused;
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("users")
        .update({ paused: nextPaused })
        .eq("id", userId);
      if (error) {
        setPauseStatus("Could not update link status right now.");
        return;
      }
      setPaused(nextPaused);
      setPauseStatus(
        nextPaused
          ? "Your link is paused. Friends cannot send new messages."
          : "Your link is live again and accepting anonymous notes."
      );
    } finally {
      setTogglingPause(false);
    }
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  async function handleDeleteAccount(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setDeleteError("");
    const typed = confirmUsername.trim().toLowerCase().replace(/^@+/, "");
    if (typed !== username) {
      setDeleteError(`Type "${username}" to confirm deletion.`);
      return;
    }

    setDeleting(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("delete_my_account", {
        p_confirm_username: typed,
      });
      const res = data as { ok?: boolean; code?: string } | null;
      if (error || !res?.ok) {
        setDeleteError("Could not delete your account right now. Please try again.");
        setDeleting(false);
        return;
      }

      await supabase.auth.signOut();
      router.push("/");
      router.refresh();
    } catch {
      setDeleteError("Network issue. Please try again.");
      setDeleting(false);
    }
  }

  const isDirty =
    prompt.trim() !== savedPrompt ||
    promptIcon !== savedIcon ||
    promptImageUrl !== savedImageUrl;

  return (
    <div className="flex flex-col gap-4">
      <Card as="section" aria-labelledby="prompt-heading" padding="md" className="animate-hero-rise">
        <div className="flex items-center gap-3">
          <PromptBadge icon={promptIcon} imageUrl={promptImageUrl} size="md" />
          <div>
            <h1 id="prompt-heading" className="text-section text-ink-primary">
              Settings
            </h1>
            <p className="text-[0.875rem] font-semibold text-violet-deep">
              @{username}
            </p>
          </div>
        </div>

        <form onSubmit={handleSavePrompt} className="mt-4 flex flex-col gap-4" noValidate>
          <FieldTextarea
            id="settings-prompt"
            label="Your public question"
            rows={3}
            maxLength={140}
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              if (promptError) setPromptError("");
              if (promptStatus) setPromptStatus("");
            }}
            currentLength={prompt.length}
            error={promptError}
          />

          <Button
            type="button"
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => {
              setPrompt(pickRandomPrompt(prompt));
              setPromptStatus("");
              setPromptError("");
            }}
            disabled={savingPrompt}
          >
            Try a random question
          </Button>

          <PromptPicker
            selectedIcon={promptIcon}
            onSelectIcon={(icon) => {
              setPromptIcon(icon);
              if (promptStatus) setPromptStatus("");
            }}
            imageUrl={promptImageUrl}
            onChangeImageUrl={(url) => {
              setPromptImageUrl(url);
              if (promptStatus) setPromptStatus("");
            }}
            userId={userId}
            disabled={savingPrompt}
          />

          <Button
            type="submit"
            variant="primary"
            size="md"
            fullWidth
            disabled={savingPrompt || !isDirty}
          >
            {savingPrompt ? "Saving..." : "Save question & icon"}
          </Button>

          {promptStatus ? (
            <p
              role="status"
              aria-live="polite"
              className="animate-pop-badge text-[0.8125rem] font-bold text-success"
            >
              {promptStatus}
            </p>
          ) : null}
        </form>
      </Card>

      <Card as="section" aria-labelledby="pause-heading" padding="md">
        <h2 id="pause-heading" className="text-[1.125rem] font-extrabold text-ink-primary">
          Link visibility
        </h2>
        <p className="mt-1 text-[0.9375rem] text-ink-secondary">
          {paused
            ? "Paused — visitors see a friendly break screen instead of the message box."
            : "Active — anyone with your link can drop an anonymous note."}
        </p>

        <div className="mt-4">
          <Button
            type="button"
            id="toggle-pause-btn"
            variant={paused ? "primary" : "secondary"}
            size="md"
            fullWidth
            aria-pressed={paused}
            onClick={handleTogglePause}
            disabled={togglingPause}
          >
            {togglingPause
              ? "Updating..."
              : paused
              ? "Resume my link"
              : "Pause my link"}
          </Button>
        </div>

        {pauseStatus ? (
          <p
            role="status"
            aria-live="polite"
            className="animate-pop-badge mt-2.5 text-[0.8125rem] font-bold text-ink-primary"
          >
            {pauseStatus}
          </p>
        ) : null}
      </Card>

      <Card as="section" aria-labelledby="danger-heading" padding="md">
        <h2 id="danger-heading" className="text-[1.125rem] font-extrabold text-ink-primary">
          Account
        </h2>
        <p className="mt-1 text-[0.875rem] text-ink-secondary">
          Deleting your account permanently removes your link, inbox messages, and block list.
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <Link
            href="/reports"
            className={buttonClasses({ variant: "secondary", size: "md", fullWidth: true })}
          >
            Review my reports
          </Link>
          <Button type="button" variant="secondary" size="md" fullWidth onClick={handleSignOut}>
            Sign out
          </Button>
          <Button
            type="button"
            id="open-delete-account-btn"
            variant="danger"
            size="md"
            fullWidth
            onClick={() => {
              setConfirmUsername("");
              setDeleteError("");
              setDeleteOpen(true);
            }}
          >
            Delete account
          </Button>
        </div>
      </Card>

      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-account-title"
        onClose={() => {
          if (deleteDialogRef.current) deleteDialogRef.current.returnValue = "";
          setDeleteOpen(false);
        }}
      >
        {deleteOpen ? (
          <Card padding="lg" className="text-left">
            <h1 id="delete-account-title" className="text-[1.25rem] font-extrabold text-ink-primary">
              Delete @{username}?
            </h1>
            <p className="mt-2 text-[0.9375rem] leading-[1.5] text-ink-secondary">
              This cannot be undone. All messages, reports, and blocks linked to this account will be deleted right away.
            </p>
            <form onSubmit={handleDeleteAccount} className="mt-4 flex flex-col gap-3" noValidate>
              <FieldInput
                id="confirm-delete-username"
                label={`Type "${username}" to confirm`}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder={username}
                value={confirmUsername}
                onChange={(e) => {
                  setConfirmUsername(e.target.value);
                  if (deleteError) setDeleteError("");
                }}
                error={deleteError}
              />
              <Button
                type="button"
                variant="secondary"
                size="md"
                fullWidth
                autoFocus
                onClick={() => setDeleteOpen(false)}
                disabled={deleting}
              >
                Cancel
              </Button>
              <Button type="submit" variant="danger" size="md" fullWidth disabled={deleting}>
                {deleting ? "Deleting..." : "Permanently delete account"}
              </Button>
            </form>
          </Card>
        ) : null}
      </dialog>
    </div>
  );
}
