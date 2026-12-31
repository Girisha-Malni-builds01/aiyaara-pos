"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge, Surface } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatGBP } from "@/lib/utils";

interface MenuItemRow {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
  unavailableUntil: string | null;
  category: { name: string };
}

interface IngredientRow {
  id: string;
  name: string;
  currentStock: number;
  unit: string;
  isAvailable: boolean;
  recipeIngredients: Array<{
    recipe: { menuItem: { id: string; name: string } };
  }>;
}

export default function AvailabilityPage() {
  const [items, setItems] = useState<MenuItemRow[]>([]);
  const [ingredients, setIngredients] = useState<IngredientRow[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/availability");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
      setIngredients(data.ingredients ?? []);
    }
  }

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void load();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  async function toggleItem(item: MenuItemRow, tempHours?: number) {
    setSavingId(item.id);
    const unavailableUntil =
      item.isAvailable && tempHours
        ? new Date(new Date().getTime() + tempHours * 3600000).toISOString()
        : null;
    await fetch("/api/availability", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "MENU_ITEM",
        id: item.id,
        isAvailable: !item.isAvailable,
        unavailableUntil,
      }),
    });
    await load();
    setSavingId(null);
  }

  async function toggleIngredient(ing: IngredientRow) {
    setSavingId(ing.id);
    await fetch("/api/availability", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "INGREDIENT",
        id: ing.id,
        isAvailable: !ing.isAvailable,
      }),
    });
    await load();
    setSavingId(null);
  }

  const unavailableCount = items.filter((i) => !i.isAvailable).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Menu Availability / 86 Management"
        description={`Propagates immediately to POS and Online Ordering. ${unavailableCount} dish(es) currently 86'd.`}
      />

      <div className="space-y-3">
        <h2 className="type-h2">Dishes</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Surface key={item.id} className="p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-[14px]">{item.name}</p>
                <p className="text-[12px] text-[var(--text-muted)]">
                  {item.category.name} · {formatGBP(item.price)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Badge variant={item.isAvailable ? "success" : "danger"}>
                  {item.isAvailable ? "In Stock" : "86'd"}
                </Badge>
                {item.isAvailable ? (
                  <>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={savingId === item.id}
                      onClick={() => toggleItem(item, 2)}
                    >
                      86 (2h)
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={savingId === item.id}
                      onClick={() => toggleItem(item)}
                    >
                      86
                    </Button>
                  </>
                ) : (
                  <Button
                    size="sm"
                    disabled={savingId === item.id}
                    onClick={() => toggleItem(item)}
                  >
                    Restore
                  </Button>
                )}
              </div>
            </Surface>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="type-h2">Ingredients &amp; affected dishes</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ingredients.map((ing) => {
            const affected = ing.recipeIngredients.map((ri) => ri.recipe.menuItem.name);
            return (
              <Surface key={ing.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-[14px]">{ing.name}</p>
                  <p className="text-[12px] text-[var(--text-muted)]">
                    Stock: {ing.currentStock} {ing.unit}
                    {affected.length > 0 ? ` · Affects: ${affected.join(", ")}` : ""}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={ing.isAvailable ? "secondary" : "primary"}
                  disabled={savingId === ing.id}
                  onClick={() => toggleIngredient(ing)}
                >
                  {ing.isAvailable ? "Mark 86" : "Restore"}
                </Button>
              </Surface>
            );
          })}
        </div>
      </div>
    </div>
  );
}
