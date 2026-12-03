"use client";

import React, { useMemo } from "react";
import { Flame } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { LeetCodeStats } from "@/types/api";

const WEEKDAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

function isoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

export function StatCards({
  stats,
  weeklyTarget,
}: {
  stats: LeetCodeStats;
  weeklyTarget?: number | null;
}) {
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const day of stats.heatmap) map.set(day.date, day.count);
    return map;
  }, [stats.heatmap]);

  const weekDays = useMemo(() => {
    const mondayOffset = (today.getDay() + 6) % 7;
    const monday = new Date(today);
    monday.setDate(today.getDate() - mondayOffset);
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      const iso = isoDate(date);
      return {
        label: WEEKDAY_LABELS[index],
        date: iso,
        count: counts.get(iso) ?? 0,
        future: date > today,
      };
    });
  }, [counts, today]);

  const lastSeven = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) => {
        const date = new Date(today);
        date.setDate(today.getDate() - (6 - index));
        const iso = isoDate(date);
        return { iso, active: (counts.get(iso) ?? 0) > 0 };
      }),
    [counts, today]
  );

  const total = stats.total_solved;
  const splitTotal = Math.max(1, stats.easy_solved + stats.medium_solved + stats.hard_solved);
  const segments = [
    { label: "Easy", value: stats.easy_solved, bar: "bg-note-mint", dot: "bg-note-mint" },
    { label: "Medium", value: stats.medium_solved, bar: "bg-note-butter", dot: "bg-note-butter" },
    { label: "Hard", value: stats.hard_solved, bar: "bg-note-coral", dot: "bg-note-coral" },
  ];

  const target = weeklyTarget && weeklyTarget > 0 ? weeklyTarget : null;
  const targetProgress = target ? Math.min(100, (stats.weekly_solved / target) * 100) : 0;

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[1.5fr_1fr_1fr]">
      <Card>
        <CardContent className="flex h-full flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium text-muted-foreground">This week</p>
            {stats.connected ? (
              <Badge variant={stats.weekly_coverage_complete ? "success" : "warning"}>
                {stats.weekly_coverage_complete ? "Full week" : "Partial window"}
              </Badge>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-1.5" aria-hidden>
            {weekDays.map((day) => (
              <div key={day.date} className="flex flex-col items-center gap-1">
                <span className="font-mono text-[10px] text-muted-foreground">{day.label}</span>
                <span
                  title={`${day.date}: ${day.count} submission${day.count === 1 ? "" : "s"}`}
                  className={cn(
                    "grid h-7 w-7 place-items-center rounded-[7px] border font-mono text-[10px]",
                    day.count > 0
                      ? "border-ink bg-ink text-ink-contrast"
                      : "border-dashed border-ink/25 bg-card text-transparent",
                    day.future && "opacity-40"
                  )}
                >
                  {day.count > 0 ? day.count : 0}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-auto space-y-2">
            <p className="font-mono text-sm text-ink tnum">
              <span className="text-lg font-semibold">{stats.weekly_solved}</span>
              <span className="text-muted-foreground">
                {target ? ` of ${target} target` : " solved since Monday"}
              </span>
            </p>
            {target ? (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className={cn(
                    "h-full rounded-full",
                    stats.weekly_coverage_complete ? "bg-note-mint" : "bg-note-sky"
                  )}
                  style={{ width: `${targetProgress}%` }}
                />
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Join a group to compare against a weekly target.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex h-full flex-col gap-4 p-5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm font-medium text-muted-foreground">Cumulative solved</p>
            <p className="font-mono text-sm text-ink tnum">{total}</p>
          </div>

          <div className="flex h-2 w-full overflow-hidden rounded-full bg-secondary">
            {segments.map((segment) => (
              <span
                key={segment.label}
                className={cn("h-full", segment.bar)}
                style={{ width: `${(segment.value / splitTotal) * 100}%` }}
              />
            ))}
          </div>

          <ul className="mt-auto space-y-2">
            {segments.map((segment) => (
              <li key={segment.label} className="flex items-center gap-2 text-xs">
                <span className={cn("h-2 w-2 rounded-full", segment.dot)} />
                <span className="text-muted-foreground">{segment.label}</span>
                <span className="ml-auto font-mono text-ink tnum">{segment.value}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex h-full flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium text-muted-foreground">Current streak</p>
            <span className="grid h-6 w-6 place-items-center rounded-md border border-note-butter-deep/25 bg-note-butter/40 text-note-butter-deep">
              <Flame className="h-3.5 w-3.5" />
            </span>
          </div>

          <p className="font-mono text-ink tnum">
            <span className="text-2xl font-semibold">{stats.current_streak}</span>
            <span className="ml-1 text-sm text-muted-foreground">
              {stats.current_streak === 1 ? "day" : "days"}
            </span>
          </p>

          <div>
            <div className="flex items-center" aria-hidden>
              {lastSeven.map((day, index) => (
                <React.Fragment key={day.iso}>
                  {index > 0 ? (
                    <span
                      className={cn(
                        "h-px flex-1",
                        day.active ? "bg-note-mint/60" : "bg-border"
                      )}
                    />
                  ) : null}
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full border",
                      day.active
                        ? "border-note-mint bg-note-mint"
                        : "border-ink/20 bg-card"
                    )}
                  />
                </React.Fragment>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Last 7 days from your synced LeetCode calendar.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
