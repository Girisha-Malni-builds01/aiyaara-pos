"use client";

import Dexie, { type Table } from "dexie";

export type OfflineEventType =
  | "OFFLINE_ORDER"
  | "OFFLINE_KDS_UPDATE"
  | "OFFLINE_INVENTORY_MOVEMENT"
  | "OFFLINE_RESERVATION";

export type QueueStatus = "PENDING" | "SYNCING" | "SYNCED" | "FAILED" | "CONFLICT";

export interface OfflineSyncItem {
  id?: number;
  idempotencyKey: string;
  eventType: OfflineEventType;
  payload: Record<string, unknown>;
  status: QueueStatus;
  retryCount: number;
  nextRetryAt: number;
  error?: string;
  createdAt: string;
}

export interface CachedMenuItem {
  id: string;
  name: string;
  price: number;
  categoryId: string;
  categoryName: string;
  isAvailable: boolean;
  station: string;
}

export interface CachedTableItem {
  id: string;
  number: string;
  capacity: number;
  status: string;
}

export interface CachedOrderItem {
  id: string;
  orderNumber: string;
  channel: string;
  status: string;
  guestName: string | null;
  total: number;
  createdAt: string;
  items: Array<{ id: string; name: string; quantity: number; station?: string }>;
}

class AiyaaraOfflineDB extends Dexie {
  syncQueue!: Table<OfflineSyncItem, number>;
  cachedMenu!: Table<CachedMenuItem, string>;
  cachedTables!: Table<CachedTableItem, string>;
  cachedOrders!: Table<CachedOrderItem, string>;

  constructor() {
    super("aiyaara-offline-v2");
    this.version(1).stores({
      syncQueue: "++id, idempotencyKey, eventType, status, nextRetryAt, createdAt",
      cachedMenu: "id, categoryId, isAvailable",
      cachedTables: "id, number, status",
      cachedOrders: "id, orderNumber, status, createdAt",
    });
  }
}

export const offlineDb = typeof window !== "undefined" ? new AiyaaraOfflineDB() : null;

export function generateIdempotencyKey(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}-${Date.now()}-${rand}`;
}

export async function enqueueOfflineWrite(
  eventType: OfflineEventType,
  payload: Record<string, unknown>,
  idempotencyKey?: string
): Promise<string> {
  const key = idempotencyKey ?? generateIdempotencyKey(eventType);
  if (!offlineDb) return key;

  await offlineDb.syncQueue.add({
    idempotencyKey: key,
    eventType,
    payload,
    status: "PENDING",
    retryCount: 0,
    nextRetryAt: 0,
    createdAt: new Date().toISOString(),
  });
  window.dispatchEvent(new CustomEvent("aiyaara-sync-change"));
  return key;
}

export async function getSyncCounts(): Promise<{
  pending: number;
  failed: number;
}> {
  if (!offlineDb) return { pending: 0, failed: 0 };
  const [pending, failed] = await Promise.all([
    offlineDb.syncQueue.where("status").anyOf(["PENDING", "SYNCING"]).count(),
    offlineDb.syncQueue.where("status").anyOf(["FAILED", "CONFLICT"]).count(),
  ]);
  return { pending, failed };
}

export async function syncAllPending(force = false): Promise<{
  synced: number;
  failed: number;
}> {
  if (!offlineDb || typeof navigator === "undefined" || !navigator.onLine) {
    return { synced: 0, failed: 0 };
  }

  const now = Date.now();
  const candidates = await offlineDb.syncQueue
    .where("status")
    .anyOf(["PENDING", "FAILED"])
    .toArray();

  let synced = 0;
  let failed = 0;

  for (const item of candidates) {
    if (!force && item.nextRetryAt > now) continue;
    if (item.id === undefined) continue;

    await offlineDb.syncQueue.update(item.id, { status: "SYNCING" });

    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventType: item.eventType,
          idempotencyKey: item.idempotencyKey,
          payload: item.payload,
        }),
      });

      if (res.ok) {
        await offlineDb.syncQueue.update(item.id, {
          status: "SYNCED",
          error: undefined,
        });
        synced += 1;
      } else if (res.status === 409) {
        const data = await res.json().catch(() => ({}));
        await offlineDb.syncQueue.update(item.id, {
          status: "CONFLICT",
          error: data.error || "Conflict detected on server",
        });
        failed += 1;
      } else {
        const nextRetry = item.retryCount + 1;
        const backoffMs = Math.min(60000, Math.pow(2, nextRetry) * 2000);
        await offlineDb.syncQueue.update(item.id, {
          status: "FAILED",
          retryCount: nextRetry,
          nextRetryAt: Date.now() + backoffMs,
          error: `Server returned ${res.status}`,
        });
        failed += 1;
      }
    } catch {
      const nextRetry = item.retryCount + 1;
      const backoffMs = Math.min(60000, Math.pow(2, nextRetry) * 2000);
      await offlineDb.syncQueue.update(item.id, {
        status: "FAILED",
        retryCount: nextRetry,
        nextRetryAt: Date.now() + backoffMs,
        error: "Network error",
      });
      failed += 1;
    }
  }

  window.dispatchEvent(new CustomEvent("aiyaara-sync-change"));
  return { synced, failed };
}

export async function retryFailedSyncs(): Promise<{ synced: number; failed: number }> {
  return syncAllPending(true);
}
