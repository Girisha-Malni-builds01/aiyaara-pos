"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge, Surface } from "@/components/ui/badge";

interface Message {
  role: "user" | "assistant";
  content: string;
  source?: string;
}

const SUGGESTIONS = [
  "What were today's sales?",
  "Which dishes are selling best?",
  "Which menu items have the best margins?",
  "Which ingredients are running low?",
  "What should I purchase?",
  "Which sales channels perform best?",
  "What is our wastage?",
  "Which customers are returning?",
  "How are sales comparing with last week?",
];

export default function AiAssistantPage() {
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Ask about sales, best-selling dishes, menu margins, low-stock items, purchase recommendations, channel performance, wastage, or returning guests.",
      source: "Live tenant-scoped SQL/Prisma analytics",
    },
  ]);
  const [loading, setLoading] = useState(false);

  async function sendPrompt(text: string) {
    if (!text.trim()) return;
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setPrompt("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: text }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.answer ?? data.error ?? "Unable to compute response.",
          source: data.source,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Restaurant Assistant"
        description="Deterministic SQL analytics grounded in your live location database, with source attribution."
      />

      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => sendPrompt(s)}
            className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-[12.5px] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            {s}
          </button>
        ))}
      </div>

      <Surface className="p-5 space-y-4">
        <div className="space-y-3 max-h-[460px] overflow-y-auto">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-[var(--radius-md)] p-3.5 text-[14px] ${
                m.role === "user"
                  ? "ml-auto max-w-xl bg-[var(--accent-subtle)] text-[var(--accent-text)]"
                  : "max-w-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  {m.role === "assistant" && <Sparkles className="h-3 w-3" />}
                  {m.role === "user" ? "You" : "aiyaara intelligence"}
                </span>
              </div>
              <p className="leading-relaxed">{m.content}</p>
              {m.source && (
                <div className="mt-2 pt-2 border-t border-[var(--border-subtle)] flex items-center gap-2">
                  <Badge variant="neutral">Source: {m.source}</Badge>
                </div>
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(prompt);
          }}
          className="flex gap-2 border-t border-[var(--border-subtle)] pt-4"
        >
          <Input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask a question about your restaurant data..."
          />
          <Button type="submit" disabled={loading || !prompt.trim()}>
            {loading ? "Analysing..." : "Ask"}
          </Button>
        </form>
      </Surface>
    </div>
  );
}
