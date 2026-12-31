"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { RotateCw, Maximize2, Link2, Unlink, Plus, Save, RotateCcw } from "lucide-react";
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

type TableShape = "ROUND" | "SQUARE" | "RECT" | "BOOTH" | "BAR";

interface FloorTable {
  id: string;
  floorId: string;
  number: string;
  name: string | null;
  capacity: number;
  status: "AVAILABLE" | "OCCUPIED" | "RESERVED" | "CLEANING";
  posX: number;
  posY: number;
  width: number;
  height: number;
  rotation: number;
  shape: TableShape;
  mergedGroupId: string | null;
}

interface Floor {
  id: string;
  name: string;
  tables: FloorTable[];
}

export default function FloorPlanEditorPage() {
  const [floors, setFloors] = useState<Floor[]>([]);
  const [activeFloorId, setActiveFloorId] = useState<string>("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [addFloorOpen, setAddFloorOpen] = useState(false);
  const [newFloorName, setNewFloorName] = useState("");
  const [addTableOpen, setAddTableOpen] = useState(false);
  const [newNum, setNewNum] = useState("");
  const [newCap, setNewCap] = useState("4");
  const [newShape, setNewShape] = useState<TableShape>("SQUARE");

  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  async function load() {
    const res = await fetch("/api/tables");
    if (res.ok) {
      const data = await res.json();
      const list: Floor[] = data.floors ?? [];
      setFloors(list);
      if (!activeFloorId && list[0]) {
        setActiveFloorId(list[0].id);
      }
    }
  }

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void load();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const activeFloor = floors.find((f) => f.id === activeFloorId) ?? floors[0];
  const selectedTable =
    selectedIds.length === 1 && activeFloor
      ? activeFloor.tables.find((t) => t.id === selectedIds[0]) ?? null
      : null;

  function updateTableLocal(id: string, patch: Partial<FloorTable>) {
    setFloors((prev) =>
      prev.map((f) => ({
        ...f,
        tables: f.tables.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }))
    );
  }

  function onPointerDown(e: React.PointerEvent, table: FloorTable) {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (e.shiftKey) {
      setSelectedIds((prev) =>
        prev.includes(table.id) ? prev.filter((x) => x !== table.id) : [...prev, table.id]
      );
    } else {
      setSelectedIds([table.id]);
    }
    dragRef.current = {
      id: table.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: table.posX,
      origY: table.posY,
    };
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const snappedX = Math.max(0, Math.min(760, Math.round((dragRef.current.origX + dx) / 10) * 10));
    const snappedY = Math.max(0, Math.min(420, Math.round((dragRef.current.origY + dy) / 10) * 10));
    updateTableLocal(dragRef.current.id, { posX: snappedX, posY: snappedY });
  }

  function onPointerUp() {
    dragRef.current = null;
  }

  function mergeSelected() {
    if (selectedIds.length < 2) return;
    const groupId = `GRP-${Date.now().toString(36).slice(-4).toUpperCase()}`;
    selectedIds.forEach((id) => updateTableLocal(id, { mergedGroupId: groupId }));
    setNotice(`Merged ${selectedIds.length} tables into ${groupId}. Click Save layout to persist.`);
  }

  function unmergeSelected() {
    selectedIds.forEach((id) => updateTableLocal(id, { mergedGroupId: null }));
    setNotice("Unmerged selected table(s). Click Save layout to persist.");
  }

  async function saveLayout() {
    if (!activeFloor) return;
    setSaving(true);
    setNotice("");
    try {
      const res = await fetch("/api/tables/layout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tables: activeFloor.tables.map((t) => ({
            id: t.id,
            posX: t.posX,
            posY: t.posY,
            width: t.width,
            height: t.height,
            rotation: t.rotation,
            shape: t.shape,
            capacity: t.capacity,
            mergedGroupId: t.mergedGroupId,
          })),
        }),
      });
      if (res.ok) {
        setNotice(`Saved ${activeFloor.name} layout to database.`);
      } else {
        setNotice("Unable to save layout (requires Manager or Owner permissions).");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleAddFloor(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/tables/layout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newFloorName }),
    });
    if (res.ok) {
      const data = await res.json();
      setNewFloorName("");
      setAddFloorOpen(false);
      await load();
      if (data.floor?.id) setActiveFloorId(data.floor.id);
    }
  }

  async function handleAddTable(e: React.FormEvent) {
    e.preventDefault();
    if (!activeFloor) return;
    const res = await fetch("/api/tables/layout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        newTable: {
          floorId: activeFloor.id,
          number: newNum,
          capacity: Number(newCap),
          shape: newShape,
        },
      }),
    });
    if (res.ok) {
      setNewNum("");
      setAddTableOpen(false);
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Visual Floor Plan"
        description="Drag to position, Shift+click to merge tables, rotate/resize, and save floor layouts."
        secondaryActions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary">
              <Link href="/book/crispy-dosa" target="_blank">
                Guest Booking View
              </Link>
            </Button>
            <Button variant="secondary" onClick={load}>
              <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
              Restore
            </Button>
          </div>
        }
        primaryAction={
          <Button onClick={saveLayout} disabled={saving}>
            <Save className="h-4 w-4" strokeWidth={1.75} />
            {saving ? "Saving..." : "Save layout"}
          </Button>
        }
      />

      {notice && (
        <div className="rounded-[var(--radius-md)] border border-[var(--accent-border)] bg-[var(--accent-subtle)] px-4 py-2.5 text-[13.5px] font-medium text-[var(--accent-text)]">
          {notice}
        </div>
      )}

      {/* Floor tabs + Add Floor / Table */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {floors.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setActiveFloorId(f.id);
                setSelectedIds([]);
              }}
              className={`rounded-[var(--radius-sm)] border px-3 py-1.5 text-[13px] font-medium cursor-pointer ${
                activeFloor?.id === f.id
                  ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              }`}
            >
              {f.name} ({f.tables.length})
            </button>
          ))}

          <Dialog open={addFloorOpen} onOpenChange={setAddFloorOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="ghost">
                <Plus className="h-4 w-4" /> Add area
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>New floor or dining area</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleAddFloor} className="space-y-4">
                <div>
                  <Label htmlFor="fl-name">Area name</Label>
                  <Input
                    id="fl-name"
                    required
                    value={newFloorName}
                    onChange={(e) => setNewFloorName(e.target.value)}
                    placeholder="e.g. Garden Courtyard"
                  />
                </div>
                <Button type="submit" className="w-full">
                  Create area
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.length >= 2 && (
            <Button size="sm" variant="secondary" onClick={mergeSelected}>
              <Link2 className="h-3.5 w-3.5" /> Merge ({selectedIds.length})
            </Button>
          )}
          {selectedIds.length >= 1 && (
            <Button size="sm" variant="secondary" onClick={unmergeSelected}>
              <Unlink className="h-3.5 w-3.5" /> Unmerge
            </Button>
          )}
          <Dialog open={addTableOpen} onOpenChange={setAddTableOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="secondary">
                <Plus className="h-3.5 w-3.5" /> Add seat / table
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add table, booth, or bar seat</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleAddTable} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="tb-num">Label</Label>
                    <Input
                      id="tb-num"
                      required
                      value={newNum}
                      onChange={(e) => setNewNum(e.target.value)}
                      placeholder="T7 / B2"
                    />
                  </div>
                  <div>
                    <Label htmlFor="tb-cap">Capacity</Label>
                    <Input
                      id="tb-cap"
                      type="number"
                      min={1}
                      max={20}
                      required
                      value={newCap}
                      onChange={(e) => setNewCap(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="tb-shape">Seating type</Label>
                  <Select
                    id="tb-shape"
                    value={newShape}
                    onChange={(e) => setNewShape(e.target.value as TableShape)}
                  >
                    <option value="SQUARE">Square Table</option>
                    <option value="ROUND">Round Table</option>
                    <option value="RECT">Rectangular Table</option>
                    <option value="BOOTH">Booth</option>
                    <option value="BAR">Bar Seating</option>
                  </Select>
                </div>
                <Button type="submit" className="w-full">
                  Add to floor
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Canvas + Inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <Surface className="lg:col-span-3 p-4 overflow-x-auto">
          <div
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onClick={() => setSelectedIds([])}
            className="relative h-[480px] min-w-[680px] rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)] bg-[var(--bg-canvas)] select-none"
            style={{
              backgroundImage:
                "radial-gradient(var(--border-default) 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
          >
            {activeFloor?.tables.map((t) => {
              const isSelected = selectedIds.includes(t.id);
              const isRound = t.shape === "ROUND";
              const isBooth = t.shape === "BOOTH";
              const isBar = t.shape === "BAR";

              return (
                <div
                  key={t.id}
                  onPointerDown={(e) => onPointerDown(e, t)}
                  style={{
                    left: t.posX,
                    top: t.posY,
                    width: t.width,
                    height: t.height,
                    transform: `rotate(${t.rotation}deg)`,
                  }}
                  className={`absolute flex flex-col items-center justify-center border text-center cursor-grab active:cursor-grabbing transition-shadow ${
                    isRound
                      ? "rounded-full"
                      : isBooth
                        ? "rounded-xl border-2"
                        : isBar
                          ? "rounded-sm"
                          : "rounded-[var(--radius-md)]"
                  } ${
                    isSelected
                      ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/30 bg-[var(--accent-subtle)]"
                      : t.status === "OCCUPIED"
                        ? "border-[var(--accent)] bg-[var(--bg-surface)]"
                        : t.status === "RESERVED"
                          ? "border-[#d97706] bg-[var(--status-warning-bg)]"
                          : "border-[var(--border-default)] bg-[var(--bg-surface)]"
                  }`}
                >
                  <span className="text-[13px] font-semibold">{t.number}</span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {t.capacity}p · {t.shape}
                  </span>
                  {t.mergedGroupId && (
                    <span className="text-[10px] font-medium text-[var(--accent-text)]">
                      {t.mergedGroupId}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </Surface>

        {/* Table Inspector */}
        <Surface className="p-5 space-y-4 h-fit">
          <h2 className="type-h2">Inspector</h2>
          {selectedTable ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{selectedTable.number}</span>
                <Badge variant="accent">{selectedTable.status}</Badge>
              </div>

              <div>
                <Label htmlFor="ins-shape">Shape</Label>
                <Select
                  id="ins-shape"
                  value={selectedTable.shape}
                  onChange={(e) =>
                    updateTableLocal(selectedTable.id, {
                      shape: e.target.value as TableShape,
                    })
                  }
                >
                  <option value="SQUARE">Square</option>
                  <option value="ROUND">Round</option>
                  <option value="RECT">Rectangle</option>
                  <option value="BOOTH">Booth</option>
                  <option value="BAR">Bar</option>
                </Select>
              </div>

              <div>
                <Label htmlFor="ins-cap">Capacity (covers)</Label>
                <Input
                  id="ins-cap"
                  type="number"
                  min={1}
                  max={20}
                  value={selectedTable.capacity}
                  onChange={(e) =>
                    updateTableLocal(selectedTable.id, {
                      capacity: Math.max(1, Number(e.target.value)),
                    })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="ins-w">Width (px)</Label>
                  <Input
                    id="ins-w"
                    type="number"
                    min={48}
                    max={260}
                    step={8}
                    value={selectedTable.width}
                    onChange={(e) =>
                      updateTableLocal(selectedTable.id, {
                        width: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="ins-h">Height (px)</Label>
                  <Input
                    id="ins-h"
                    type="number"
                    min={48}
                    max={260}
                    step={8}
                    value={selectedTable.height}
                    onChange={(e) =>
                      updateTableLocal(selectedTable.id, {
                        height: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="flex-1"
                  onClick={() =>
                    updateTableLocal(selectedTable.id, {
                      rotation: (selectedTable.rotation + 45) % 360,
                    })
                  }
                >
                  <RotateCw className="h-3.5 w-3.5" /> Rotate 45°
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="flex-1"
                  onClick={() =>
                    updateTableLocal(selectedTable.id, {
                      width: Math.min(240, selectedTable.width + 16),
                    })
                  }
                >
                  <Maximize2 className="h-3.5 w-3.5" /> Widen
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-[13px] text-[var(--text-secondary)]">
              Click any table on the canvas to edit its capacity, shape, size, or
              rotation. Hold <kbd className="rounded border px-1">Shift</kbd> and
              click multiple tables to merge them.
            </p>
          )}
        </Surface>
      </div>
    </div>
  );
}
