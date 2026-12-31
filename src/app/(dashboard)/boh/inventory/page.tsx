"use client";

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
import { formatGBP, formatDateTimeUK } from "@/lib/utils";
import { enqueueOfflineWrite } from "@/lib/db/dexie";

interface Ingredient {
  id: string;
  name: string;
  unit: string;
  currentStock: number;
  parLevel: number;
  reorderPoint: number;
  costPerUnit: number;
  category: string;
  supplier: { name: string } | null;
}

interface Movement {
  id: string;
  type: string;
  quantity: number;
  reason: string | null;
  createdAt: string;
  ingredient: { name: string; unit: string };
}

export default function InventoryPage() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [open, setOpen] = useState(false);
  const [ingredientId, setIngredientId] = useState("");
  const [type, setType] = useState<"RESTOCK" | "USAGE" | "WASTE" | "ADJUSTMENT">("RESTOCK");
  const [quantity, setQuantity] = useState("10");
  const [reason, setReason] = useState("");

  async function load() {
    const res = await fetch("/api/inventory");
    if (res.ok) {
      const data = await res.json();
      setIngredients(data.ingredients ?? []);
      setMovements(data.movements ?? []);
      if (!ingredientId && data.ingredients?.[0]?.id) {
        setIngredientId(data.ingredients[0].id);
      }
    }
  }

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void load();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  async function handleMovement(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      ingredientId,
      type,
      quantity: Number(quantity),
      reason: reason || undefined,
    };

    if (!navigator.onLine) {
      await enqueueOfflineWrite("OFFLINE_INVENTORY_MOVEMENT", payload);
      setOpen(false);
      setReason("");
      return;
    }

    const res = await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setOpen(false);
      setReason("");
      load();
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory"
        description="Live ingredient stock, automatic recipe deductions, and append-only movement ledger."
        primaryAction={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>Log stock movement</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Record stock movement</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleMovement} className="space-y-4">
                <div>
                  <Label htmlFor="ing-select">Ingredient</Label>
                  <Select
                    id="ing-select"
                    value={ingredientId}
                    onChange={(e) => setIngredientId(e.target.value)}
                  >
                    {ingredients.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.currentStock} {i.unit})
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="mov-type">Type</Label>
                    <Select
                      id="mov-type"
                      value={type}
                      onChange={(e) => setType(e.target.value as typeof type)}
                    >
                      <option value="RESTOCK">Restock (+)</option>
                      <option value="USAGE">Usage (-)</option>
                      <option value="WASTE">Waste (-)</option>
                      <option value="ADJUSTMENT">Adjustment (+)</option>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="mov-qty">Quantity</Label>
                    <Input
                      id="mov-qty"
                      type="number"
                      step="0.1"
                      required
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="mov-reason">Reason</Label>
                  <Input
                    id="mov-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Morning delivery"
                  />
                </div>
                <Button type="submit" className="w-full">
                  Save movement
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
              <TableHead>Ingredient</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>On Hand</TableHead>
              <TableHead>Par / Reorder</TableHead>
              <TableHead>Unit Cost</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ingredients.map((ing) => {
              const isLow = ing.currentStock <= ing.reorderPoint;
              return (
                <TableRow key={ing.id}>
                  <TableCell className="font-medium">{ing.name}</TableCell>
                  <TableCell className="text-[var(--text-secondary)]">{ing.category}</TableCell>
                  <TableCell className="text-[var(--text-secondary)]">
                    {ing.supplier?.name ?? "—"}
                  </TableCell>
                  <TableCell className="font-medium tabular-nums">
                    {ing.currentStock} {ing.unit}
                  </TableCell>
                  <TableCell className="tabular-nums text-[var(--text-secondary)]">
                    {ing.parLevel} / {ing.reorderPoint} {ing.unit}
                  </TableCell>
                  <TableCell className="tabular-nums">{formatGBP(ing.costPerUnit)}</TableCell>
                  <TableCell>
                    <Badge variant={isLow ? "warning" : "success"}>
                      {isLow ? "Reorder" : "Healthy"}
                    </Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Surface>

      <Surface className="p-5 space-y-3">
        <h2 className="type-h2">Recent stock ledger (append-only)</h2>
        <div className="divide-y divide-[var(--border-subtle)] text-[13.5px]">
          {movements.slice(0, 12).map((m) => (
            <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
              <div>
                <p className="font-medium">
                  {m.ingredient.name} ·{" "}
                  <span className="text-[var(--text-secondary)]">{m.type}</span>
                </p>
                <p className="text-[12px] text-[var(--text-muted)]">
                  {m.reason ?? "Manual entry"} · {formatDateTimeUK(m.createdAt)}
                </p>
              </div>
              <Badge variant={m.quantity < 0 ? "warning" : "success"} className="tabular-nums">
                {m.quantity > 0 ? `+${m.quantity}` : m.quantity} {m.ingredient.unit}
              </Badge>
            </div>
          ))}
        </div>
      </Surface>
    </div>
  );
}
