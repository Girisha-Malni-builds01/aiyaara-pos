"use client";

import { useEffect, useState } from "react";
import { Plus, Minus, Trash2, PauseCircle, PlayCircle, Split } from "lucide-react";
import { PageHeader, Select } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge, Surface } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatGBP } from "@/lib/utils";
import {
  enqueueOfflineWrite,
  generateIdempotencyKey,
  offlineDb,
} from "@/lib/db/dexie";

interface Modifier {
  id: string;
  name: string;
  price: number;
}

interface MenuItem {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
  station: string;
  category: { id: string; name: string };
  modifiers: Modifier[];
}

interface TableOption {
  id: string;
  number: string;
  capacity: number;
  status: string;
}

interface CartLine {
  key: string;
  item: MenuItem;
  modifiers: Modifier[];
  quantity: number;
  notes: string;
}

interface HeldOrder {
  id: string;
  orderNumber: string;
  guestName: string | null;
  total: number;
  tableId: string | null;
}

export default function PosPage() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [tables, setTables] = useState<TableOption[]>([]);
  const [heldOrders, setHeldOrders] = useState<HeldOrder[]>([]);

  const [selectedCat, setSelectedCat] = useState("ALL");
  const [search, setSearch] = useState("");
  const [fulfilmentType, setFulfilmentType] = useState<"DINE_IN" | "COLLECTION" | "DELIVERY">("DINE_IN");
  const [selectedTableId, setSelectedTableId] = useState("");
  const [priority, setPriority] = useState<"NORMAL" | "RUSH">("NORMAL");
  const [discount, setDiscount] = useState("0");
  const [orderNotes, setOrderNotes] = useState("");

  const [paymentMode, setPaymentMode] = useState<"CARD" | "CASH" | "SPLIT">("CARD");
  const [cashSplit, setCashSplit] = useState("0");

  const [cart, setCart] = useState<CartLine[]>([]);
  const [modModalItem, setModModalItem] = useState<MenuItem | null>(null);
  const [pickedModIds, setPickedModIds] = useState<string[]>([]);
  const [lineNote, setLineNote] = useState("");

  const [heldOpen, setHeldOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState("");

  async function loadPosData() {
    try {
      const [menuRes, tableRes, heldRes] = await Promise.all([
        fetch("/api/menu"),
        fetch("/api/tables"),
        fetch("/api/orders?held=1"),
      ]);
      const menuData = await menuRes.json();
      const tableData = await tableRes.json();
      const heldData = await heldRes.json();

      const fetchedItems: MenuItem[] = menuData.items ?? [];
      setItems(fetchedItems);
      setCategories(menuData.categories ?? []);
      const allTables: TableOption[] = (tableData.floors ?? []).flatMap(
        (f: { tables: TableOption[] }) => f.tables
      );
      setTables(allTables);
      setHeldOrders(heldData.orders ?? []);

      if (offlineDb) {
        await offlineDb.cachedMenu.bulkPut(
          fetchedItems.map((m) => ({
            id: m.id,
            name: m.name,
            price: m.price,
            categoryId: m.category.id,
            categoryName: m.category.name,
            isAvailable: m.isAvailable,
            station: m.station || "HOT_TAWA",
          }))
        );
        await offlineDb.cachedTables.bulkPut(
          allTables.map((t) => ({
            id: t.id,
            number: t.number,
            capacity: t.capacity,
            status: t.status,
          }))
        );
      }
    } catch {
      if (offlineDb) {
        const [cachedM, cachedT] = await Promise.all([
          offlineDb.cachedMenu.toArray(),
          offlineDb.cachedTables.toArray(),
        ]);
        setItems(
          cachedM.map((c) => ({
            id: c.id,
            name: c.name,
            price: c.price,
            isAvailable: c.isAvailable,
            station: c.station,
            category: { id: c.categoryId, name: c.categoryName },
            modifiers: [],
          }))
        );
        setTables(cachedT);
      }
    }
  }

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadPosData();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  function handleTileClick(item: MenuItem) {
    if (!item.isAvailable) return;
    if (item.modifiers.length > 0) {
      setModModalItem(item);
      setPickedModIds([]);
      setLineNote("");
    } else {
      addLine(item, [], "");
    }
  }

  function addLine(item: MenuItem, mods: Modifier[], notes: string) {
    setNotice("");
    const key = `${item.id}:${mods.map((m) => m.id).sort().join(",")}:${notes}`;
    setCart((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) =>
          l.key === key ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [...prev, { key, item, modifiers: mods, quantity: 1, notes }];
    });
  }

  function confirmModifierAdd() {
    if (!modModalItem) return;
    const mods = modModalItem.modifiers.filter((m) => pickedModIds.includes(m.id));
    addLine(modModalItem, mods, lineNote);
    setModModalItem(null);
  }

  function updateQty(key: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => (l.key === key ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0)
    );
  }

  const rawTotal = cart.reduce((s, l) => {
    const modSum = l.modifiers.reduce((ms, m) => ms + m.price, 0);
    return s + (l.item.price + modSum) * l.quantity;
  }, 0);
  const discountVal = Math.min(rawTotal, Math.max(0, Number(discount) || 0));
  const total = Math.max(0, rawTotal - discountVal);
  const vat = total * 0.2;

  async function submitOrder(holdOnly = false) {
    if (cart.length === 0) return;
    setSubmitting(true);
    setNotice("");
    const idempotencyKey = generateIdempotencyKey("POS");

    const payload = {
      channel: "POS" as const,
      fulfilmentType,
      tableId: fulfilmentType === "DINE_IN" ? selectedTableId || null : null,
      discount: discountVal,
      notes: orderNotes || undefined,
      isHeld: holdOnly,
      priority,
      idempotencyKey,
      items: cart.map((l) => ({
        menuItemId: l.item.id,
        quantity: l.quantity,
        modifierIds: l.modifiers.map((m) => m.id),
        notes: l.notes || undefined,
      })),
      ...(holdOnly
        ? {}
        : paymentMode === "SPLIT"
          ? {
              paymentMethod: "SPLIT" as const,
              splitPayments: [
                { method: "CASH" as const, amount: Math.min(total, Number(cashSplit) || 0) },
                {
                  method: "CARD" as const,
                  amount: Math.max(0, Number((total - (Number(cashSplit) || 0)).toFixed(2))),
                },
              ].filter((p) => p.amount > 0),
            }
          : { paymentMethod: paymentMode }),
    };

    try {
      if (!navigator.onLine) {
        if (paymentMode === "CARD" && !holdOnly) {
          setNotice("Card payments cannot be confirmed offline. Switch to Cash or Hold order.");
          return;
        }
        await enqueueOfflineWrite("OFFLINE_ORDER", payload, idempotencyKey);
        setCart([]);
        setOrderNotes("");
        setNotice("Offline: Order & Cash record queued in IndexedDB with idempotency key.");
        return;
      }

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        setCart([]);
        setOrderNotes("");
        setDiscount("0");
        setNotice(
          holdOnly
            ? `Order ${data.order.orderNumber} placed on hold.`
            : `Order ${data.order.orderNumber} sent to Kitchen Display (${formatGBP(
                data.order.total
              )}).`
        );
        loadPosData();
      } else {
        setNotice(data.error || "Could not submit order.");
      }
    } catch {
      await enqueueOfflineWrite("OFFLINE_ORDER", payload, idempotencyKey);
      setCart([]);
      setNotice("Connection dropped: Order saved to IndexedDB offline queue.");
    } finally {
      setSubmitting(false);
    }
  }

  async function resumeHeldOrder(order: HeldOrder) {
    await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isHeld: false, status: "PREPARING" }),
    });
    setHeldOpen(false);
    setNotice(`Resumed ${order.orderNumber} and routed to Kitchen Display.`);
    loadPosData();
  }

  const visibleItems = items.filter((i) => {
    const catOk = selectedCat === "ALL" || i.category.id === selectedCat;
    const searchOk = i.name.toLowerCase().includes(search.toLowerCase());
    return catOk && searchOk;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="POS Terminal"
        description="Touch-friendly ordering with modifiers, held tickets, split bills, and offline queuing."
        secondaryActions={
          <Button variant="secondary" onClick={() => setHeldOpen(true)}>
            <PlayCircle className="h-4 w-4" /> Held ({heldOrders.length})
          </Button>
        }
      />

      {notice && (
        <div className="rounded-[var(--radius-md)] border border-[var(--accent-border)] bg-[var(--accent-subtle)] px-4 py-3 text-[13.5px] font-medium text-[var(--accent-text)]">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Categories + Search + Product Grid */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Input
              placeholder="Search dishes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="sm:max-w-xs"
            />
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCat("ALL")}
                className={`rounded-[var(--radius-sm)] border px-3 py-1.5 text-[13px] font-medium cursor-pointer ${
                  selectedCat === "ALL"
                    ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                }`}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCat(cat.id)}
                  className={`rounded-[var(--radius-sm)] border px-3 py-1.5 text-[13px] font-medium cursor-pointer ${
                    selectedCat === cat.id
                      ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {visibleItems.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={!item.isAvailable}
                onClick={() => handleTileClick(item)}
                className="aiyaara-card text-left rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--accent)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-[14.5px]">{item.name}</p>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      {item.category.name}
                      {item.modifiers.length > 0 ? ` · ${item.modifiers.length} add-ons` : ""}
                    </p>
                  </div>
                  <span className="font-semibold text-[14.5px] tabular-nums">
                    {formatGBP(item.price)}
                  </span>
                </div>
                {!item.isAvailable && (
                  <Badge variant="danger" className="mt-2">
                    86&apos;d
                  </Badge>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Ticket & Checkout */}
        <Surface className="p-5 flex flex-col justify-between space-y-4 h-fit sticky top-20">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="type-h2">Current ticket</h2>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-[12px] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(["DINE_IN", "COLLECTION", "DELIVERY"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFulfilmentType(f)}
                  className={`rounded border py-1 text-[11.5px] font-medium cursor-pointer ${
                    fulfilmentType === f
                      ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                      : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  {f === "DINE_IN" ? "Dine-in" : f === "COLLECTION" ? "Takeaway" : "Delivery"}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {fulfilmentType === "DINE_IN" ? (
                <Select
                  aria-label="Select table"
                  value={selectedTableId}
                  onChange={(e) => setSelectedTableId(e.target.value)}
                >
                  <option value="">No table</option>
                  {tables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.number} ({t.capacity}p)
                    </option>
                  ))}
                </Select>
              ) : (
                <div className="text-[12px] flex items-center px-2 rounded border border-[var(--border-subtle)] text-[var(--text-muted)]">
                  {fulfilmentType}
                </div>
              )}
              <Select
                aria-label="Order priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as "NORMAL" | "RUSH")}
              >
                <option value="NORMAL">Normal</option>
                <option value="RUSH">Rush priority</option>
              </Select>
            </div>

            {cart.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-[var(--text-muted)]">
                Tap dishes on the left to build an order.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] max-h-[240px] overflow-y-auto">
                {cart.map((line) => {
                  const unit =
                    line.item.price + line.modifiers.reduce((s, m) => s + m.price, 0);
                  return (
                    <div key={line.key} className="py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium">{line.item.name}</p>
                        {line.modifiers.length > 0 && (
                          <p className="text-[11px] text-[var(--text-muted)]">
                            + {line.modifiers.map((m) => m.name).join(", ")}
                          </p>
                        )}
                        {line.notes && (
                          <p className="text-[11px] text-[var(--accent-text)]">Note: {line.notes}</p>
                        )}
                        <p className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                          {formatGBP(unit * line.quantity)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => updateQty(line.key, -1)}
                          className="h-7 w-7 rounded border flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-5 text-center text-[13px] tabular-nums">
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(line.key, 1)}
                          className="h-7 w-7 rounded border flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <Label htmlFor="pos-disc">Discount (£)</Label>
                <Input
                  id="pos-disc"
                  type="number"
                  min={0}
                  step="0.5"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="pos-pay">Payment</Label>
                <Select
                  id="pos-pay"
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value as typeof paymentMode)}
                >
                  <option value="CARD">Card (Simulated)</option>
                  <option value="CASH">Cash</option>
                  <option value="SPLIT">Split Cash + Card</option>
                </Select>
              </div>
            </div>

            {paymentMode === "SPLIT" && (
              <div>
                <Label htmlFor="pos-cash-split">Cash portion (£)</Label>
                <Input
                  id="pos-cash-split"
                  type="number"
                  min={0}
                  step="0.5"
                  value={cashSplit}
                  onChange={(e) => setCashSplit(e.target.value)}
                />
              </div>
            )}

            <div>
              <Input
                placeholder="Order notes..."
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2.5">
            <div className="flex justify-between text-[12.5px] text-[var(--text-secondary)]">
              <span>Included VAT (20%)</span>
              <span className="tabular-nums">{formatGBP(vat)}</span>
            </div>
            <div className="flex justify-between text-[16px] font-semibold">
              <span>Total</span>
              <span className="tabular-nums">{formatGBP(total)}</span>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={cart.length === 0 || submitting}
                onClick={() => submitOrder(true)}
              >
                <PauseCircle className="h-4 w-4" /> Hold
              </Button>
              <Button
                type="button"
                className="flex-1"
                disabled={cart.length === 0 || submitting}
                onClick={() => submitOrder(false)}
              >
                {paymentMode === "SPLIT" && <Split className="h-4 w-4" />}
                {submitting ? "Sending..." : `Pay ${formatGBP(total)} & Send`}
              </Button>
            </div>
          </div>
        </Surface>
      </div>

      {/* Modifiers Modal */}
      <Dialog open={Boolean(modModalItem)} onOpenChange={(o) => !o && setModModalItem(null)}>
        <DialogContent>
          {modModalItem && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle>{modModalItem.name} — Modifiers &amp; Notes</DialogTitle>
              </DialogHeader>
              <div className="space-y-2">
                {modModalItem.modifiers.map((m) => {
                  const active = pickedModIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        setPickedModIds((prev) =>
                          active ? prev.filter((x) => x !== m.id) : [...prev, m.id]
                        )
                      }
                      className={`w-full flex justify-between rounded border px-3 py-2 text-[13.5px] cursor-pointer ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                          : "border-[var(--border-subtle)]"
                      }`}
                    >
                      <span>{m.name}</span>
                      <span className="tabular-nums">+{formatGBP(m.price)}</span>
                    </button>
                  );
                })}
              </div>
              <div>
                <Label htmlFor="line-note">Special kitchen instruction</Label>
                <Input
                  id="line-note"
                  value={lineNote}
                  onChange={(e) => setLineNote(e.target.value)}
                  placeholder="e.g. Extra crisp, sambar separate"
                />
              </div>
              <Button className="w-full" onClick={confirmModifierAdd}>
                Add to ticket
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Held Orders Dialog */}
      <Dialog open={heldOpen} onOpenChange={setHeldOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Held orders</DialogTitle>
          </DialogHeader>
          {heldOrders.length === 0 ? (
            <p className="text-[13.5px] text-[var(--text-muted)]">No held orders.</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {heldOrders.map((h) => (
                <div key={h.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-[14px]">
                      {h.orderNumber} · {h.guestName ?? "Walk-in"}
                    </p>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      {formatGBP(h.total)}
                    </p>
                  </div>
                  <Button size="sm" onClick={() => resumeHeldOrder(h)}>
                    Resume to KDS
                  </Button>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
