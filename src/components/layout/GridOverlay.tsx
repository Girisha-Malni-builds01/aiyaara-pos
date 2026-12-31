"use client";

import { useEffect, useState, useCallback } from "react";

interface OffGridIssue {
  label: string;
  leftDiff: number;
  rightDiff: number;
}

/**
 * Development-only 12-column (desktop) / 4-column (mobile) grid overlay.
 * Toggle with the `G` key (when not focused in an input/textarea/select).
 * Inspects `.aiyaara-grid > *` and `[data-grid-align]` elements to flag off-grid edges.
 */
export function GridOverlay() {
  const [visible, setVisible] = useState(false);
  const [issues, setIssues] = useState<OffGridIssue[]>([]);
  const [colCount, setColCount] = useState(12);

  const inspectGrid = useCallback(() => {
    const isDesktop = window.innerWidth >= 768;
    const cols = isDesktop ? 12 : 4;
    const margin = isDesktop ? 72 : 20;
    const gap = isDesktop ? 24 : 16;
    setColCount(cols);

    const container = document.querySelector(".aiyaara-container");
    const containerRect = container?.getBoundingClientRect();
    const maxW = 1440;
    const effectiveW = Math.min(window.innerWidth, maxW);
    const startX = containerRect ? containerRect.left + margin : (window.innerWidth - effectiveW) / 2 + margin;
    const innerW = (containerRect ? containerRect.width : effectiveW) - margin * 2;
    const colW = (innerW - gap * (cols - 1)) / cols;

    if (colW <= 0) return;

    const snapEdges: number[] = [];
    for (let i = 0; i < cols; i++) {
      const left = startX + i * (colW + gap);
      snapEdges.push(left, left + colW);
    }

    const found: OffGridIssue[] = [];
    const targets = document.querySelectorAll("[data-grid-align], .aiyaara-grid > *");
    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const leftDiff = Math.min(...snapEdges.map((edge) => Math.abs(rect.left - edge)));
      const rightDiff = Math.min(...snapEdges.map((edge) => Math.abs(rect.right - edge)));

      if (leftDiff > 2 || rightDiff > 2) {
        el.setAttribute("data-off-grid", "true");
        found.push({
          label: el.tagName.toLowerCase() + (el.id ? `#${el.id}` : ""),
          leftDiff: Math.round(leftDiff),
          rightDiff: Math.round(rightDiff),
        });
      } else {
        el.removeAttribute("data-off-grid");
      }
    });
    setIssues(found);
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return;
      }
      if (e.key === "g" || e.key === "G") {
        setVisible((prev) => !prev);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!visible) {
      document.querySelectorAll("[data-off-grid]").forEach((el) => el.removeAttribute("data-off-grid"));
      return;
    }
    const raf = requestAnimationFrame(inspectGrid);
    window.addEventListener("resize", inspectGrid);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", inspectGrid);
    };
  }, [visible, inspectGrid]);

  if (process.env.NODE_ENV !== "development" || !visible) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999]"
    >
      <div className="aiyaara-container h-full">
        <div className="aiyaara-grid h-full">
          {Array.from({ length: colCount }).map((_, idx) => (
            <div
              key={idx}
              className="h-full border-x border-[rgba(37,94,82,0.22)] bg-[rgba(37,94,82,0.06)]"
            />
          ))}
        </div>
      </div>
      <div className="pointer-events-auto fixed bottom-4 right-4 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] shadow-sm">
        <div className="font-medium">
          Grid Overlay ({colCount} cols) — Press <kbd className="rounded border px-1">G</kbd> to hide
        </div>
        <div className="text-[var(--text-secondary)]">
          {issues.length === 0
            ? "All checked elements align to grid"
            : `${issues.length} off-grid element(s) detected`}
        </div>
      </div>
    </div>
  );
}
