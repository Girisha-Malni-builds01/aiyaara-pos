"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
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
import { formatGBP, formatDateTimeUK } from "@/lib/utils";

interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  dietaryNotes: string | null;
  birthday: string | null;
  marketingConsent: boolean;
  referralCode: string | null;
  loyaltyPoints: number;
  loyaltyTier: string;
  totalVisits: number;
  totalSpent: number;
  orders: Array<{ id: string; orderNumber: string; total: number; status: string; createdAt: string }>;
  reservations: Array<{ id: string; partySize: number; reservedAt: string; status: string }>;
  loyaltyVouchers: Array<{ id: string; code: string; title: string; isRedeemed: boolean }>;
  referralsSent: Array<{ id: string; referredName: string; bonusPoints: number }>;
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [dietaryNotes, setDietaryNotes] = useState("");
  const [birthday, setBirthday] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);

  async function load() {
    const res = await fetch("/api/customers");
    if (res.ok) {
      const data = await res.json();
      const list: Customer[] = data.customers ?? [];
      setCustomers(list);
      if (list[0] && !selected) setSelected(list[0]);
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
    const res = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        phone,
        dietaryNotes,
        birthday: birthday || null,
        marketingConsent,
      }),
    });
    if (res.ok) {
      setOpen(false);
      setName("");
      setEmail("");
      setPhone("");
      setDietaryNotes("");
      setBirthday("");
      setMarketingConsent(false);
      load();
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Guest profiles, order & reservation history, dietary preferences, and UK GDPR consent."
        primaryAction={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>Add customer</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>New guest profile</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <Label htmlFor="cust-name">Full name</Label>
                  <Input id="cust-name" required value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="cust-email">Email</Label>
                    <Input id="cust-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="cust-phone">Phone</Label>
                    <Input id="cust-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="cust-bday">Birthday (optional)</Label>
                    <Input id="cust-bday" type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="cust-diet">Dietary notes</Label>
                    <Input id="cust-diet" value={dietaryNotes} onChange={(e) => setDietaryNotes(e.target.value)} />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={marketingConsent}
                    onChange={(e) => setMarketingConsent(e.target.checked)}
                  />
                  Guest opted in to UK GDPR marketing &amp; birthday offers
                </label>
                <Button type="submit" className="w-full">
                  Save guest
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Surface className="lg:col-span-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Guest</TableHead>
                <TableHead>Visits</TableHead>
                <TableHead>Total Spent</TableHead>
                <TableHead>Loyalty</TableHead>
                <TableHead>GDPR</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map((c) => (
                <TableRow
                  key={c.id}
                  onClick={() => setSelected(c)}
                  className={`cursor-pointer ${
                    selected?.id === c.id ? "bg-[var(--accent-subtle)]/50" : ""
                  }`}
                >
                  <TableCell>
                    <p className="font-medium">{c.name}</p>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      {c.email || c.phone || "—"}
                    </p>
                  </TableCell>
                  <TableCell className="tabular-nums">{c.totalVisits}</TableCell>
                  <TableCell className="tabular-nums font-medium">{formatGBP(c.totalSpent)}</TableCell>
                  <TableCell>
                    <Badge variant="accent">
                      {c.loyaltyTier} · {c.loyaltyPoints} pts
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={c.marketingConsent ? "success" : "neutral"}>
                      {c.marketingConsent ? "Opted in" : "Essential only"}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Surface>

        <Surface className="p-5 space-y-4 h-fit">
          {selected ? (
            <>
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="type-h2">{selected.name}</h2>
                  <p className="text-[12.5px] text-[var(--text-muted)]">
                    {selected.email ?? "No email"} · {selected.phone ?? "No phone"}
                  </p>
                </div>
                <Badge variant="accent">{selected.loyaltyTier}</Badge>
              </div>

              <div className="grid grid-cols-2 gap-3 border-y border-[var(--border-subtle)] py-3 text-[13px]">
                <div>
                  <p className="text-[var(--text-muted)]">Dietary preference</p>
                  <p className="font-medium">{selected.dietaryNotes ?? "None"}</p>
                </div>
                <div>
                  <p className="text-[var(--text-muted)]">Referral code</p>
                  <p className="font-medium">{selected.referralCode ?? "—"}</p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="type-label text-[var(--text-muted)]">Recent orders</p>
                {selected.orders.length === 0 ? (
                  <p className="text-[12.5px] text-[var(--text-muted)]">No orders recorded.</p>
                ) : (
                  <ul className="space-y-1.5 text-[13px]">
                    {selected.orders.map((o) => (
                      <li key={o.id} className="flex justify-between">
                        <span>{o.orderNumber}</span>
                        <span className="tabular-nums font-medium">{formatGBP(o.total)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-2">
                <p className="type-label text-[var(--text-muted)]">Reservations</p>
                {selected.reservations.length === 0 ? (
                  <p className="text-[12.5px] text-[var(--text-muted)]">No reservations.</p>
                ) : (
                  <ul className="space-y-1.5 text-[13px]">
                    {selected.reservations.map((r) => (
                      <li key={r.id} className="flex justify-between">
                        <span>{formatDateTimeUK(r.reservedAt)} ({r.partySize}p)</span>
                        <Badge variant="neutral">{r.status}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-2">
                <p className="type-label text-[var(--text-muted)]">
                  Vouchers ({selected.loyaltyVouchers.length}) &amp; Referrals ({selected.referralsSent.length})
                </p>
                {selected.loyaltyVouchers.map((v) => (
                  <div key={v.id} className="flex justify-between text-[12.5px]">
                    <span>{v.title}</span>
                    <Badge variant="success">{v.code}</Badge>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-[13px] text-[var(--text-muted)]">
              Select a guest row to view full profile.
            </p>
          )}
        </Surface>
      </div>
    </div>
  );
}
