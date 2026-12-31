"use client";

import { useEffect, useState, useCallback } from "react";
import { Wifi, WifiOff, RefreshCw, AlertTriangle, Clock } from "lucide-react";
import { getSyncCounts, retryFailedSyncs, syncAllPending } from "@/lib/db/dexie";

export function PwaStatus() {
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [counts, setCounts] = useState({ pending: 0, failed: 0 });

  const refreshCounts = useCallback(async () => {
    const c = await getSyncCounts();
    setCounts(c);
  }, []);

  const runSync = useCallback(
    async (force = false) => {
      if (!navigator.onLine) return;
      setSyncing(true);
      try {
        if (force) {
          await retryFailedSyncs();
        } else {
          await syncAllPending(false);
        }
        await refreshCounts();
      } finally {
        setSyncing(false);
      }
    },
    [refreshCounts]
  );

  useEffect(() => {
    const init = () => {
      setOnline(navigator.onLine);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
      }
      void refreshCounts();
    };
    const raf = requestAnimationFrame(init);

    const handleOnline = async () => {
      setOnline(true);
      await runSync(true);
    };
    const handleOffline = () => setOnline(false);
    const handleQueueChange = () => refreshCounts();

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("aiyaara-sync-change", handleQueueChange);
    const interval = setInterval(() => runSync(false), 15000);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("aiyaara-sync-change", handleQueueChange);
      clearInterval(interval);
    };
  }, [refreshCounts, runSync]);

  let label = "Online";
  let icon = <Wifi className="h-3.5 w-3.5 text-[var(--status-success-text)]" strokeWidth={1.75} />;

  if (syncing) {
    label = "Syncing...";
    icon = <RefreshCw className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" strokeWidth={1.75} />;
  } else if (!online) {
    label = counts.pending > 0 ? `Offline (${counts.pending} queued)` : "Offline";
    icon = <WifiOff className="h-3.5 w-3.5 text-[var(--status-warning-text)]" strokeWidth={1.75} />;
  } else if (counts.failed > 0) {
    label = `Sync failed (${counts.failed})`;
    icon = <AlertTriangle className="h-3.5 w-3.5 text-[var(--status-danger-text)]" strokeWidth={1.75} />;
  } else if (counts.pending > 0) {
    label = `Pending (${counts.pending})`;
    icon = <Clock className="h-3.5 w-3.5 text-[var(--status-warning-text)]" strokeWidth={1.75} />;
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      <div
        className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[12px] text-[var(--text-secondary)]"
        title="Connection and offline sync status"
      >
        {icon}
        <span className="hidden sm:inline">{label}</span>
      </div>
      {(counts.pending > 0 || counts.failed > 0) && online && (
        <button
          type="button"
          onClick={() => runSync(true)}
          disabled={syncing}
          className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11.5px] font-medium text-[var(--accent-text)] hover:bg-[var(--accent-subtle)] cursor-pointer"
        >
          Sync now
        </button>
      )}
    </div>
  );
}
