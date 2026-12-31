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
import { formatGBP } from "@/lib/utils";

interface Supplier {
  id: string;
  name: string;
  category: string;
  contactName: string | null;
  phone: string | null;
  leadTimeDays: number;
  isActive: boolean;
}

interface PurchaseOrder {
  id: string;
  poNumber: string;
  status: string;
  totalAmount: number;
  supplier: { name: string };
}

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [ingredients, setIngredients] = useState<Array<{ id: string; name: string; costPerUnit: number }>>([]);
  const [open, setOpen] = useState(false);

  const [supplierId, setSupplierId] = useState("");
  const [ingredientName, setIngredientName] = useState("");
  const [quantity, setQuantity] = useState("20");
  const [unitCost, setUnitCost] = useState("2.40");

  async function load() {
    const res = await fetch("/api/suppliers");
    if (res.ok) {
      const data = await res.json();
      setSuppliers(data.suppliers ?? []);
      setPurchaseOrders(data.purchaseOrders ?? []);
      setIngredients(data.ingredients ?? []);
      if (!supplierId && data.suppliers?.[0]?.id) setSupplierId(data.suppliers[0].id);
      if (!ingredientName && data.ingredients?.[0]?.name) {
        setIngredientName(data.ingredients[0].name);
      }
    }
  }

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void load();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  async function createPo(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CREATE_PO",
        supplierId,
        ingredientName,
        quantity: Number(quantity),
        unitCost: Number(unitCost),
      }),
    });
    if (res.ok) {
      setOpen(false);
      load();
    }
  }

  async function receivePo(poId: string) {
    const res = await fetch("/api/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "RECEIVE_PO", poId }),
    });
    if (res.ok) load();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Suppliers & Purchase Orders"
        description="Raise purchase orders and receive deliveries directly into inventory."
        primaryAction={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>New purchase order</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Raise purchase order</DialogTitle>
              </DialogHeader>
              <form onSubmit={createPo} className="space-y-4">
                <div>
                  <Label htmlFor="po-sup">Supplier</Label>
                  <Select
                    id="po-sup"
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="po-ing">Ingredient</Label>
                  <Select
                    id="po-ing"
                    value={ingredientName}
                    onChange={(e) => setIngredientName(e.target.value)}
                  >
                    {ingredients.map((i) => (
                      <option key={i.id} value={i.name}>
                        {i.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="po-qty">Quantity</Label>
                    <Input
                      id="po-qty"
                      type="number"
                      step="0.5"
                      required
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="po-cost">Unit cost (£)</Label>
                    <Input
                      id="po-cost"
                      type="number"
                      step="0.01"
                      required
                      value={unitCost}
                      onChange={(e) => setUnitCost(e.target.value)}
                    />
                  </div>
                </div>
                <Button type="submit" className="w-full">
                  Send purchase order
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
              <TableHead>Supplier</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Lead Time</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {suppliers.map((sup) => (
              <TableRow key={sup.id}>
                <TableCell className="font-medium">{sup.name}</TableCell>
                <TableCell className="text-[var(--text-secondary)]">{sup.category}</TableCell>
                <TableCell className="text-[13px] text-[var(--text-secondary)]">
                  {sup.contactName} · {sup.phone}
                </TableCell>
                <TableCell className="tabular-nums">{sup.leadTimeDays} days</TableCell>
                <TableCell>
                  <Badge variant={sup.isActive ? "success" : "neutral"}>
                    {sup.isActive ? "Active" : "Inactive"}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Surface>

      <div className="space-y-3">
        <h2 className="type-h2">Purchase orders</h2>
        <Surface>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>PO Number</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {purchaseOrders.map((po) => (
                <TableRow key={po.id}>
                  <TableCell className="font-medium">{po.poNumber}</TableCell>
                  <TableCell>{po.supplier.name}</TableCell>
                  <TableCell className="tabular-nums">{formatGBP(po.totalAmount)}</TableCell>
                  <TableCell>
                    <Badge variant={po.status === "RECEIVED" ? "success" : "accent"}>
                      {po.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {po.status === "ORDERED" && (
                      <Button size="sm" variant="secondary" onClick={() => receivePo(po.id)}>
                        Receive goods
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Surface>
      </div>
    </div>
  );
}
