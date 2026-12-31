"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { CheckCircle2, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/page-header";
import { Badge, Surface } from "@/components/ui/badge";

interface BookingTable {
  id: string;
  number: string;
  capacity: number;
  shape: string;
  posX: number;
  posY: number;
  width: number;
  height: number;
  rotation: number;
  isAvailableForSlot: boolean;
  isBookedForSlot: boolean;
}

interface Floor {
  id: string;
  name: string;
  tables: BookingTable[];
}

interface Location {
  id: string;
  name: string;
  addressLine1: string;
  city: string;
}

export default function PublicBookingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const [step, setStep] = useState<"SELECT" | "DETAILS" | "CONFIRMED">("SELECT");
  const [locations, setLocations] = useState<Location[]>([]);
  const [locationId, setLocationId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState("19:00");
  const [partySize, setPartySize] = useState(2);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [activeFloorId, setActiveFloorId] = useState("");
  const [selectedTable, setSelectedTable] = useState<BookingTable | null>(null);
  const [holdToken, setHoldToken] = useState<string | null>(null);
  const [depositPerGuest, setDepositPerGuest] = useState(0);

  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [payDeposit, setPayDeposit] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmedRef, setConfirmedRef] = useState<string>("");

  async function loadAvailability(locOverride?: string) {
    setError("");
    const qs = new URLSearchParams({
      slug,
      date,
      time,
      partySize: String(partySize),
      ...(locOverride || locationId ? { locationId: locOverride || locationId } : {}),
    });
    const res = await fetch(`/api/public/reservations?${qs.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setLocations(data.locations ?? []);
      if (!locationId && data.activeLocation?.id) {
        setLocationId(data.activeLocation.id);
      }
      const fl: Floor[] = data.floors ?? [];
      setFloors(fl);
      if (fl[0] && !fl.some((f) => f.id === activeFloorId)) {
        setActiveFloorId(fl[0].id);
      }
      setDepositPerGuest(data.depositPerGuest ?? 0);
    }
  }

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadAvailability();
    });
    return () => cancelAnimationFrame(raf);
  }, [date, time, partySize, locationId]);

  async function holdTable(t: BookingTable) {
    if (!t.isAvailableForSlot) return;
    setError("");
    const res = await fetch("/api/public/reservations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "HOLD",
        slug,
        locationId,
        tableId: t.id,
        reservedAt: new Date(`${date}T${time}:00`).toISOString(),
        partySize,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Table is no longer available.");
      loadAvailability();
      return;
    }
    setSelectedTable(t);
    setHoldToken(data.hold?.holdToken ?? null);
    setStep("DETAILS");
  }

  async function confirmBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTable) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/public/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CONFIRM",
          slug,
          locationId,
          tableId: selectedTable.id,
          reservedAt: new Date(`${date}T${time}:00`).toISOString(),
          partySize,
          holdToken: holdToken ?? undefined,
          guestName,
          guestPhone,
          guestEmail,
          notes,
          payDeposit,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not confirm reservation.");
        return;
      }
      setConfirmedRef(data.reservation.id.slice(-6).toUpperCase());
      setStep("CONFIRMED");
    } finally {
      setSubmitting(false);
    }
  }

  const activeFloor = floors.find((f) => f.id === activeFloorId) ?? floors[0];
  const depositTotal = depositPerGuest * partySize;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="aiyaara-container py-4 flex items-center justify-between">
          <div>
            <span className="text-[18px] font-semibold tracking-tight">Crispy Dosa</span>
            <span className="ml-2 type-label text-[var(--text-muted)]">
              Table Reservations · powered by aiyaara
            </span>
          </div>
          <Link
            href={`/order/${slug}`}
            className="type-label text-[var(--accent-text)] hover:underline"
          >
            Order online instead
          </Link>
        </div>
      </header>

      <main className="aiyaara-container py-8 space-y-6">
        {step === "CONFIRMED" ? (
          <Surface className="max-w-lg mx-auto p-8 text-center space-y-4">
            <CheckCircle2 className="h-10 w-10 text-[var(--accent)] mx-auto" strokeWidth={1.75} />
            <h1 className="type-h1">Table reserved</h1>
            <p className="type-body text-[var(--text-secondary)]">
              Booking reference <strong>#{confirmedRef}</strong> for{" "}
              <strong>{partySize} guests</strong> on{" "}
              <strong>{date} at {time}</strong> (Table {selectedTable?.number}).
            </p>
            {depositTotal > 0 && (
              <Badge variant="success">Deposit £{depositTotal.toFixed(2)} paid</Badge>
            )}
            <div className="pt-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setStep("SELECT");
                  setSelectedTable(null);
                  setHoldToken(null);
                  loadAvailability();
                }}
              >
                Book another table
              </Button>
            </div>
          </Surface>
        ) : step === "DETAILS" && selectedTable ? (
          <Surface className="max-w-lg mx-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h1 className="type-h1">Confirm your table</h1>
              <Badge variant="accent" className="gap-1">
                <Clock className="h-3 w-3" /> Held 5 mins
              </Badge>
            </div>
            <p className="text-[14px] text-[var(--text-secondary)]">
              Table <strong>{selectedTable.number}</strong> ({selectedTable.capacity} seats) ·{" "}
              {date} at {time} · {partySize} guests
            </p>

            {error && (
              <div className="rounded-[var(--radius-sm)] border border-[#fecaca] bg-[var(--status-danger-bg)] px-3 py-2 text-[13px] text-[var(--status-danger-text)]">
                {error}
              </div>
            )}

            <form onSubmit={confirmBooking} className="space-y-4">
              <div>
                <Label htmlFor="bk-name">Full name</Label>
                <Input
                  id="bk-name"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="bk-phone">Mobile number</Label>
                  <Input
                    id="bk-phone"
                    required
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="+44 7700 900123"
                  />
                </div>
                <div>
                  <Label htmlFor="bk-email">Email</Label>
                  <Input
                    id="bk-email"
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="bk-notes">Allergies or occasion</Label>
                <Input
                  id="bk-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Nut allergy, window preferred"
                />
              </div>

              {depositTotal > 0 && (
                <div className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 flex items-center justify-between">
                  <div>
                    <p className="text-[13.5px] font-medium">
                      Group deposit (£10/guest for 4+ covers)
                    </p>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      Redeemable against your final bill
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-[13px] font-medium">
                    <input
                      type="checkbox"
                      checked={payDeposit}
                      onChange={(e) => setPayDeposit(e.target.checked)}
                    />
                    Pay £{depositTotal.toFixed(2)}
                  </label>
                </div>
              )}

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setStep("SELECT")}
                >
                  Change table
                </Button>
                <Button type="submit" className="flex-1" disabled={submitting}>
                  {submitting ? "Confirming..." : "Confirm reservation"}
                </Button>
              </div>
            </form>
          </Surface>
        ) : (
          <>
            <div className="space-y-1">
              <h1 className="type-h1">Select your table</h1>
              <p className="type-body text-[var(--text-secondary)]">
                Choose your date, time, and party size to see live table availability.
              </p>
            </div>

            {error && (
              <div className="rounded-[var(--radius-sm)] border border-[#fecaca] bg-[var(--status-danger-bg)] px-3 py-2 text-[13px] text-[var(--status-danger-text)]">
                {error}
              </div>
            )}

            <Surface className="p-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <Label htmlFor="sel-loc">Location</Label>
                <Select
                  id="sel-loc"
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                >
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="sel-date">Date</Label>
                <Input
                  id="sel-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="sel-time">Time</Label>
                <Select
                  id="sel-time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                >
                  {["12:00", "13:00", "14:00", "18:00", "19:00", "19:30", "20:00", "21:00"].map(
                    (t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    )
                  )}
                </Select>
              </div>
              <div>
                <Label htmlFor="sel-party">Party size</Label>
                <Select
                  id="sel-party"
                  value={partySize}
                  onChange={(e) => setPartySize(Number(e.target.value))}
                >
                  {[1, 2, 3, 4, 5, 6, 8].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? "guest" : "guests"}
                    </option>
                  ))}
                </Select>
              </div>
            </Surface>

            {/* Cinema-style floor map */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                {floors.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setActiveFloorId(f.id)}
                    className={`rounded-[var(--radius-sm)] border px-3 py-1.5 text-[13px] font-medium cursor-pointer ${
                      activeFloor?.id === f.id
                        ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {f.name}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-4 text-[12px] text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-xs border border-[var(--accent)] bg-[var(--accent-subtle)]" />
                  Available
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-xs border border-[var(--border-default)] bg-[var(--bg-muted)]" />
                  Unavailable / Too small
                </span>
              </div>
            </div>

            <Surface className="p-4 overflow-x-auto">
              <div className="relative h-[380px] min-w-[640px] rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)] bg-[var(--bg-canvas)]">
                {activeFloor?.tables.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    disabled={!t.isAvailableForSlot}
                    onClick={() => holdTable(t)}
                    style={{
                      left: t.posX,
                      top: t.posY,
                      width: t.width,
                      height: t.height,
                      transform: `rotate(${t.rotation}deg)`,
                    }}
                    className={`absolute flex flex-col items-center justify-center border text-center transition-all ${
                      t.shape === "ROUND" ? "rounded-full" : "rounded-[var(--radius-md)]"
                    } ${
                      t.isAvailableForSlot
                        ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent-text)] hover:scale-[1.03] cursor-pointer"
                        : "border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[var(--text-muted)] opacity-60 cursor-not-allowed"
                    }`}
                  >
                    <span className="text-[13px] font-semibold">{t.number}</span>
                    <span className="text-[11px]">{t.capacity} seats</span>
                  </button>
                ))}
              </div>
            </Surface>
          </>
        )}
      </main>
    </div>
  );
}
