"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)]">
      <header className="border-b border-[var(--border-subtle)]">
        <div className="aiyaara-container py-4 flex items-center justify-between">
          <Link href="/" className="text-[20px] font-semibold tracking-tight">
            aiyaara
          </Link>
          <Link
            href="/login"
            className="type-label text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Back to sign in
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center py-12">
        <div className="aiyaara-container">
          <div className="aiyaara-grid">
            <div className="col-span-4 md:col-start-4 md:col-span-6 lg:col-start-5 lg:col-span-4 space-y-6">
              <div className="space-y-2">
                <h1 className="type-h1">Reset your password</h1>
                <p className="type-body text-[var(--text-secondary)]">
                  Enter your work email and we will send reset instructions if an
                  account exists.
                </p>
              </div>

              {submitted ? (
                <div className="rounded-[var(--radius-md)] border border-[var(--accent-border)] bg-[var(--accent-subtle)] p-6 space-y-3">
                  <p className="text-[14px] text-[var(--accent-text)] font-medium">
                    Reset link queued for {email}
                  </p>
                  <p className="text-[13px] text-[var(--text-secondary)]">
                    In this local demo environment, please use the demo
                    credentials on the sign-in page or contact your restaurant
                    Owner.
                  </p>
                  <Button asChild variant="secondary" size="sm">
                    <Link href="/login">Return to sign in</Link>
                  </Button>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  className="space-y-4 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
                >
                  <div>
                    <Label htmlFor="reset-email">Work email</Label>
                    <Input
                      id="reset-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@restaurant.co.uk"
                    />
                  </div>
                  <Button type="submit" className="w-full">
                    Send reset instructions
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
