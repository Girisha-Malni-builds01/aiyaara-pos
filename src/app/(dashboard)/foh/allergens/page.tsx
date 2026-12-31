"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge, Surface } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTimeUK } from "@/lib/utils";

interface MenuItemAllergen {
  id: string;
  crossContamination: boolean;
  allergen: { id: string; code: string; name: string };
}

interface MenuItemRow {
  id: string;
  name: string;
  allergenVerified: boolean;
  allergenVerifiedBy: string | null;
  allergenVerifiedAt: string | null;
  category: { name: string };
  allergens: MenuItemAllergen[];
  recipes: Array<{
    ingredients: Array<{
      ingredient: { name: string; allergenCodes: string[] };
    }>;
  }>;
}

interface Allergen {
  id: string;
  code: string;
  name: string;
}

interface AuditEntry {
  id: string;
  action: string;
  metadata: { itemName?: string } | null;
  createdAt: string;
  user: { name: string } | null;
}

export default function AllergensPage() {
  const [items, setItems] = useState<MenuItemRow[]>([]);
  const [allergens, setAllergens] = useState<Allergen[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [selectedCode, setSelectedCode] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/allergens");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
      setAllergens(data.allergens ?? []);
      setAuditLogs(data.auditLogs ?? []);
    }
  }

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void load();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  async function verifyItem(menuItemId: string) {
    setBusyId(menuItemId);
    await fetch("/api/allergens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "VERIFY", menuItemId }),
    });
    await load();
    setBusyId(null);
  }

  async function toggleAllergen(menuItemId: string, allergenId: string) {
    setBusyId(menuItemId);
    await fetch("/api/allergens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TOGGLE", menuItemId, allergenId }),
    });
    await load();
    setBusyId(null);
  }

  const filtered = items.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (selectedCode === "ALL") return true;
    return !item.allergens.some((a) => a.allergen.code === selectedCode);
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Allergen Management"
        description="UK 14-allergen matrix with recipe inheritance, manual verification, and audit trail."
      />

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
            onClick={() => setSelectedCode("ALL")}
            className={`rounded-[var(--radius-sm)] border px-2.5 py-1 text-[12px] font-medium cursor-pointer ${
              selectedCode === "ALL"
                ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            }`}
          >
            All dishes ({items.length})
          </button>
          {allergens.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setSelectedCode(a.code)}
              className={`rounded-[var(--radius-sm)] border px-2 py-1 text-[11.5px] font-medium cursor-pointer ${
                selectedCode === a.code
                  ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              }`}
            >
              No {a.code}
            </button>
          ))}
        </div>
      </div>

      <Surface>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Dish</TableHead>
              <TableHead>Declared &amp; Recipe Allergens</TableHead>
              <TableHead>Verification</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <p className="font-medium">{item.name}</p>
                  <p className="text-[12px] text-[var(--text-muted)]">{item.category.name}</p>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1.5">
                    {item.allergens.length === 0 ? (
                      <span className="text-[12px] text-[var(--text-muted)]">None declared</span>
                    ) : (
                      item.allergens.map((a) => (
                        <button
                          key={a.allergen.id}
                          type="button"
                          title="Click to toggle allergen"
                          onClick={() => toggleAllergen(item.id, a.allergen.id)}
                          className="cursor-pointer"
                        >
                          <Badge variant="warning">
                            {a.allergen.code}
                            {a.crossContamination ? " (May contain)" : ""}
                          </Badge>
                        </button>
                      ))
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  {item.allergenVerified ? (
                    <Badge variant="success" className="gap-1">
                      <ShieldCheck className="h-3 w-3" /> Verified by {item.allergenVerifiedBy}
                    </Badge>
                  ) : (
                    <Badge variant="danger">Unverified</Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {!item.allergenVerified && (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busyId === item.id}
                      onClick={() => verifyItem(item.id)}
                    >
                      Verify declaration
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Surface>

      {auditLogs.length > 0 && (
        <Surface className="p-5 space-y-3">
          <h2 className="type-h2">Allergen audit trail</h2>
          <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
            {auditLogs.slice(0, 8).map((log) => (
              <div key={log.id} className="py-2 flex items-center justify-between">
                <span>
                  <strong>{log.action}</strong> · {log.metadata?.itemName ?? "Dish"} by{" "}
                  {log.user?.name ?? "User"}
                </span>
                <span className="text-[var(--text-muted)]">
                  {formatDateTimeUK(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </Surface>
      )}
    </div>
  );
}
