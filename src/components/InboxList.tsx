"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { StoryCardModal } from "@/components/StoryCardModal";
import { createClient } from "@/lib/supabase/client";

export interface InboxMessage {
  id: string;
  text: string;
  read: boolean;
  created_at: string;
  question_id?: string | null;
  question_text?: string | null;
}

type DialogAction =
  | { type: "delete"; message: InboxMessage }
  | { type: "report"; message: InboxMessage }
  | { type: "block"; message: InboxMessage };

const REPORT_REASONS = [
  { value: "harassment", label: "Harassment or bullying" },
  { value: "threats", label: "Threats or violence" },
  { value: "hate", label: "Hate speech" },
  { value: "spam", label: "Spam or scam" },
  { value: "self_harm", label: "Self-harm concern" },
  { value: "other", label: "Other issue" },
] as const;

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(
    0,
    Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  );
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

interface InboxListProps {
  username: string;
  userId: string;
  defaultQuestion?: string;
  initialMessages: InboxMessage[];
}

export function InboxList({
  username,
  userId,
  defaultQuestion = "Ask me anything!",
  initialMessages,
}: InboxListProps) {
  const [messages, setMessages] = useState<InboxMessage[]>(initialMessages);
  const [selectedQuestion, setSelectedQuestion] = useState<string>("__all__");
  const [refreshing, setRefreshing] = useState(false);
  const [statusNote, setStatusNote] = useState("");
  const [errorNote, setErrorNote] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dialogAction, setDialogAction] = useState<DialogAction | null>(null);
  const [reportReason, setReportReason] = useState<string>("harassment");
  const [storyMessage, setStoryMessage] = useState<InboxMessage | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (dialogAction && !dialog.open) {
      dialog.showModal();
    } else if (!dialogAction && dialog.open) {
      dialog.close();
    }
  }, [dialogAction]);

  // Group counts by question text so Inbox separates replies cleanly by question
  const questionGroups = useMemo(() => {
    const map = new Map<string, { label: string; count: number; unread: number }>();
    for (const m of messages) {
      const label = (m.question_text || defaultQuestion).trim();
      const existing = map.get(label);
      if (existing) {
        existing.count += 1;
        if (!m.read) existing.unread += 1;
      } else {
        map.set(label, { label, count: 1, unread: m.read ? 0 : 1 });
      }
    }
    return Array.from(map.values());
  }, [messages, defaultQuestion]);

  const visibleMessages = useMemo(() => {
    if (selectedQuestion === "__all__") return messages;
    return messages.filter(
      (m) => (m.question_text || defaultQuestion).trim() === selectedQuestion
    );
  }, [messages, selectedQuestion, defaultQuestion]);

  function openActionDialog(action: DialogAction) {
    setErrorNote("");
    setStatusNote("");
    if (action.type === "report") {
      setReportReason("harassment");
    }
    setDialogAction(action);
  }

  function closeDialog() {
    setDialogAction(null);
  }

  async function handleRefresh() {
    setRefreshing(true);
    setErrorNote("");
    setStatusNote("");
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("messages")
        .select("id, text, read, created_at, question_id, question_text")
        .eq("hidden", false)
        .order("created_at", { ascending: false })
        .limit(150);

      if (error) {
        setErrorNote("Could not refresh your inbox right now.");
        return;
      }
      setMessages(data || []);
    } finally {
      setRefreshing(false);
    }
  }

  async function handleToggleRead(message: InboxMessage) {
    setErrorNote("");
    setBusyId(message.id);
    const nextRead = !message.read;
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("messages")
        .update({ read: nextRead })
        .eq("id", message.id);

      if (error) {
        setErrorNote("Could not update message status.");
        return;
      }
      setMessages((prev) =>
        prev.map((m) => (m.id === message.id ? { ...m, read: nextRead } : m))
      );
    } finally {
      setBusyId(null);
    }
  }

  function handleReplyAsStory(message: InboxMessage) {
    setErrorNote("");
    setStatusNote("");
    setStoryMessage(message);
  }

  async function handleStoryExported() {
    if (!storyMessage) return;
    setStatusNote("Reply story card ready!");
    if (!storyMessage.read) {
      const targetId = storyMessage.id;
      const supabase = createClient();
      const { error } = await supabase
        .from("messages")
        .update({ read: true })
        .eq("id", targetId);
      if (!error) {
        setMessages((prev) =>
          prev.map((m) => (m.id === targetId ? { ...m, read: true } : m))
        );
      }
    }
  }

  async function confirmDialogAction() {
    if (!dialogAction) return;
    const { type, message } = dialogAction;
    setBusyId(message.id);
    setErrorNote("");
    setStatusNote("");

    try {
      const supabase = createClient();

      if (type === "delete") {
        const { error } = await supabase
          .from("messages")
          .delete()
          .eq("id", message.id);
        if (error) {
          setErrorNote("Could not delete that message.");
          return;
        }
        setMessages((prev) => prev.filter((m) => m.id !== message.id));
        setStatusNote("Message deleted.");
      } else if (type === "report") {
        const { error: reportErr } = await supabase.from("reports").insert({
          message_id: message.id,
          reporter_id: userId,
          reason: reportReason,
        });
        if (
          reportErr &&
          !reportErr.message.toLowerCase().includes("duplicate")
        ) {
          setErrorNote("Could not submit that report right now.");
          return;
        }
        await supabase
          .from("messages")
          .update({ hidden: true })
          .eq("id", message.id);
        setMessages((prev) => prev.filter((m) => m.id !== message.id));
        setStatusNote("Report submitted and message hidden.");
      } else if (type === "block") {
        const { data, error } = await supabase.rpc("block_message_sender", {
          p_message_id: message.id,
        });
        const res = data as { ok?: boolean } | null;
        if (error || !res?.ok) {
          setErrorNote("Could not block this sender right now.");
          return;
        }
        setMessages((prev) => prev.filter((m) => m.id !== message.id));
        setStatusNote("Sender blocked from sending you future messages.");
      }

      closeDialog();
    } finally {
      setBusyId(null);
    }
  }

  const unreadCount = messages.filter((m) => !m.read).length;

  return (
    <div className="flex flex-col gap-4">
      <Card as="section" padding="md" className="animate-hero-rise">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-section text-ink-primary">Inbox</h1>
            <p className="text-[0.875rem] font-medium text-ink-secondary">
              {messages.length === 0
                ? "Private replies for @" + username
                : `${unreadCount} unread · ${questionGroups.length} ${
                    questionGroups.length === 1 ? "question" : "questions"
                  }`}
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            {refreshing ? "Refreshing..." : "Refresh"}
          </Button>
        </div>

        {/* Filter replies separated by question */}
        {questionGroups.length > 0 ? (
          <div
            className="mt-3 flex gap-1.5 overflow-x-auto pb-1"
            role="group"
            aria-label="Filter inbox by question"
          >
            <button
              type="button"
              onClick={() => setSelectedQuestion("__all__")}
              className={`press-tactile inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border px-3 text-[0.75rem] font-extrabold cursor-pointer ${
                selectedQuestion === "__all__"
                  ? "border-ink-primary bg-ink-primary text-white"
                  : "border-surface-border bg-surface-soft text-ink-secondary hover:bg-[#eee8f9]"
              }`}
            >
              All ({messages.length})
            </button>
            {questionGroups.map((group) => {
              const active = selectedQuestion === group.label;
              return (
                <button
                  key={group.label}
                  type="button"
                  onClick={() => setSelectedQuestion(group.label)}
                  className={`press-tactile inline-flex min-h-9 max-w-[200px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-[0.75rem] font-extrabold cursor-pointer ${
                    active
                      ? "border-violet-brand bg-violet-brand text-white"
                      : "border-surface-border bg-surface-soft text-ink-secondary hover:bg-[#eee8f9]"
                  }`}
                >
                  <span className="truncate">{group.label}</span>
                  <span className="shrink-0 opacity-85">({group.count})</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {statusNote ? (
          <p
            role="status"
            aria-live="polite"
            className="mt-3 rounded-2xl border border-success/40 bg-success-bg px-3.5 py-2.5 text-[0.8125rem] font-bold text-success"
          >
            {statusNote}
          </p>
        ) : null}

        {errorNote ? (
          <p
            role="alert"
            className="mt-3 rounded-2xl border border-danger/50 bg-danger-bg px-3.5 py-2.5 text-[0.8125rem] font-bold text-danger"
          >
            {errorNote}
          </p>
        ) : null}
      </Card>

      {messages.length === 0 ? (
        <Card as="section" padding="lg" className="animate-hero-rise text-center">
          <h2 className="text-[1.25rem] font-extrabold text-ink-primary">
            No messages yet
          </h2>
          <p className="mx-auto mt-2 max-w-[26ch] text-[0.9375rem] text-ink-secondary">
            Share a question card on your story to start receiving anonymous replies.
          </p>
          <div className="mt-5">
            <Link
              href="/my-link"
              className={buttonClasses({
                variant: "primary",
                size: "lg",
                fullWidth: true,
              })}
            >
              Open Questions
            </Link>
          </div>
        </Card>
      ) : (
        <ul className="flex flex-col gap-4" aria-label="Anonymous messages">
          {visibleMessages.map((message) => {
            const qLabel = (message.question_text || defaultQuestion).trim();
            return (
              <li key={message.id} className="animate-inbox-pop">
                <Card
                  as="article"
                  padding="md"
                  className={message.read ? "" : "ring-2 ring-violet-brand/35"}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 text-[0.75rem] font-extrabold ${
                        message.read ? "text-ink-muted" : "text-violet-deep"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          message.read
                            ? "bg-surface-border-strong"
                            : "bg-coral-brand"
                        }`}
                        aria-hidden="true"
                      />
                      {message.read ? "Read" : "Unread"}
                    </span>
                    <time
                      dateTime={message.created_at}
                      className="text-[0.75rem] font-semibold text-ink-muted"
                    >
                      {formatRelativeTime(message.created_at)}
                    </time>
                  </div>

                  {/* Clean question label showing which question this reply belongs to */}
                  <div className="mt-2.5 overflow-hidden rounded-2xl border border-surface-border">
                    <div className="bg-surface-soft px-3.5 py-2 text-[0.75rem] font-extrabold text-violet-deep">
                      Q: {qLabel}
                    </div>
                    <p className="bg-white px-3.5 py-3 text-[1rem] leading-[1.45] font-bold text-ink-primary">
                      {message.text}
                    </p>
                  </div>

                  <div className="mt-3.5 flex flex-col gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      fullWidth
                      onClick={() => handleReplyAsStory(message)}
                      disabled={busyId === message.id}
                    >
                      Reply as story card
                    </Button>

                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        onClick={() => handleToggleRead(message)}
                        disabled={busyId === message.id}
                      >
                        {message.read ? "Mark unread" : "Mark read"}
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="md"
                        onClick={() =>
                          openActionDialog({ type: "delete", message })
                        }
                        disabled={busyId === message.id}
                      >
                        Delete
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="md"
                        onClick={() =>
                          openActionDialog({ type: "report", message })
                        }
                        disabled={busyId === message.id}
                      >
                        Report
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="md"
                        onClick={() =>
                          openActionDialog({ type: "block", message })
                        }
                        disabled={busyId === message.id}
                      >
                        Block sender
                      </Button>
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="inbox-dialog-title"
        onClose={() => {
          if (dialogRef.current) dialogRef.current.returnValue = "";
          setDialogAction(null);
        }}
      >
        {dialogAction ? (
          <Card padding="lg" className="text-left">
            <h1
              id="inbox-dialog-title"
              className="text-[1.25rem] font-extrabold text-ink-primary"
            >
              {dialogAction.type === "delete"
                ? "Delete this message?"
                : dialogAction.type === "report"
                ? "Report this message"
                : "Block this sender?"}
            </h1>

            <p className="mt-2 text-[0.9375rem] leading-[1.5] text-ink-secondary">
              {dialogAction.type === "delete"
                ? "This removes the message from your inbox permanently."
                : dialogAction.type === "report"
                ? "Choose a reason. Reporting also hides this message from your inbox."
                : "Future anonymous notes from this sender will be blocked silently. Nobody’s identity is revealed."}
            </p>

            {dialogAction.type === "report" ? (
              <fieldset className="mt-4 flex flex-col gap-2">
                <legend className="sr-only">Report reason</legend>
                {REPORT_REASONS.map((opt) => (
                  <label
                    key={opt.value}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border border-surface-border bg-surface-soft px-3.5 py-2"
                  >
                    <input
                      type="radio"
                      name="report-reason"
                      value={opt.value}
                      checked={reportReason === opt.value}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="h-4.5 w-4.5 accent-violet-brand"
                    />
                    <span className="text-[0.875rem] font-semibold text-ink-primary">
                      {opt.label}
                    </span>
                  </label>
                ))}
              </fieldset>
            ) : null}

            <div className="mt-5 flex flex-col gap-2">
              <Button
                type="button"
                variant="secondary"
                size="md"
                fullWidth
                autoFocus
                onClick={closeDialog}
                disabled={busyId !== null}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant={dialogAction.type === "delete" ? "danger" : "primary"}
                size="md"
                fullWidth
                onClick={confirmDialogAction}
                disabled={busyId !== null}
              >
                {busyId !== null
                  ? "Working..."
                  : dialogAction.type === "delete"
                  ? "Delete message"
                  : dialogAction.type === "report"
                  ? "Submit report"
                  : "Block sender"}
              </Button>
            </div>
          </Card>
        ) : null}
      </dialog>

      <StoryCardModal
        open={storyMessage !== null}
        kind="reply"
        username={username}
        text={storyMessage?.text || ""}
        questionText={(storyMessage?.question_text || defaultQuestion).trim()}
        onClose={() => setStoryMessage(null)}
        onExported={handleStoryExported}
      />
    </div>
  );
}
