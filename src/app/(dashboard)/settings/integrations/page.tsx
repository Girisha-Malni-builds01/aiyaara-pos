import { redirect } from "next/navigation";
import { requireSessionContext } from "@/modules/auth/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Badge, Surface } from "@/components/ui/badge";

const INTEGRATIONS = [
  { name: "Deliveroo", category: "Delivery Aggregator", status: "Connected" },
  { name: "Uber Eats", category: "Delivery Aggregator", status: "Connected" },
  { name: "Just Eat", category: "Delivery Aggregator", status: "Ready to connect" },
  { name: "Stripe Terminal", category: "Card Payments", status: "Connected" },
  { name: "Xero Accounting", category: "UK VAT & Bookkeeping", status: "Ready to connect" },
];

export default async function IntegrationsSettingsPage() {
  const ctx = await requireSessionContext("settings:integrations").catch(() => null);
  if (!ctx) redirect("/dashboard");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integrations"
        description="Connected delivery channels, payment terminals, and accounting exports."
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {INTEGRATIONS.map((item) => (
          <Surface key={item.name} className="p-5 flex items-center justify-between">
            <div>
              <p className="font-semibold text-[15px]">{item.name}</p>
              <p className="text-[13px] text-[var(--text-muted)]">{item.category}</p>
            </div>
            <Badge variant={item.status === "Connected" ? "success" : "neutral"}>
              {item.status}
            </Badge>
          </Surface>
        ))}
      </div>
    </div>
  );
}
