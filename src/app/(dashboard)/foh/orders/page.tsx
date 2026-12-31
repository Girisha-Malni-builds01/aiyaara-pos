"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, Select } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge, Surface } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatGBP, formatDateTimeUK } from "@/lib/utils";

interface OrderRow {
  id: string;
  orderNumber: string;
  channel: string;
  fulfilmentType: string;
  status: string;
  guestName: string | null;
  notes: string | null;
  discount: number;
  vatAmount: number;
  total: number;
  refundedAmount: number;
  createdAt: string;
  table: { number: string } | null;
  items: Array<{
    id: string;
    name: string;
    quantity: number;
    totalPrice: number;
    allergenWarning: string | null;
    notes: string | null;
  }>;
  payments: Array<{ id: string; method: string; amount: number; status: string }>;
}

const NEXT_STATUS: Record<string, string | null> = {
  PENDING: "ACCEPTED",
  ACCEPTED: "PREPARING",
  PREPARING: "READY",
  READY: "COMPLETED",
  SERVED: "COMPLETED",
  COMPLETED: null,
  CANCELLED: null,
  REFUNDED: null,
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [channelFilter, setChannelFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<OrderRow | null>(null);

  async function loadOrders() {
    setLoading(true);
    const qs = new URLSearchParams();
    if (statusFilter !== "ALL") qs.set("status", statusFilter);
    if (channelFilter !== "ALL") qs.set("channel", channelFilter);
    if (search.trim()) qs.set("q", search.trim());
    const res = await fetch(`/api/orders?${qs.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadOrders();
    });
    return () => cancelAnimationFrame(raf);
  }, [statusFilter, channelFilter]);

  async function updateOrder(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      const data = await res.json();
      if (selected?.id === id) setSelected(data.order);
      loadOrders();
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Order Management"
        description="Unified order lifecycle across Dine-in, Takeaway, Online, Phone, QR, and Aggregators."
        secondaryActions={
          <Button variant="secondary" onClick={loadOrders}>
            Refresh
          </Button>
        }
        primaryAction={
          <Button asChild>
            <Link href="/boh/pos">New POS order</Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {["ALL", "PENDING", "ACCEPTED", "PREPARING", "READY", "COMPLETED", "CANCELLED", "REFUNDED"].map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-[var(--radius-sm)] border px-2.5 py-1 text-[12.5px] font-medium cursor-pointer ${
                  statusFilter === st
                    ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                }`}
              >
                {st}
              </button>
            )
          )}
        </div>
        <div className="flex gap-2">
          <Select
            aria-label="Filter by channel"
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="w-40 h-9"
          >
            <option value="ALL">All channels</option>
            <option value="POS">POS</option>
            <option value="ONLINE">Online</option>
            <option value="PHONE">Phone</option>
            <option value="QR">QR</option>
            <option value="DELIVEROO">Deliveroo</option>
            <option value="UBER_EATS">Uber Eats</option>
            <option value="JUST_EAT">Just Eat</option>
          </Select>
          <Input
            placeholder="Search # or guest..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadOrders()}
            className="w-44"
          />
        </div>
      </div>

      <Surface>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order</TableHead>
              <TableHead>Channel</TableHead>
              <TableHead>Guest / Table</TableHead>
              <TableHead>Items</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-[var(--text-muted)] py-8">
                  Loading orders...
                </TableCell>
              </TableRow>
            ) : orders.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-[var(--text-muted)] py-8">
                  No matching orders.
                </TableCell>
              </TableRow>
            ) : (
              orders.map((order) => {
                const next = NEXT_STATUS[order.status];
                return (
                  <TableRow
                    key={order.id}
                    onClick={() => setSelected(order)}
                    className="cursor-pointer"
                  >
                    <TableCell className="font-medium">
                      <div>{order.orderNumber}</div>
                      <div className="text-[12px] text-[var(--text-muted)]">
                        {formatDateTimeUK(order.createdAt)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="neutral">{order.channel}</Badge>
                    </TableCell>
                    <TableCell>
                      {order.table ? `Table ${order.table.number}` : order.guestName || "Walk-in"}
                    </TableCell>
                    <TableCell className="text-[13px] text-[var(--text-secondary)]">
                      {order.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                    </TableCell>
                    <TableCell className="font-medium tabular-nums">
                      {formatGBP(order.total)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          order.status === "READY" || order.status === "COMPLETED"
                            ? "success"
                            : order.status === "CANCELLED" || order.status === "REFUNDED"
                              ? "danger"
                              : order.status === "PENDING"
                                ? "warning"
                                : "neutral"
                        }
                      >
                        {order.status}
                      </Badge>
                    </TableCell>
                    <TableCell
                      className="text-right space-x-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {next && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => updateOrder(order.id, { status: next })}
                        >
                          Mark {next}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Surface>

      {/* Order Details, Cancel & Refund Dialog */}
      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent>
          {selected && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle>
                  {selected.orderNumber} · {selected.channel}
                </DialogTitle>
              </DialogHeader>
              <div className="text-[13px] text-[var(--text-secondary)] space-y-1">
                <p>
                  Guest: <strong>{selected.guestName ?? "Walk-in"}</strong> ·{" "}
                  {selected.fulfilmentType}
                </p>
                <p>Created: {formatDateTimeUK(selected.createdAt)}</p>
                {selected.notes && <p>Notes: {selected.notes}</p>}
              </div>

              <div className="border-y border-[var(--border-subtle)] py-3 space-y-2">
                {selected.items.map((item) => (
                  <div key={item.id} className="flex justify-between text-[13.5px]">
                    <div>
                      <span>
                        {item.quantity}× {item.name}
                      </span>
                      {item.allergenWarning && (
                        <p className="text-[11.5px] text-[var(--status-warning-text)]">
                          Allergens: {item.allergenWarning}
                        </p>
                      )}
                    </div>
                    <span className="tabular-nums font-medium">
                      {formatGBP(item.totalPrice)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 text-[13.5px]">
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">VAT (20% incl.)</span>
                  <span className="tabular-nums">{formatGBP(selected.vatAmount)}</span>
                </div>
                <div className="flex justify-between font-semibold text-[15px]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatGBP(selected.total)}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                {selected.status !== "CANCELLED" && selected.status !== "REFUNDED" && (
                  <>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => updateOrder(selected.id, { status: "CANCELLED" })}
                    >
                      Cancel order
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        updateOrder(selected.id, {
                          status: "REFUNDED",
                          refundAmount: selected.total,
                        })
                      }
                    >
                      Issue full refund
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
