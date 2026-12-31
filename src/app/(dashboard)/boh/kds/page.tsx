"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Flame, Clock } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge, Surface } from "@/components/ui/badge";
import { enqueueOfflineWrite, offlineDb } from "@/lib/db/dexie";

interface KdsItem {
  id: string;
  name: string;
  quantity: number;
  notes?: string | null;
  station?: string;
  allergenWarning?: string | null;
  status?: string;
}

interface KdsOrder {
  id: string;
  orderNumber: string;
  channel: string;
  status: string;
  priority?: string;
  guestName: string | null;
  createdAt: string;
  table?: { number: string } | null;
  items: KdsItem[];
}

function formatAge(createdAt: string, nowMs: number): { label: string; mins: number } {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(createdAt).getTime()) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return {
    label: `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`,
    mins,
  };
}

export default function KdsPage() {
  const [orders, setOrders] = useState<KdsOrder[]>([]);
  const [station, setStation] = useState<string>("ALL");
  const [nowMs, setNowMs] = useState(() => Date.now());

  async function load() {
    try {
      const res = await fetch("/api/orders");
      if (res.ok) {
        const data = await res.json();
        const active: KdsOrder[] = (data.orders ?? []).filter((o: KdsOrder) =>
          ["PENDING", "ACCEPTED", "PREPARING", "READY"].includes(o.status)
        );
        setOrders(active);
        if (offlineDb) {
          await offlineDb.cachedOrders.bulkPut(
            active.map((o) => ({
              id: o.id,
              orderNumber: o.orderNumber,
              channel: o.channel,
              status: o.status,
              guestName: o.guestName,
              total: 0,
              createdAt: o.createdAt,
              items: o.items.map((i) => ({
                id: i.id,
                name: i.name,
                quantity: i.quantity,
                station: i.station,
              })),
            }))
          );
        }
      }
    } catch {
      if (offlineDb) {
        const cached = await offlineDb.cachedOrders.toArray();
        setOrders(cached as KdsOrder[]);
      }
    }
  }

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void load();
    });
    const poll = setInterval(load, 10000);
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(poll);
      clearInterval(tick);
    };
  }, []);

  async function bump(id: string, status: string) {
    setOrders((prev) =>
      status === "COMPLETED"
        ? prev.filter((o) => o.id !== id)
        : prev.map((o) => (o.id === id ? { ...o, status } : o))
    );

    if (!navigator.onLine) {
      await enqueueOfflineWrite("OFFLINE_KDS_UPDATE", { orderId: id, status });
      return;
    }

    await fetch(`/api/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    load();
  }

  async function completeLine(orderId: string, itemId: string) {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              items: o.items.map((i) =>
                i.id === itemId ? { ...i, status: "READY" } : i
              ),
            }
          : o
      )
    );
    if (navigator.onLine) {
      await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completeItemId: itemId }),
      });
    }
  }

  const filtered = orders.filter((o) =>
    station === "ALL"
      ? true
      : o.items.some((i) => (i.station || "HOT_TAWA") === station)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kitchen Display System"
        description="Live station tickets with aging timers, allergen warnings, and item-level completion."
        primaryAction={
          <Button variant="secondary" onClick={load}>
            Refresh tickets
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {[
          { key: "ALL", label: "All stations" },
          { key: "HOT_TAWA", label: "Hot Tawa (Dosa/Uttapam)" },
          { key: "STEAM_FRY", label: "Steam & Fry (Idli/Vada)" },
          { key: "BEVERAGE", label: "Filter Coffee & Bar" },
        ].map((st) => (
          <button
            key={st.key}
            type="button"
            onClick={() => setStation(st.key)}
            className={`rounded-[var(--radius-sm)] border px-3 py-1.5 text-[13px] font-medium cursor-pointer ${
              station === st.key
                ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            }`}
          >
            {st.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Surface className="p-8 text-center text-[var(--text-muted)]">
          Kitchen pass is clear.
        </Surface>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((order) => {
            const age = formatAge(order.createdAt, nowMs);
            const isAging = age.mins >= 10;
            return (
              <Surface
                key={order.id}
                className={`p-5 flex flex-col justify-between space-y-4 ${
                  order.priority === "RUSH" ? "border-[var(--status-danger-text)]" : ""
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[15px]">{order.orderNumber}</span>
                      {order.priority === "RUSH" && (
                        <Badge variant="danger" className="gap-1">
                          <Flame className="h-3 w-3" /> RUSH
                        </Badge>
                      )}
                    </div>
                    <Badge variant={isAging ? "warning" : "neutral"} className="gap-1 tabular-nums">
                      <Clock className="h-3 w-3" /> {age.label}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between text-[12px] text-[var(--text-muted)]">
                    <span>
                      {order.table ? `Table ${order.table.number}` : order.guestName} ·{" "}
                      {order.channel}
                    </span>
                    <Badge
                      variant={
                        order.status === "READY"
                          ? "success"
                          : order.status === "PREPARING"
                            ? "accent"
                            : "warning"
                      }
                    >
                      {order.status}
                    </Badge>
                  </div>

                  <ul className="border-t border-[var(--border-subtle)] pt-3 space-y-2">
                    {order.items.map((item) => {
                      const done = item.status === "READY";
                      return (
                        <li key={item.id} className="space-y-1">
                          <button
                            type="button"
                            onClick={() => completeLine(order.id, item.id)}
                            className={`w-full flex items-center justify-between text-left text-[14px] font-medium cursor-pointer ${
                              done ? "line-through text-[var(--text-muted)]" : ""
                            }`}
                          >
                            <span>
                              {item.quantity}× {item.name}
                            </span>
                            {done && <CheckCircle2 className="h-4 w-4 text-[var(--status-success-text)]" />}
                          </button>
                          {item.allergenWarning && (
                            <p className="text-[11.5px] font-medium text-[var(--status-warning-text)]">
                              ALLERGEN: {item.allergenWarning}
                            </p>
                          )}
                          {item.notes && (
                            <p className="text-[12px] text-[var(--text-muted)]">
                              Note: {item.notes}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="pt-2 flex gap-2">
                  {(order.status === "PENDING" || order.status === "ACCEPTED") && (
                    <Button
                      className="w-full"
                      onClick={() => bump(order.id, "PREPARING")}
                    >
                      Start firing
                    </Button>
                  )}
                  {order.status === "PREPARING" && (
                    <Button
                      className="w-full"
                      onClick={() => bump(order.id, "READY")}
                    >
                      Mark ready at pass
                    </Button>
                  )}
                  {order.status === "READY" && (
                    <Button
                      variant="secondary"
                      className="w-full"
                      onClick={() => bump(order.id, "COMPLETED")}
                    >
                      Complete &amp; deduct stock
                    </Button>
                  )}
                </div>
              </Surface>
            );
          })}
        </div>
      )}
    </div>
  );
}
