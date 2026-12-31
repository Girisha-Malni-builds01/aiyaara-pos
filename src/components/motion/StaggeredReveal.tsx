"use client";

import { useEffect, useMemo, useState } from "react";

interface StaggeredRevealProps {
  headline: string;
  supportingText: string;
  cta: React.ReactNode;
  secondaryLink?: React.ReactNode;
}

/**
 * Staggered letter-by-letter headline reveal (~30ms stagger, ~1.2s total).
 * - Preserves full headline in `aria-label` and hides decorative spans from screen readers.
 * - Renders immediately without JS or under `prefers-reduced-motion: reduce`.
 */
export function StaggeredReveal({
  headline,
  supportingText,
  cta,
  secondaryLink,
}: StaggeredRevealProps) {
  const [animateState, setAnimateState] = useState<"idle" | "animating" | "done">("idle");

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const raf = requestAnimationFrame(() => {
      setAnimateState(reduced ? "done" : "animating");
    });
    const timer = reduced
      ? undefined
      : setTimeout(() => setAnimateState("done"), 1250);
    return () => {
      cancelAnimationFrame(raf);
      if (timer) clearTimeout(timer);
    };
  }, []);

  const wordTokens = useMemo(() => {
    const stepMs = Math.min(30, Math.floor(780 / Math.max(1, headline.length)));
    const words = headline.split(" ");
    return words.map((word, wIdx) => {
      const priorLen = words.slice(0, wIdx).reduce((sum, w) => sum + w.length, 0);
      return word.split("").map((char, idx) => ({
        char,
        delay: (priorLen + idx) * stepMs,
      }));
    });
  }, [headline]);

  return (
    <div className="space-y-6">
      <h1 aria-label={headline} className="type-display text-[inherit]">
        {wordTokens.map((chars, wIdx) => (
          <span
            key={wIdx}
            aria-hidden="true"
            className="inline-block whitespace-nowrap mr-[0.26em]"
          >
            {chars.map((item, cIdx) => (
              <span
                key={cIdx}
                style={
                  animateState === "animating"
                    ? {
                        animation: `aiyaaraLetterIn 380ms cubic-bezier(0.2, 0, 0, 1) ${item.delay}ms both`,
                      }
                    : undefined
                }
                className="inline-block"
              >
                {item.char}
              </span>
            ))}
            {wIdx < wordTokens.length - 1 ? <span className="sr-only"> </span> : null}
          </span>
        ))}
      </h1>

      <p
        style={
          animateState === "animating"
            ? { animation: "aiyaaraFadeUp 400ms cubic-bezier(0.2, 0, 0, 1) 720ms both" }
            : undefined
        }
        className="type-body max-w-xl opacity-85"
      >
        {supportingText}
      </p>

      <div
        style={
          animateState === "animating"
            ? { animation: "aiyaaraFadeUp 380ms cubic-bezier(0.2, 0, 0, 1) 880ms both" }
            : undefined
        }
        className="flex flex-wrap items-center gap-6 pt-2"
      >
        {cta}
        {secondaryLink}
      </div>

      <style jsx global>{`
        @keyframes aiyaaraLetterIn {
          from {
            opacity: 0;
            transform: translate3d(0, 10px, 0);
            filter: blur(4px);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
            filter: blur(0);
          }
        }
        @keyframes aiyaaraFadeUp {
          from {
            opacity: 0;
            transform: translate3d(0, 8px, 0);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }
      `}</style>
    </div>
  );
}
