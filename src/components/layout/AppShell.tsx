"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  ClipboardList,
  Truck,
  ShieldAlert,
  Ban,
  MonitorSmartphone,
  ChefHat,
  Grid2x2,
  UtensilsCrossed,
  Boxes,
  PackageCheck,
  CreditCard,
  BarChart3,
  CalendarClock,
  Map,
  ShoppingBag,
  Users,
  Award,
  Sparkles,
  TrendingUp,
  Warehouse,
  PieChart,
  UserCheck,
  Building2,
  UserCog,
  MapPin,
  Plug,
  SlidersHorizontal,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { canAccessRoute, type AppRole } from "@/modules/auth/rbac";
import { PwaStatus } from "@/components/pwa/PwaStatus";
import { Select } from "@/components/ui/page-header";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [{ label: "Dashboard", href: "/dashboard", icon: LayoutDashboard }],
  },
  {
    title: "Front of House",
    items: [
      { label: "Order Management", href: "/foh/orders", icon: ClipboardList },
      { label: "Aggregator Orders", href: "/foh/aggregators", icon: Truck },
      { label: "Allergens", href: "/foh/allergens", icon: ShieldAlert },
      { label: "Availability / 86", href: "/foh/availability", icon: Ban },
    ],
  },
  {
    title: "Back of House",
    items: [
      { label: "POS Terminal", href: "/boh/pos", icon: MonitorSmartphone },
      { label: "Kitchen Display", href: "/boh/kds", icon: ChefHat },
      { label: "Tables", href: "/boh/tables", icon: Grid2x2 },
      { label: "Menu Management", href: "/boh/menu", icon: UtensilsCrossed },
      { label: "Inventory", href: "/boh/inventory", icon: Boxes },
      { label: "Suppliers", href: "/boh/suppliers", icon: PackageCheck },
      { label: "Billing & Payments", href: "/boh/billing", icon: CreditCard },
      { label: "End-of-Day Reports", href: "/boh/reports", icon: BarChart3 },
    ],
  },
  {
    title: "Customer Engagement",
    items: [
      { label: "Reservations", href: "/engagement/reservations", icon: CalendarClock },
      { label: "Visual Floor Plan", href: "/engagement/floor-plan", icon: Map },
      { label: "Online Ordering", href: "/engagement/online-ordering", icon: ShoppingBag },
      { label: "Customers", href: "/engagement/customers", icon: Users },
      { label: "Loyalty", href: "/engagement/loyalty", icon: Award },
    ],
  },
  {
    title: "AI Intelligence",
    items: [
      { label: "AI Assistant", href: "/ai", icon: Sparkles },
      { label: "Sales Insights", href: "/ai/sales", icon: TrendingUp },
      { label: "Inventory Insights", href: "/ai/inventory", icon: Warehouse },
      { label: "Menu Profitability", href: "/ai/profitability", icon: PieChart },
      { label: "Customer Insights", href: "/ai/customers", icon: UserCheck },
    ],
  },
  {
    title: "Settings",
    items: [
      { label: "Restaurant Profile", href: "/settings", icon: Building2 },
      { label: "Staff", href: "/settings/staff", icon: UserCog },
      { label: "Locations", href: "/settings/locations", icon: MapPin },
      { label: "Integrations", href: "/settings/integrations", icon: Plug },
      { label: "General Settings", href: "/settings/general", icon: SlidersHorizontal },
    ],
  },
];

interface AppShellProps {
  user: {
    name: string;
    email: string;
    role: AppRole;
    organisationName: string;
    locationId: string;
    locationName: string;
  };
  locations: Array<{ id: string; name: string }>;
  children: React.ReactNode;
}

export function AppShell({ user, locations, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [switching, setSwitching] = useState(false);

  async function handleLocationChange(locationId: string) {
    setSwitching(true);
    try {
      await fetch("/api/locations/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locationId }),
      });
      router.refresh();
    } finally {
      setSwitching(false);
    }
  }

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => canAccessRoute(user.role, item.href)),
  })).filter((g) => g.items.length > 0);

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-4">
        <Link
          href="/dashboard"
          className="text-[19px] font-semibold tracking-tight text-[var(--text-primary)]"
        >
          aiyaara
        </Link>
        <span className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
          {user.role}
        </span>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Primary">
        {visibleGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-2 text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--text-muted)]">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/dashboard" || item.href === "/settings" || item.href === "/ai"
                    ? pathname === item.href
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-[13.5px] font-medium transition-colors",
                      active
                        ? "bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.65} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-[var(--border-subtle)] p-3 space-y-2">
        <div className="px-2">
          <p className="truncate text-[13px] font-medium text-[var(--text-primary)]">
            {user.name}
          </p>
          <p className="truncate text-[12px] text-[var(--text-muted)]">
            {user.organisationName}
          </p>
        </div>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" strokeWidth={1.65} />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/25"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[85vw] bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] h-full">
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-[var(--radius-sm)] p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-xs">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label="Open navigation"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden rounded-[var(--radius-sm)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <Menu className="h-5 w-5" strokeWidth={1.75} />
              </button>

              {locations.length > 0 && (
                <div className="w-48 sm:w-60">
                  <Select
                    aria-label="Active location"
                    value={user.locationId}
                    disabled={switching}
                    onChange={(e) => handleLocationChange(e.target.value)}
                    className="h-8 text-[13px]"
                  >
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              <PwaStatus />
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1200px] space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
