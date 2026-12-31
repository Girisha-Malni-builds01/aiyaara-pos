"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Surface } from "@/components/ui/badge";

interface RestaurantProfile {
  name: string;
  restaurantType: string;
  email: string;
  phone: string;
  addressLine1: string;
  city: string;
  postcode: string;
  vatEnabled: boolean;
  vatNumber: string | null;
  vatRate: number;
}

export default function SettingsProfilePage() {
  const [form, setForm] = useState<RestaurantProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => setForm(d.restaurant ?? null));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setSavedMsg("");
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) setSavedMsg("Restaurant profile updated.");
    setSaving(false);
  }

  if (!form) {
    return (
      <div className="space-y-6">
        <PageHeader title="Restaurant Profile" />
        <Surface className="p-8 text-center text-[var(--text-muted)]">
          Loading profile...
        </Surface>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Restaurant Profile"
        description="Organisation-wide brand, contact, and UK VAT registration details."
      />

      {savedMsg && (
        <div className="rounded-[var(--radius-md)] border border-[var(--accent-border)] bg-[var(--accent-subtle)] px-4 py-2.5 text-[13.5px] font-medium text-[var(--accent-text)]">
          {savedMsg}
        </div>
      )}

      <Surface className="p-6 max-w-2xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="prof-name">Restaurant name</Label>
              <Input
                id="prof-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="prof-type">Cuisine / type</Label>
              <Input
                id="prof-type"
                value={form.restaurantType}
                onChange={(e) =>
                  setForm({ ...form, restaurantType: e.target.value })
                }
              />
            </div>
            <div>
              <Label htmlFor="prof-email">Contact email</Label>
              <Input
                id="prof-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="prof-phone">Phone</Label>
              <Input
                id="prof-phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="prof-addr">Address</Label>
            <Input
              id="prof-addr"
              value={form.addressLine1}
              onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="prof-city">City</Label>
              <Input
                id="prof-city"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="prof-post">Postcode</Label>
              <Input
                id="prof-post"
                value={form.postcode}
                onChange={(e) => setForm({ ...form, postcode: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="prof-vat">UK VAT Number</Label>
              <Input
                id="prof-vat"
                value={form.vatNumber ?? ""}
                onChange={(e) => setForm({ ...form, vatNumber: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="prof-rate">VAT Rate (%)</Label>
              <Input
                id="prof-rate"
                type="number"
                step="0.5"
                value={form.vatRate}
                onChange={(e) =>
                  setForm({ ...form, vatRate: Number(e.target.value) })
                }
              />
            </div>
          </div>

          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </Button>
        </form>
      </Surface>
    </div>
  );
}
