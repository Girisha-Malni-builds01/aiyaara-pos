"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { ShoppingBag, CheckCircle2, Clock, Plus, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/page-header";
import { Badge, Surface } from "@/components/ui/badge";
import { formatGBP } from "@/lib/utils";

interface Modifier {
  id: string;
  name: string;
  groupName: string;
  price: number;
}

interface StoreItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  isVegan: boolean;
  isAvailable: boolean;
  category: { id: string; name: string };
  modifiers: Modifier[];
  allergens: Array<{ allergen: { code: string; name: string } }>;
}

interface CartEntry {
  key: string;
  item: StoreItem;
  modifiers: Modifier[];
  quantity: number;
}

export default function OnlineStorefrontPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const [restaurantName, setRestaurantName] = useState("Crispy Dosa");
  const [locations, setLocations] = useState<Array<{ id: string; name: string }>>([]);
  const [locationId, setLocationId] = useState("");
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [items, setItems] = useState<StoreItem[]>([]);
  const [selectedCat, setSelectedCat] = useState("ALL");
  const [selectedMods, setSelectedMods] = useState<Record<string, string[]>>({});
  const [cart, setCart] = useState<CartEntry[]>([]);

  const [fulfilmentType, setFulfilmentType] = useState<"COLLECTION" | "DELIVERY">("COLLECTION");
  const [scheduledFor, setScheduledFor] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [trackedOrder, setTrackedOrder] = useState<{
    orderNumber: string;
    status: string;
    total: number;
    fulfilmentType: string;
    items: Array<{ id: string; name: string; quantity: number }>;
  } | null>(null);

  async function loadMenu(locId?: string) {
    const qs = new URLSearchParams({ slug, ...(locId ? { locationId: locId } : {}) });
    const res = await fetch(`/api/public/orders?${qs.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setRestaurantName(data.restaurant?.name ?? "Crispy Dosa");
      setLocations(data.locations ?? []);
      if (!locId && data.activeLocation?.id) {
        setLocationId(data.activeLocation.id);
      }
      setCategories(data.categories ?? []);
      setItems(data.items ?? []);
    }
  }

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadMenu(locationId || undefined);
    });
    return () => cancelAnimationFrame(raf);
  }, [locationId]);

  // Poll live order status when tracking
  useEffect(() => {
    if (!trackedOrder) return;
    const timer = setInterval(async () => {
      const res = await fetch(
        `/api/public/orders?slug=${slug}&orderNumber=${trackedOrder.orderNumber}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data.order) setTrackedOrder(data.order);
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [trackedOrder, slug]);

  function toggleModifier(itemId: string, modId: string) {
    setSelectedMods((prev) => {
      const curr = prev[itemId] ?? [];
      return {
        ...prev,
        [itemId]: curr.includes(modId)
          ? curr.filter((id) => id !== modId)
          : [...curr, modId],
      };
    });
  }

  function addToCart(item: StoreItem) {
    if (!item.isAvailable) return;
    const modIds = selectedMods[item.id] ?? [];
    const mods = item.modifiers.filter((m) => modIds.includes(m.id));
    const key = `${item.id}:${modIds.sort().join(",")}`;
    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) =>
          c.key === key ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { key, item, modifiers: mods, quantity: 1 }];
    });
  }

  function updateQty(key: string, delta: number) {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  }

  const subtotal = cart.reduce((s, c) => {
    const modSum = c.modifiers.reduce((ms, m) => ms + m.price, 0);
    return s + (c.item.price + modSum) * c.quantity;
  }, 0);
  const deliveryFee = fulfilmentType === "DELIVERY" && cart.length > 0 ? 2.5 : 0;
  const total = subtotal + deliveryFee;

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/public/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          locationId,
          guestName,
          guestPhone,
          fulfilmentType,
          scheduledFor: scheduledFor ? new Date(scheduledFor).toISOString() : null,
          deliveryAddress: fulfilmentType === "DELIVERY" ? deliveryAddress : null,
          notes,
          items: cart.map((c) => ({
            menuItemId: c.item.id,
            quantity: c.quantity,
            modifierIds: c.modifiers.map((m) => m.id),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Checkout failed. Please try again.");
        return;
      }
      setCart([]);
      setTrackedOrder(data.order);
    } finally {
      setSubmitting(false);
    }
  }

  const visibleItems =
    selectedCat === "ALL"
      ? items
      : items.filter((i) => i.category.id === selectedCat);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="aiyaara-container py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[19px] font-semibold tracking-tight">{restaurantName}</span>
            <span className="ml-2 type-label text-[var(--text-muted)]">
              Direct Ordering · order.aiyaara.app/{slug}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Select
              aria-label="Choose restaurant branch"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              className="h-8 w-52 text-[13px]"
            >
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
            <Link
              href={`/book/${slug}`}
              className="type-label text-[var(--accent-text)] hover:underline"
            >
              Book a table
            </Link>
          </div>
        </div>
      </header>

      <main className="aiyaara-container py-8">
        {trackedOrder ? (
          <Surface className="max-w-xl mx-auto p-8 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-6 w-6 text-[var(--accent)]" strokeWidth={1.75} />
                <h1 className="type-h1">Order {trackedOrder.orderNumber}</h1>
              </div>
              <Badge variant="accent">{trackedOrder.status}</Badge>
            </div>
            <p className="text-[14px] text-[var(--text-secondary)]">
              Your {trackedOrder.fulfilmentType.toLowerCase()} order is live in our
              kitchen display system. Status updates automatically.
            </p>
            <div className="flex gap-2 text-[12px]">
              {["PENDING", "PREPARING", "READY", "COMPLETED"].map((st) => (
                <div
                  key={st}
                  className={`flex-1 rounded py-1.5 text-center font-medium border ${
                    trackedOrder.status === st
                      ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                  }`}
                >
                  {st}
                </div>
              ))}
            </div>
            <ul className="border-t border-[var(--border-subtle)] pt-3 space-y-1.5 text-[14px]">
              {trackedOrder.items.map((i) => (
                <li key={i.id}>
                  {i.quantity}× {i.name}
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 font-semibold">
              <span>Paid online</span>
              <span className="tabular-nums">{formatGBP(trackedOrder.total)}</span>
            </div>
            <Button variant="secondary" onClick={() => setTrackedOrder(null)}>
              Place another order
            </Button>
          </Surface>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            {/* Menu Column */}
            <div className="lg:col-span-2 space-y-5">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCat("ALL")}
                  className={`rounded-[var(--radius-sm)] border px-3 py-1.5 text-[13px] font-medium cursor-pointer ${
                    selectedCat === "ALL"
                      ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                  }`}
                >
                  All dishes
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCat(c.id)}
                    className={`rounded-[var(--radius-sm)] border px-3 py-1.5 text-[13px] font-medium cursor-pointer ${
                      selectedCat === c.id
                        ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {visibleItems.map((item) => (
                  <Surface key={item.id} className="p-4 flex flex-col justify-between space-y-3">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="font-semibold text-[15px]">{item.name}</h2>
                          <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
                            {item.description}
                          </p>
                        </div>
                        <span className="font-semibold tabular-nums">
                          {formatGBP(item.price)}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {item.isVegan && <Badge variant="success">Vegan</Badge>}
                        {item.allergens.map((a) => (
                          <Badge key={a.allergen.code} variant="warning">
                            {a.allergen.code}
                          </Badge>
                        ))}
                      </div>

                      {item.modifiers.length > 0 && (
                        <div className="border-t border-[var(--border-subtle)] pt-2 space-y-1">
                          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                            Add-ons &amp; Fillings
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {item.modifiers.map((mod) => {
                              const active = (selectedMods[item.id] ?? []).includes(mod.id);
                              return (
                                <button
                                  key={mod.id}
                                  type="button"
                                  onClick={() => toggleModifier(item.id, mod.id)}
                                  className={`rounded border px-2 py-0.5 text-[11.5px] cursor-pointer ${
                                    active
                                      ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                                      : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                                  }`}
                                >
                                  {mod.name} (+{formatGBP(mod.price)})
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    <Button
                      size="sm"
                      disabled={!item.isAvailable}
                      onClick={() => addToCart(item)}
                      className="w-full"
                    >
                      {item.isAvailable ? "Add to order" : "Currently unavailable"}
                    </Button>
                  </Surface>
                ))}
              </div>
            </div>

            {/* Cart & Checkout */}
            <Surface className="p-5 space-y-5 h-fit sticky top-6">
              <div className="flex items-center justify-between">
                <h2 className="type-h2 flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4" /> Your order
                </h2>
                <Badge variant="neutral">{cart.reduce((s, c) => s + c.quantity, 0)} items</Badge>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(["COLLECTION", "DELIVERY"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setFulfilmentType(mode)}
                    className={`rounded-[var(--radius-sm)] border py-1.5 text-[13px] font-medium cursor-pointer ${
                      fulfilmentType === mode
                        ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                        : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {mode === "COLLECTION" ? "Collection" : "Delivery (£2.50)"}
                  </button>
                ))}
              </div>

              {cart.length === 0 ? (
                <p className="py-6 text-center text-[13px] text-[var(--text-muted)]">
                  Select dishes from the menu to start your order.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {cart.map((c) => {
                    const unit =
                      c.item.price + c.modifiers.reduce((s, m) => s + m.price, 0);
                    return (
                      <div key={c.key} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-medium">{c.item.name}</p>
                          {c.modifiers.length > 0 && (
                            <p className="text-[11.5px] text-[var(--text-muted)]">
                              + {c.modifiers.map((m) => m.name).join(", ")}
                            </p>
                          )}
                          <p className="text-[12px] tabular-nums text-[var(--text-secondary)]">
                            {formatGBP(unit * c.quantity)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateQty(c.key, -1)}
                            className="h-7 w-7 rounded border flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-5 text-center text-[13px]">{c.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(c.key, 1)}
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

              <form onSubmit={handleCheckout} className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                {error && (
                  <p className="text-[12.5px] text-[var(--status-danger-text)]">{error}</p>
                )}
                <div>
                  <Label htmlFor="co-name">Name</Label>
                  <Input
                    id="co-name"
                    required
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="co-phone">Mobile</Label>
                  <Input
                    id="co-phone"
                    required
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="+44 7700 900123"
                  />
                </div>
                {fulfilmentType === "DELIVERY" && (
                  <div>
                    <Label htmlFor="co-addr">Delivery address &amp; postcode</Label>
                    <Input
                      id="co-addr"
                      required
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                    />
                  </div>
                )}
                <div>
                  <Label htmlFor="co-sched" className="flex items-center gap-1">
                    <Clock className="h-3 w-3" /> Schedule time (optional, leave blank for ASAP)
                  </Label>
                  <Input
                    id="co-sched"
                    type="datetime-local"
                    value={scheduledFor}
                    onChange={(e) => setScheduledFor(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="co-notes">Kitchen notes</Label>
                  <Input
                    id="co-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

                <div className="flex justify-between font-semibold text-[15px] pt-2">
                  <span>Total</span>
                  <span className="tabular-nums">{formatGBP(total)}</span>
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={cart.length === 0 || submitting}
                >
                  {submitting ? "Processing payment..." : `Pay ${formatGBP(total)} & Order`}
                </Button>
              </form>
            </Surface>
          </div>
        )}
      </main>
    </div>
  );
}
