import { redirect } from "next/navigation";
import { requireSessionContext } from "@/modules/auth/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Badge, Surface } from "@/components/ui/badge";

export default async function GeneralSettingsPage() {
  const ctx = await requireSessionContext("settings:general").catch(() => null);
  if (!ctx) redirect("/dashboard");

  return (
    <div className="space-y-6">
      <PageHeader
        title="General Settings"
        description="Regional defaults and role-based access policy."
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Surface className="p-5 space-y-3">
          <h2 className="type-h2">Regional configuration</h2>
          <div className="space-y-2 text-[14px]">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Currency</span>
              <span className="font-medium">GBP (£)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Timezone</span>
              <span className="font-medium">Europe/London</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Standard UK VAT</span>
              <span className="font-medium">20.0%</span>
            </div>
          </div>
        </Surface>

        <Surface className="p-5 space-y-3">
          <h2 className="type-h2">Application roles (3)</h2>
          <div className="space-y-2.5 text-[13.5px]">
            <div className="flex items-center justify-between">
              <span>Full platform, staff, billing &amp; locations</span>
              <Badge variant="accent">OWNER</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>Daily ops, orders, inventory &amp; operational reports</span>
              <Badge variant="neutral">MANAGER</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>POS, KDS, tables &amp; allergen lookup</span>
              <Badge variant="neutral">STAFF</Badge>
            </div>
          </div>
        </Surface>
      </div>
    </div>
  );
}
