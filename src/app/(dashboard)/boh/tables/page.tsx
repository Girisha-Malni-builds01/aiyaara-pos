"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { Badge, Surface } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface TableItem {
  id: string;
  number: string;
  capacity: number;
  status: "AVAILABLE" | "OCCUPIED" | "RESERVED" | "CLEANING";
  mergedGroupId: string | null;
}

interface Floor {
  id: string;
  name: string;
  tables: TableItem[];
}

const STATUSES: TableItem["status"][] = [
  "AVAILABLE",
  "OCCUPIED",
  "RESERVED",
  "CLEANING",
];

export default function TablesPage() {
  const [floors, setFloors] = useState<Floor[]>([]);

  async function load() {
    const res = await fetch("/api/tables");
    if (res.ok) {
      const data = await res.json();
      setFloors(data.floors ?? []);
    }
  }

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void load();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  async function setStatus(tableId: string, status: TableItem["status"]) {
    const res = await fetch(`/api/tables/${tableId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) load();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tables"
        description="Live table states, capacities, and merged groups across dining areas."
        primaryAction={
          <Button asChild variant="secondary">
            <Link href="/engagement/floor-plan">Edit floor plan</Link>
          </Button>
        }
      />

      {floors.map((floor) => (
        <div key={floor.id} className="space-y-3">
          <h2 className="type-h2">{floor.name}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {floor.tables.map((t) => (
              <Surface key={t.id} className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-[15px]">{t.number}</p>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      {t.capacity} covers
                      {t.mergedGroupId ? ` · Merged (${t.mergedGroupId})` : ""}
                    </p>
                  </div>
                  <Badge
                    variant={
                      t.status === "AVAILABLE"
                        ? "success"
                        : t.status === "OCCUPIED"
                          ? "accent"
                          : t.status === "RESERVED"
                            ? "warning"
                            : "neutral"
                    }
                  >
                    {t.status}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {STATUSES.map((st) => (
                    <Button
                      key={st}
                      size="sm"
                      variant={t.status === st ? "primary" : "secondary"}
                      onClick={() => setStatus(t.id, st)}
                      className="text-[11px] h-7 px-2"
                    >
                      {st}
                    </Button>
                  ))}
                </div>
              </Surface>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
