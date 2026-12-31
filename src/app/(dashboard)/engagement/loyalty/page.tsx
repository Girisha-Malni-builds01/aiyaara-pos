"use client";

import { useEffect, useState } from "react";
import { PageHeader, Select } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge, Surface } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";

interface LoyaltyConfig {
  pointsPerPound: number;
  rewardThreshold: number;
  rewardValueGbp: number;
  birthdayBonusPts: number;
  referralBonusPts: number;
  isActive: boolean;
}

interface Customer {
  id: string;
  name: string;
  loyaltyPoints: number;
  loyaltyTier: string;
  birthday: string | null;
}

interface Voucher {
  id: string;
  code: string;
  title: string;
  discountGbp: number;
  isRedeemed: boolean;
  customer: { name: string };
}

interface Referral {
  id: string;
  referredName: string;
  referredEmail: string;
  bonusPoints: number;
  status: string;
  referrer: { name: string };
}

export default function LoyaltyPage() {
  const [config, setConfig] = useState<LoyaltyConfig | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [canConfigure, setCanConfigure] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const [voucherCustomerId, setVoucherCustomerId] = useState("");
  const [issuing, setIssuing] = useState(false);

  async function load() {
    const res = await fetch("/api/loyalty");
    if (res.ok) {
      const data = await res.json();
      setConfig(data.config);
      setCustomers(data.customers ?? []);
      setVouchers(data.vouchers ?? []);
      setReferrals(data.referrals ?? []);
      setCanConfigure(Boolean(data.canConfigure));
      if (!voucherCustomerId && data.customers?.[0]?.id) {
        setVoucherCustomerId(data.customers[0].id);
      }
    }
  }

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void load();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  async function saveRules(e: React.FormEvent) {
    e.preventDefault();
    if (!config) return;
    setSaving(true);
    setNotice("");
    const res = await fetch("/api/loyalty", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(config),
    });
    if (res.ok) setNotice("Loyalty rules saved.");
    setSaving(false);
  }

  async function issueVoucher() {
    if (!voucherCustomerId || !config) return;
    setIssuing(true);
    setNotice("");
    const res = await fetch("/api/loyalty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: voucherCustomerId,
        title: `£${config.rewardValueGbp} Loyalty Reward`,
        discountGbp: config.rewardValueGbp,
        pointsCost: config.rewardThreshold,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setNotice(`Issued voucher ${data.voucher.code}.`);
      load();
    } else {
      setNotice(data.error || "Could not issue voucher.");
    }
    setIssuing(false);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Loyalty, Rewards & Vouchers"
        description="Configure earning rules, issue reward vouchers, and track referrals & birthday offers."
      />

      {notice && (
        <div className="rounded-[var(--radius-md)] border border-[var(--accent-border)] bg-[var(--accent-subtle)] px-4 py-2.5 text-[13.5px] font-medium text-[var(--accent-text)]">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {config && (
          <Surface className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="type-h2">Programme rules</h2>
              <Badge variant={config.isActive ? "success" : "neutral"}>
                {config.isActive ? "Active" : "Paused"}
              </Badge>
            </div>
            <form onSubmit={saveRules} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="ly-ppp">Points per £1</Label>
                  <Input
                    id="ly-ppp"
                    type="number"
                    step="0.5"
                    disabled={!canConfigure}
                    value={config.pointsPerPound}
                    onChange={(e) =>
                      setConfig({ ...config, pointsPerPound: Number(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="ly-thresh">Reward threshold (pts)</Label>
                  <Input
                    id="ly-thresh"
                    type="number"
                    disabled={!canConfigure}
                    value={config.rewardThreshold}
                    onChange={(e) =>
                      setConfig({ ...config, rewardThreshold: Number(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="ly-val">Voucher value (£)</Label>
                  <Input
                    id="ly-val"
                    type="number"
                    step="0.5"
                    disabled={!canConfigure}
                    value={config.rewardValueGbp}
                    onChange={(e) =>
                      setConfig({ ...config, rewardValueGbp: Number(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="ly-bday">Birthday bonus (pts)</Label>
                  <Input
                    id="ly-bday"
                    type="number"
                    disabled={!canConfigure}
                    value={config.birthdayBonusPts}
                    onChange={(e) =>
                      setConfig({ ...config, birthdayBonusPts: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
              {canConfigure && (
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save loyalty rules"}
                </Button>
              )}
            </form>
          </Surface>
        )}

        <Surface className="p-5 space-y-4">
          <h2 className="type-h2">Issue reward voucher</h2>
          <div className="flex gap-2">
            <Select
              aria-label="Select member"
              value={voucherCustomerId}
              onChange={(e) => setVoucherCustomerId(e.target.value)}
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.loyaltyPoints} pts)
                </option>
              ))}
            </Select>
            <Button onClick={issueVoucher} disabled={issuing}>
              {issuing ? "Issuing..." : "Redeem"}
            </Button>
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2">
            <p className="type-label text-[var(--text-muted)]">Active vouchers</p>
            {vouchers.map((v) => (
              <div key={v.id} className="flex items-center justify-between text-[13.5px]">
                <span>
                  {v.customer.name} · {v.title}
                </span>
                <Badge variant={v.isRedeemed ? "neutral" : "accent"}>{v.code}</Badge>
              </div>
            ))}
          </div>
        </Surface>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Surface className="p-5 space-y-3">
          <h2 className="type-h2">Referral records</h2>
          {referrals.length === 0 ? (
            <p className="text-[13px] text-[var(--text-muted)]">No referrals recorded yet.</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {referrals.map((r) => (
                <div key={r.id} className="py-2.5 flex items-center justify-between text-[13.5px]">
                  <div>
                    <p className="font-medium">
                      {r.referrer.name} → {r.referredName}
                    </p>
                    <p className="text-[12px] text-[var(--text-muted)]">{r.referredEmail}</p>
                  </div>
                  <Badge variant="success">+{r.bonusPoints} pts</Badge>
                </div>
              ))}
            </div>
          )}
        </Surface>

        <Surface className="p-5 space-y-3">
          <h2 className="type-h2">Birthday offers</h2>
          <div className="divide-y divide-[var(--border-subtle)]">
            {customers
              .filter((c) => c.birthday)
              .map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between text-[13.5px]">
                  <div>
                    <p className="font-medium">{c.name}</p>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      Birthday: {new Date(c.birthday!).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                    </p>
                  </div>
                  <Badge variant="accent">+{config?.birthdayBonusPts ?? 50} pts offer</Badge>
                </div>
              ))}
          </div>
        </Surface>
      </div>
    </div>
  );
}
