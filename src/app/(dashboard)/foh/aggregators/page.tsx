"use client";

import { useEffect, useState } from "react";
import { PageHeader, Select } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge, Surface } from "@/components/ui/badge";
import { formatGBP, formatDateTimeUK } from "@/lib/utils";

interface AggOrder {
  id: string;
  orderNumber: string;
  channel: string;
  status: string;
  guestName: string | null;
  total: number;
  createdAt: string;
  items: Array<{ id: string; name: string; quantity: number }>;
}

export default function AggregatorsPage() {
  const [orders, setOrders] = useState<AggOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [simChannel, setSimChannel] = useState<"DELIVEROO" | "UBER_EATS" | "JUST_EAT">("DELIVEROO");
  const [simulating, setSimulating] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/orders");
    if (res.ok) {
      const data = await res.json();
      const agg = (data.orders ?? []).filter((o: AggOrder) =>
        ["DELIVEROO", "UBER_EATS", "JUST_EAT"].includes(o.channel)
      );
      setOrders(agg);
    }
    setLoading(false);
  }

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void load();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  async function updateStatus(id: string, status: string) {
    const res = await fetch(`/api/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) load();
  }

  async function simulateIncoming() {
    setSimulating(true);
    try {
      const menuRes = await fetch("/api/menu");
      const menuData = await menuRes.json();
      const firstAvail = (menuData.items ?? []).find((m: { isAvailable: boolean }) => m.isAvailable);
      if (!firstAvail) return;

      await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: simChannel,
          fulfilmentType: "DELIVERY",
          guestName: `${simChannel.replace("_", " ")} Sandbox #${Math.floor(100 + Math.random() * 900)}`,
          paymentMethod: "AGGREGATOR",
          items: [{ menuItemId: firstAvail.id, quantity: 2 }],
        }),
      });
      await load();
    } finally {
      setSimulating(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Aggregator Orders"
        description="Unified intake for Deliveroo, Uber Eats, and Just Eat."
        secondaryActions={
          <div className="flex items-center gap-2">
            <Select
              aria-label="Sandbox channel"
              value={simChannel}
              onChange={(e) => setSimChannel(e.target.value as typeof simChannel)}
              className="w-36 h-9"
            >
              <option value="DELIVEROO">Deliveroo</option>
              <option value="UBER_EATS">Uber Eats</option>
              <option value="JUST_EAT">Just Eat</option>
            </Select>
            <Button variant="secondary" onClick={simulateIncoming} disabled={simulating}>
              {simulating ? "Simulating..." : "Simulate sandbox order"}
            </Button>
          </div>
        }
        primaryAction={
          <Button variant="secondary" onClick={load}>
            Refresh queue
          </Button>
        }
      />

      <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3 text-[13px] text-[var(--text-secondary)]">
        <strong>Sandbox / Mock Mode:</strong> Live Deliveroo, Uber Eats, and Just Eat
        webhook ingestion requires partner approval and API credentials. Aggregator
        orders cannot arrive while offline and reconcile upon reconnection.
      </div>

      {loading ? (
        <Surface className="p-8 text-center text-[var(--text-muted)]">
          Loading aggregator queue...
        </Surface>
      ) : orders.length === 0 ? (
        <Surface className="p-8 text-center text-[var(--text-muted)]">
          No active aggregator orders.
        </Surface>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {orders.map((order) => (
            <Surface key={order.id} className="p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Badge variant="accent">{order.channel.replace("_", " ")}</Badge>
                  <Badge
                    variant={
                      order.status === "READY"
                        ? "success"
                        : order.status === "PENDING"
                          ? "warning"
                          : "neutral"
                    }
                  >
                    {order.status}
                  </Badge>
                </div>
                <div>
                  <p className="font-semibold text-[15px]">{order.guestName || order.orderNumber}</p>
                  <p className="text-[12px] text-[var(--text-muted)]">
                    {formatDateTimeUK(order.createdAt)} · {formatGBP(order.total)}
                  </p>
                </div>
                <ul className="border-t border-[var(--border-subtle)] pt-2 space-y-1 text-[13px] text-[var(--text-secondary)]">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      {item.quantity}× {item.name}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex gap-2 pt-2">
                {order.status === "PENDING" && (
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => updateStatus(order.id, "PREPARING")}
                  >
                    Accept &amp; Prep
                  </Button>
                )}
                {order.status === "PREPARING" && (
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => updateStatus(order.id, "READY")}
                  >
                    Ready for Rider
                  </Button>
                )}
                {order.status === "READY" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="flex-1"
                    onClick={() => updateStatus(order.id, "COMPLETED")}
                  >
                    Handed Over
                  </Button>
                )}
              </div>
            </Surface>
          ))}
        </div>
      )}
    </div>
  );
}
