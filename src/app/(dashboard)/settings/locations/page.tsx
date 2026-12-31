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

interface Location {
  id: string;
  name: string;
  code: string;
  addressLine1: string;
  city: string;
  postcode: string;
  phone: string;
  isPrimary: boolean;
  isActive: boolean;
}

export default function LocationsSettingsPage() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("London");
  const [postcode, setPostcode] = useState("");
  const [phone, setPhone] = useState("");

  async function load() {
    const res = await fetch("/api/locations");
    if (res.ok) {
      const data = await res.json();
      setLocations(data.locations ?? []);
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
    const res = await fetch("/api/locations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, code, addressLine1, city, postcode, phone }),
    });
    if (res.ok) {
      setOpen(false);
      setName("");
      setCode("");
      setAddressLine1("");
      setPostcode("");
      setPhone("");
      load();
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Locations"
        description="Manage restaurant sites under your organisation."
        primaryAction={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>Add location</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add restaurant location</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="loc-name">Location name</Label>
                    <Input
                      id="loc-name"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Crispy Dosa — Hounslow"
                    />
                  </div>
                  <div>
                    <Label htmlFor="loc-code">Site code</Label>
                    <Input
                      id="loc-code"
                      required
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="CD-HOUNSLOW"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="loc-addr">Address</Label>
                  <Input
                    id="loc-addr"
                    required
                    value={addressLine1}
                    onChange={(e) => setAddressLine1(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="loc-city">City</Label>
                    <Input
                      id="loc-city"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="loc-post">Postcode</Label>
                    <Input
                      id="loc-post"
                      required
                      value={postcode}
                      onChange={(e) => setPostcode(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="loc-phone">Phone</Label>
                  <Input
                    id="loc-phone"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full">
                  Create location
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {locations.map((loc) => (
          <Surface key={loc.id} className="p-5 space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="type-h2">{loc.name}</h2>
              <Badge variant={loc.isPrimary ? "accent" : "neutral"}>
                {loc.isPrimary ? "Primary" : loc.code}
              </Badge>
            </div>
            <p className="text-[13.5px] text-[var(--text-secondary)]">
              {loc.addressLine1}, {loc.city} {loc.postcode}
            </p>
            <p className="text-[12.5px] text-[var(--text-muted)]">{loc.phone}</p>
          </Surface>
        ))}
      </div>
    </div>
  );
}
