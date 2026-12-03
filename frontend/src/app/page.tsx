"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Code2, Link2, ShieldCheck, Trophy } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PREVIEW_ENTRIES = [
  { rank: 1, name: "Maya Chen", solved: 12, tone: "border-note-mint/35 bg-note-mint/10 text-note-mint-deep" },
  { rank: 2, name: "Dev Patel", solved: 10, tone: "border-note-sky/35 bg-note-sky/10 text-note-sky-deep" },
  { rank: 3, name: "You", solved: 8, tone: "border-note-butter-deep/25 bg-note-butter/30 text-note-butter-deep" },
];

const FEATURES = [
  {
    icon: Link2,
    title: "Connect once, sync honestly",
    body: "Link a public LeetCode username, then refresh when you have solved a batch. Every sync is timestamped and coverage gaps stay visible.",
    tone: "border-note-sky/35 bg-note-sky/10 text-note-sky-deep",
  },
  {
    icon: Trophy,
    title: "One week, one leaderboard",
    body: "Rankings count unique accepted problems per Monday–Sunday window in your group's timezone, with a target you set as friends.",
    tone: "border-note-butter-deep/25 bg-note-butter/30 text-note-butter-deep",
  },
  {
    icon: ShieldCheck,
    title: "History that never resets",
    body: "Every refresh stores an immutable snapshot and deduplicated accepted submissions, so past weeks stay readable exactly as they happened.",
    tone: "border-note-mint/35 bg-note-mint/10 text-note-mint-deep",
  },
];

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex max-w-6xl flex-col px-6 py-8">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-[10px] border border-ink/10 bg-note-butter text-accent-foreground shadow-[0_1px_2px_hsl(var(--shade)/0.12)]">
              <Code2 className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight text-ink">CodeTogether</span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/login" className="hidden sm:block">
              <Button variant="ghost">Log in</Button>
            </Link>
            <Link href="/register">
              <Button>Get started</Button>
            </Link>
          </div>
        </header>

        <section className="grid gap-12 py-16 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:py-24">
          <div>
            <h1 className="text-4xl font-bold leading-[1.04] tracking-tight text-ink sm:text-5xl lg:text-6xl">
              Solve together.
              <br />
              <span className="mt-2 inline-block rounded-[6px] bg-note-butter px-2 pb-1 text-accent-foreground">
                Grow together.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground">
              Track accurate LeetCode progress over time, form invite-only study groups with
              friends, and compete on transparent weekly leaderboards that preserve your
              historical snapshots.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/register">
                <Button size="lg">
                  Create a free account
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="outline" size="lg">
                  Sign in
                </Button>
              </Link>
            </div>
            <p className="mt-6 font-mono text-[11px] text-muted-foreground">
              Invite-only groups · Monday–Sunday weeks · manual, honest sync
            </p>
          </div>

          <div className="rounded-xl border border-ink/10 bg-card p-5 shadow-[0_1px_2px_hsl(var(--shade)/0.08)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Bay Area Grind · this week
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold text-ink tnum">
                  12<span className="text-base text-muted-foreground"> / 14</span>
                </p>
              </div>
              <span className="rounded-md border border-note-butter-deep/25 bg-note-butter/30 px-2 py-0.5 text-[11px] font-medium text-note-butter-deep">
                Full week
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-1 sm:gap-1.5" aria-hidden>
              {Array.from({ length: 14 }).map((_, index) => (
                <span
                  key={index}
                  className={cn(
                    "h-5 w-5 rounded-[5px] border sm:h-6 sm:w-6 sm:rounded-[6px]",
                    index < 12
                      ? "border-ink bg-ink"
                      : "border-dashed border-ink/25 bg-card"
                  )}
                />
              ))}
            </div>

            <div className="mt-5 divide-y divide-border/70 border-t border-border/70">
              {PREVIEW_ENTRIES.map((entry) => (
                <div key={entry.rank} className="flex items-center gap-3 py-2.5">
                  <span
                    className={cn(
                      "grid h-6 w-6 place-items-center rounded-md border font-mono text-[11px] tnum",
                      entry.rank === 1
                        ? "border-note-butter-deep/30 bg-note-butter text-accent-foreground"
                        : "border-ink/15 bg-card text-muted-foreground"
                    )}
                  >
                    {entry.rank}
                  </span>
                  <span
                    className={cn(
                      "grid h-7 w-7 place-items-center rounded-md border text-[10px] font-semibold",
                      entry.tone
                    )}
                  >
                    {entry.name.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="truncate text-sm text-ink">{entry.name}</span>
                  <span className="ml-auto font-mono text-sm text-ink tnum">
                    {entry.solved} solved
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="grid gap-10 border-t border-border py-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Built for a group of friends, not a social network.
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
              No public profiles, no follower counts, no streak guilt. Just your group&apos;s
              week, the problems you actually solved, and the history behind it.
            </p>
          </div>

          <div className="divide-y divide-border">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.title} className="flex gap-4 py-5 first:pt-0 last:pb-0">
                  <span
                    className={cn(
                      "mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-[9px] border",
                      feature.tone
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="font-semibold text-ink">{feature.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      {feature.body}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <footer className="flex flex-col gap-2 border-t border-border py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span className="font-mono">CodeTogether · solve together, grow together</span>
          <span>Self-hostable. Your data stays in your group.</span>
        </footer>
      </div>
    </div>
  );
}
