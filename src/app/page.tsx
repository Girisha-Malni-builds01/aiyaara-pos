import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { auth } from "@/modules/auth/auth";
import { Button } from "@/components/ui/button";
import { StaggeredReveal } from "@/components/motion/StaggeredReveal";
import { HeroGlassScene } from "@/components/motion/HeroGlassScene";
import { ScrollTransitionSection } from "@/components/motion/ScrollTransitionSection";

export default async function LandingPage() {
  const session = await auth();

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Top Navigation */}
      <header className="border-b border-[#262e2b] bg-[#151a18] text-[#fafaf9]">
        <div className="aiyaara-container py-4">
          <div className="aiyaara-grid items-center">
            <div className="col-span-2 md:col-span-6 flex items-center gap-3">
              <Link
                href="/"
                className="text-[20px] font-semibold tracking-tight text-[#fafaf9]"
              >
                aiyaara
              </Link>
              <span className="hidden sm:inline-block type-label text-[#a1a1aa]">
                Restaurant Operating System
              </span>
            </div>
            <div className="col-span-2 md:col-span-6 flex items-center justify-end gap-5">
              <Link
                href="/order/crispy-dosa"
                className="hidden sm:inline-block type-label text-[#d4d4d8] hover:text-white transition-colors"
              >
                Online ordering
              </Link>
              <Link
                href="/book/crispy-dosa"
                className="hidden sm:inline-block type-label text-[#d4d4d8] hover:text-white transition-colors"
              >
                Book table
              </Link>
              <Link
                href={session?.user ? "/dashboard" : "/login"}
                className="type-label text-[#fafaf9] hover:text-[#b8d3cc] transition-colors"
              >
                {session?.user ? "Open workspace" : "Sign in"}
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <ScrollTransitionSection
          hero={
            <div className="aiyaara-grid items-center">
              <div className="col-span-4 md:col-span-7 space-y-6">
                <p className="type-label uppercase tracking-[0.08em] text-[#8bc2b5]">
                  For UK independent restaurants &amp; multi-location groups
                </p>
                <StaggeredReveal
                  headline="Every order. Every table. Every operation."
                  supportingText="aiyaara brings point of sale, kitchen display, floor service, inventory, bookings, and operational intelligence into one calm, reliable system built for British hospitality."
                  cta={
                    <Button asChild size="lg">
                      <Link href={session?.user ? "/dashboard" : "/login"}>
                        {session?.user ? "Go to dashboard" : "Sign in to workspace"}
                        <ArrowRight className="h-4 w-4 aiyaara-arrow" strokeWidth={1.75} />
                      </Link>
                    </Button>
                  }
                  secondaryLink={
                    <Link
                      href="/login?demo=owner"
                      className="type-label text-[#d4d4d8] hover:text-white underline underline-offset-4 transition-colors"
                    >
                      Explore Crispy Dosa demo
                    </Link>
                  }
                />
              </div>

              <div className="col-span-4 md:col-span-5">
                <HeroGlassScene />
              </div>
            </div>
          }
          followingSection={
            <div className="aiyaara-grid">
              <div className="col-span-4 md:col-span-4 space-y-2">
                <p className="type-label text-[var(--text-muted)]">
                  01 · Front &amp; Back of House
                </p>
                <p className="type-body text-[var(--text-primary)]">
                  Unified POS, kitchen display, aggregator orders, UK 14 allergen
                  tracking, and instant 86 availability.
                </p>
              </div>
              <div className="col-span-4 md:col-span-4 space-y-2">
                <p className="type-label text-[var(--text-muted)]">
                  02 · Guest &amp; Floor Experience
                </p>
                <p className="type-body text-[var(--text-primary)]">
                  Visual floor-plan editor, cinema-style table booking, direct
                  online ordering, and configurable guest loyalty.
                </p>
              </div>
              <div className="col-span-4 md:col-span-4 space-y-2">
                <p className="type-label text-[var(--text-muted)]">
                  03 · Real-Data AI &amp; Offline PWA
                </p>
                <p className="type-body text-[var(--text-primary)]">
                  Deterministic SQL intelligence with source attribution, plus
                  IndexedDB queuing when Wi-Fi drops.
                </p>
              </div>
            </div>
          }
        />
      </main>

      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
        <div className="aiyaara-container py-6">
          <div className="aiyaara-grid items-center">
            <div className="col-span-4 md:col-span-6 type-label text-[var(--text-muted)]">
              aiyaara · Restaurant Operating System
            </div>
            <div className="col-span-4 md:col-span-6 md:text-right type-label text-[var(--text-muted)]">
              Demo tenant: Crispy Dosa (Harrow &amp; Reading)
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
