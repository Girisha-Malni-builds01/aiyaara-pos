"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader, Select } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge, Surface } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTimeUK } from "@/lib/utils";

interface Reservation {
  id: string;
  guestName: string;
  guestPhone: string;
  partySize: number;
  reservedAt: string;
  status: string;
  notes: string | null;
  table: { id: string; number: string } | null;
}

export default function ReservationsPage() {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [open, setOpen] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [partySize, setPartySize] = useState("2");
  const [reservedAt, setReservedAt] = useState(() =>
    new Date(Date.now() + 3600000).toISOString().slice(0, 16)
  );
  const [notes, setNotes] = useState("");

  async function load() {
    const res = await fetch("/api/reservations");
    if (res.ok) {
      const data = await res.json();
      setReservations(data.reservations ?? []);
    }
  }

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void load();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/reservations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        guestName,
        guestPhone,
        partySize: Number(partySize),
        reservedAt: new Date(reservedAt).toISOString(),
        notes,
      }),
    });
    if (res.ok) {
      setOpen(false);
      setGuestName("");
      setGuestPhone("");
      setNotes("");
      load();
    }
  }

  async function updateStatus(id: string, status: string) {
    const res = await fetch("/api/reservations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) load();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reservations"
        description="Manage guest bookings, party sizes, and seating status. Offline bookings are marked provisional until synced."
        secondaryActions={
          <Button asChild variant="secondary">
            <Link href="/book/crispy-dosa" target="_blank">
              Guest booking flow
            </Link>
          </Button>
        }
        primaryAction={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>New reservation</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create reservation</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <Label htmlFor="res-name">Guest name</Label>
                  <Input
                    id="res-name"
                    required
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="res-phone">Phone</Label>
                    <Input
                      id="res-phone"
                      required
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      placeholder="+44 7700 900123"
                    />
                  </div>
                  <div>
                    <Label htmlFor="res-size">Party size</Label>
                    <Select
                      id="res-size"
                      value={partySize}
                      onChange={(e) => setPartySize(e.target.value)}
                    >
                      {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                        <option key={n} value={n}>
                          {n} guests
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
                <div>
                  <Label htmlFor="res-time">Date &amp; time</Label>
                  <Input
                    id="res-time"
                    type="datetime-local"
                    required
                    value={reservedAt}
                    onChange={(e) => setReservedAt(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="res-notes">Dietary / special notes</Label>
                  <Input
                    id="res-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full">
                  Confirm booking
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <Surface>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Guest</TableHead>
              <TableHead>Time</TableHead>
              <TableHead>Covers</TableHead>
              <TableHead>Table</TableHead>
              <TableHead>Notes</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reservations.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <p className="font-medium">{r.guestName}</p>
                  <p className="text-[12px] text-[var(--text-muted)]">{r.guestPhone}</p>
                </TableCell>
                <TableCell>{formatDateTimeUK(r.reservedAt)}</TableCell>
                <TableCell className="tabular-nums">{r.partySize}</TableCell>
                <TableCell>{r.table ? r.table.number : "Unassigned"}</TableCell>
                <TableCell className="text-[13px] text-[var(--text-secondary)]">
                  {r.notes ?? "—"}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={
                      r.status === "CONFIRMED"
                        ? "accent"
                        : r.status === "SEATED"
                          ? "success"
                          : "neutral"
                    }
                  >
                    {r.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right space-x-2">
                  {r.status === "CONFIRMED" && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => updateStatus(r.id, "SEATED")}
                    >
                      Seat
                    </Button>
                  )}
                  {r.status === "SEATED" && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => updateStatus(r.id, "COMPLETED")}
                    >
                      Complete
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Surface>
    </div>
  );
}
