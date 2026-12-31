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

interface MenuItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  costPrice: number;
  station: string;
  isVegan: boolean;
  isAvailable: boolean;
  category: { id: string; name: string };
}

export default function MenuManagementPage() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [open, setOpen] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [price, setPrice] = useState("9.95");
  const [costPrice, setCostPrice] = useState("2.10");

  async function load() {
    const res = await fetch("/api/menu");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
      setCategories(data.categories ?? []);
      if (!categoryId && data.categories?.[0]?.id) {
        setCategoryId(data.categories[0].id);
      }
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
    const res = await fetch("/api/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        description,
        categoryId,
        price: Number(price),
        costPrice: Number(costPrice),
      }),
    });
    if (res.ok) {
      setName("");
      setDescription("");
      setOpen(false);
      load();
    }
  }

  async function toggleAvail(item: MenuItem) {
    await fetch(`/api/menu/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAvailable: !item.isAvailable }),
    });
    load();
  }

  async function removeItem(id: string) {
    await fetch(`/api/menu/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Menu Management"
        description="Dishes, descriptions, location pricing, food cost, and availability."
        primaryAction={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>Add dish</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add menu item</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <Label htmlFor="dish-name">Dish name</Label>
                  <Input
                    id="dish-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rava Masala Dosa"
                  />
                </div>
                <div>
                  <Label htmlFor="dish-desc">Description</Label>
                  <Input
                    id="dish-desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Short description for POS & online menu"
                  />
                </div>
                <div>
                  <Label htmlFor="dish-cat">Category</Label>
                  <Select
                    id="dish-cat"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="dish-price">Selling price (£)</Label>
                    <Input
                      id="dish-price"
                      type="number"
                      step="0.01"
                      required
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="dish-cost">Food cost (£)</Label>
                    <Input
                      id="dish-cost"
                      type="number"
                      step="0.01"
                      required
                      value={costPrice}
                      onChange={(e) => setCostPrice(e.target.value)}
                    />
                  </div>
                </div>
                <Button type="submit" className="w-full">
                  Save dish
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
              <TableHead>Dish</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Cost</TableHead>
              <TableHead>Margin</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => {
              const margin =
                item.price > 0
                  ? Math.round(((item.price - item.costPrice) / item.price) * 100)
                  : 0;
              return (
                <TableRow key={item.id}>
                  <TableCell>
                    <p className="font-medium">{item.name}</p>
                    {item.description && (
                      <p className="text-[12px] text-[var(--text-muted)] truncate max-w-xs">
                        {item.description}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="text-[var(--text-secondary)]">
                    {item.category.name}
                  </TableCell>
                  <TableCell className="tabular-nums">{formatGBP(item.price)}</TableCell>
                  <TableCell className="tabular-nums text-[var(--text-secondary)]">
                    {formatGBP(item.costPrice)}
                  </TableCell>
                  <TableCell className="tabular-nums">{margin}%</TableCell>
                  <TableCell>
                    <Badge variant={item.isAvailable ? "success" : "danger"}>
                      {item.isAvailable ? "Available" : "86'd"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right space-x-2">
                    <Button size="sm" variant="secondary" onClick={() => toggleAvail(item)}>
                      {item.isAvailable ? "86" : "Restore"}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => removeItem(item.id)}>
                      Delete
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Surface>
    </div>
  );
}
