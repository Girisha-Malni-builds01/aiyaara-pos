"use client";

import { useEffect, useRef } from "react";

interface ScrollTransitionSectionProps {
  hero: React.ReactNode;
  followingSection: React.ReactNode;
}

/**
 * Scroll-linked reversible transition from a darker hero surface (#151a18)
 * to the lighter operational pillars section (#fafaf9), using 3 depth layers
 * driven by a single requestAnimationFrame loop.
 * Disabled under `prefers-reduced-motion: reduce`.
 */
export function ScrollTransitionSection({
  hero,
  followingSection,
}: ScrollTransitionSectionProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const bgLayerRef = useRef<HTMLDivElement>(null);
  const mainLayerRef = useRef<HTMLDivElement>(null);
  const fgLayerRef = useRef<HTMLDivElement>(null);
  const nextSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    let rafPending = false;

    const update = () => {
      rafPending = false;
      const scrollY = window.scrollY;
      const vh = window.innerHeight || 800;
      const progress = Math.max(0, Math.min(1, scrollY / (vh * 0.75)));

      if (bgLayerRef.current) {
        bgLayerRef.current.style.transform = `translate3d(0, ${Math.round(scrollY * 0.14)}px, 0)`;
        bgLayerRef.current.style.opacity = String(1 - progress * 0.55);
      }
      if (mainLayerRef.current) {
        mainLayerRef.current.style.transform = `translate3d(0, ${Math.round(scrollY * 0.04)}px, 0)`;
      }
      if (fgLayerRef.current) {
        fgLayerRef.current.style.transform = `translate3d(0, ${Math.round(scrollY * -0.06)}px, 0)`;
      }
      if (nextSectionRef.current) {
        nextSectionRef.current.style.opacity = String(0.75 + progress * 0.25);
      }
    };

    const onScroll = () => {
      if (!rafPending) {
        rafPending = true;
        requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div ref={wrapperRef}>
      {/* Darker Hero Surface with high-contrast #fafaf9 text */}
      <section className="relative overflow-hidden bg-[#151a18] text-[#fafaf9]">
        {/* Layer 1: Background (slow) */}
        <div
          ref={bgLayerRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-90"
          style={{
            background:
              "radial-gradient(60% 70% at 80% 35%, rgba(37,94,82,0.28) 0%, rgba(21,26,24,0) 70%)",
          }}
        />
        {/* Layer 2: Main content */}
        <div ref={mainLayerRef} className="relative z-10 aiyaara-container py-16 md:py-24">
          {/* Layer 3: Foreground accent wrapper handled inside hero */}
          <div ref={fgLayerRef}>{hero}</div>
        </div>
      </section>

      {/* Lighter Following Section */}
      <section
        ref={nextSectionRef}
        className="bg-[var(--bg-canvas)] text-[var(--text-primary)] border-t border-[var(--border-subtle)]"
      >
        <div className="aiyaara-container py-16 md:py-24">{followingSection}</div>
      </section>
    </div>
  );
}
