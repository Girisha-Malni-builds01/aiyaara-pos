"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

const DEMO_ACCOUNTS = [
  { role: "OWNER", email: "owner@crispydosa.co.uk", label: "Owner (Arjun)" },
  { role: "MANAGER", email: "manager@crispydosa.co.uk", label: "Manager (Priya)" },
  { role: "STAFF", email: "staff@crispydosa.co.uk", label: "Staff (Karthik)" },
] as const;

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";
  const demoParam = searchParams.get("demo");

  const initialEmail =
    demoParam === "owner" ? "owner@crispydosa.co.uk" : "";

  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState(demoParam === "owner" ? "AiyaaraDemo2026!" : "");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (res?.error) {
        setError("Invalid email or password. Please check your credentials.");
      } else {
        router.push(callbackUrl);
        router.refresh();
      }
    } catch {
      setError("Unable to sign in right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword("AiyaaraDemo2026!");
    setError("");
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)]">
      <header className="border-b border-[var(--border-subtle)]">
        <div className="aiyaara-container py-4">
          <div className="aiyaara-grid items-center">
            <div className="col-span-2 md:col-span-6">
              <Link
                href="/"
                className="text-[20px] font-semibold tracking-tight text-[var(--text-primary)]"
              >
                aiyaara
              </Link>
            </div>
            <div className="col-span-2 md:col-span-6 text-right">
              <Link
                href="/"
                className="type-label text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Back to home
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center py-12">
        <div className="aiyaara-container">
          <div className="aiyaara-grid">
            <div className="col-span-4 md:col-start-4 md:col-span-6 lg:col-start-5 lg:col-span-4 space-y-6">
              <div className="space-y-2">
                <h1 className="type-h1 text-[var(--text-primary)]">
                  Sign in to aiyaara
                </h1>
                <p className="type-body text-[var(--text-secondary)]">
                  Access your restaurant operations, POS, and live service tools.
                </p>
              </div>

              <form
                onSubmit={handleSubmit}
                className="space-y-4 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
              >
                {error && (
                  <div
                    role="alert"
                    className="rounded-[var(--radius-sm)] border border-[#fecaca] bg-[var(--status-danger-bg)] px-3 py-2 text-[13px] text-[var(--status-danger-text)]"
                  >
                    {error}
                  </div>
                )}

                <div>
                  <Label htmlFor="email">Work email</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="owner@crispydosa.co.uk"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <Label htmlFor="password" className="mb-0">
                      Password
                    </Label>
                    <Link
                      href="/forgot-password"
                      className="type-label text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Signing in..." : "Sign in"}
                </Button>
              </form>

              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
                <p className="type-label text-[var(--text-muted)]">
                  Crispy Dosa demo accounts (click to fill)
                </p>
                <div className="flex flex-wrap gap-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.role}
                      type="button"
                      onClick={() => fillDemo(acc.email)}
                      className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    >
                      {acc.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-canvas)]" />}>
      <LoginForm />
    </Suspense>
  );
}
