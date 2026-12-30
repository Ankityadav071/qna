"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FieldTextarea } from "@/components/Field";
import { COLOR_SWATCHES, SAMPLE_PREVIEW_NOTES } from "@/lib/brand";

export function DesignSystemPreview() {
  const [flyKey, setFlyKey] = useState(0);
  const [isFlying, setIsFlying] = useState(false);
  const [sampleNote, setSampleNote] = useState("");
  const [nextId, setNextId] = useState(2);
  const [poppedItems, setPoppedItems] = useState<Array<{ id: number; text: string }>>([
    { id: 1, text: SAMPLE_PREVIEW_NOTES[0] },
  ]);
  const flyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flyTimerRef.current !== null) {
        window.clearTimeout(flyTimerRef.current);
      }
    };
  }, []);

  function triggerFlyAway() {
    if (isFlying) return;
    setIsFlying(true);
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    flyTimerRef.current = window.setTimeout(() => {
      setIsFlying(false);
      setFlyKey((k) => k + 1);
      flyTimerRef.current = null;
    }, reduced ? 200 : 580);
  }

  function addInboxItem() {
    const id = nextId;
    const text = SAMPLE_PREVIEW_NOTES[(id - 1) % SAMPLE_PREVIEW_NOTES.length];
    setNextId((n) => n + 1);
    setPoppedItems((prev) => [{ id, text }, ...prev].slice(0, 3));
  }

  return (
    <div className="flex flex-col gap-5">
      <Card as="section" aria-labelledby="palette-heading" padding="md">
        <h2 id="palette-heading" className="text-section text-ink-primary">
          Color tokens
        </h2>
        <p className="mt-1 text-[0.9375rem] text-ink-secondary">
          Measured pairings matched to the stylesheet tokens below.
        </p>
        <ul className="mt-4 flex flex-col gap-2.5">
          {COLOR_SWATCHES.map((swatch) => (
            <li
              key={swatch.name}
              className="flex items-start gap-3 rounded-2xl border border-surface-border bg-surface-soft/55 p-3"
            >
              <span
                className="mt-0.5 h-10 w-10 shrink-0 rounded-xl border border-black/10"
                style={{ backgroundColor: swatch.hex }}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                  <span className="font-bold text-ink-primary">{swatch.name}</span>
                  <code className="text-[0.8125rem] font-semibold text-ink-secondary">
                    {swatch.hex}
                  </code>
                </div>
                <p className="mt-0.5 text-[0.8125rem] text-ink-muted">
                  {swatch.role}
                </p>
                <span className="mt-1.5 inline-block rounded-full bg-white px-2.5 py-0.5 text-[0.75rem] font-bold text-ink-secondary border border-surface-border">
                  {swatch.pair}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card as="section" aria-labelledby="type-heading" padding="md">
        <h2 id="type-heading" className="text-section text-ink-primary">
          Typography & controls
        </h2>
        <div className="mt-3 space-y-2 border-b border-surface-border pb-4">
          <p className="text-hero text-ink-primary">Plus Jakarta</p>
          <p className="text-[1.125rem] font-bold text-ink-primary">
            Heavy weights for headings and pills
          </p>
          <p className="text-[0.9375rem] text-ink-secondary">
            16px inputs avoid iOS Safari auto-zoom, and control borders clear 3:1 contrast.
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-2.5">
          <Button variant="primary" fullWidth>
            Primary pill action
          </Button>
          <Button variant="secondary" fullWidth>
            Secondary pill action
          </Button>
          <Button variant="danger" size="md" fullWidth>
            Destructive action
          </Button>
        </div>

        <div className="mt-4">
          <FieldTextarea
            id="sample-note"
            label="Sample message input"
            rows={3}
            maxLength={300}
            value={sampleNote}
            onChange={(e) => setSampleNote(e.target.value)}
            currentLength={sampleNote.length}
            placeholder="Type here to test the live counter..."
          />
        </div>
      </Card>

      <Card as="section" aria-labelledby="motion-heading" padding="md">
        <h2 id="motion-heading" className="text-section text-ink-primary">
          Motion demos
        </h2>
        <p className="mt-1 text-[0.9375rem] text-ink-secondary">
          Respects reduced-motion settings. Tap below to test the send fly-away and inbox pop-in animations.
        </p>

        <div className="mt-4 overflow-hidden rounded-2xl bg-surface-soft px-4 pt-5 pb-4">
          <div
            key={flyKey}
            className={`note-slip p-4 ${isFlying ? "animate-card-fly" : "animate-inbox-pop"}`}
          >
            <p className="text-[0.75rem] font-extrabold uppercase tracking-[0.06em] text-violet-deep">
              Anonymous note
            </p>
            <p className="mt-1 text-[0.9375rem] font-semibold text-ink-primary">
              “Ready to fly straight into your private inbox.”
            </p>
          </div>
          <div className="mt-4">
            <Button
              variant="primary"
              size="md"
              fullWidth
              onClick={triggerFlyAway}
              disabled={isFlying}
            >
              {isFlying ? "Sending..." : "Preview send fly-away"}
            </Button>
          </div>
        </div>

        <div className="mt-4 rounded-2xl bg-surface-soft p-4">
          <ul className="flex flex-col gap-2.5" aria-live="polite">
            {poppedItems.map((note) => (
              <li
                key={note.id}
                className="animate-inbox-pop rounded-2xl bg-white p-3.5 shadow-[0_6px_16px_-8px_rgb(24_17_38/0.16)]"
              >
                <span className="inline-flex items-center gap-1.5 text-[0.75rem] font-bold text-violet-deep">
                  <span className="h-2 w-2 rounded-full bg-coral-brand" aria-hidden="true" />
                  Unread
                </span>
                <p className="mt-1 text-[0.9375rem] font-semibold text-ink-primary">
                  {note.text}
                </p>
              </li>
            ))}
          </ul>
          <div className="mt-3">
            <Button variant="secondary" size="md" fullWidth onClick={addInboxItem}>
              Preview inbox pop-in
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
