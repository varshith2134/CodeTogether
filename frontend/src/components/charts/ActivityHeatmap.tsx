"use client";

import React, { useMemo } from "react";
import type { HeatmapDay } from "@/types/api";

interface ActivityHeatmapProps {
  data: HeatmapDay[];
}

export function ActivityHeatmap({ data }: ActivityHeatmapProps) {
  const { weeks, totalContributions } = useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const d of data) {
      map.set(d.date, d.count);
      total += d.count;
    }

    const numWeeks = 20;
    const today = new Date();
    const todayUtc = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
    );
    const dayOfWeek = todayUtc.getUTCDay(); // 0=Sun..6=Sat
    const startDate = new Date(todayUtc);
    startDate.setUTCDate(startDate.getUTCDate() - ((numWeeks - 1) * 7 + dayOfWeek));

    const grid: Array<Array<{ date: string; count: number; future: boolean }>> = [];
    for (let w = 0; w < numWeeks; w++) {
      const col: Array<{ date: string; count: number; future: boolean }> = [];
      for (let d = 0; d < 7; d++) {
        const cellDate = new Date(startDate);
        cellDate.setUTCDate(startDate.getUTCDate() + w * 7 + d);
        const iso = cellDate.toISOString().slice(0, 10);
        const future = cellDate > todayUtc;
        col.push({ date: iso, count: map.get(iso) ?? 0, future });
      }
      grid.push(col);
    }
    return { weeks: grid, totalContributions: total };
  }, [data]);

  const getColor = (count: number, future: boolean) => {
    if (future) return "border-transparent bg-transparent";
    if (count === 0) return "border-ink/15 bg-card";
    if (count <= 2) return "border-note-mint/40 bg-note-mint/25";
    if (count <= 5) return "border-note-mint/50 bg-note-mint/45";
    if (count <= 9) return "border-note-mint/60 bg-note-mint/70";
    return "border-note-mint bg-note-mint";
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          <span className="font-mono text-ink tnum">{totalContributions}</span> calendar
          submissions in tracked window
        </span>
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          <span className="h-3 w-3 rounded-[3px] border border-ink/15 bg-card" />
          <span className="h-3 w-3 rounded-[3px] border border-note-mint/40 bg-note-mint/25" />
          <span className="h-3 w-3 rounded-[3px] border border-note-mint/50 bg-note-mint/45" />
          <span className="h-3 w-3 rounded-[3px] border border-note-mint/60 bg-note-mint/70" />
          <span className="h-3 w-3 rounded-[3px] border border-note-mint bg-note-mint" />
          <span>More</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-1.5">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1.5">
              {week.map((cell) => (
                <div
                  key={cell.date}
                  title={
                    cell.future
                      ? ""
                      : `${cell.date}: ${cell.count} submission${cell.count === 1 ? "" : "s"}`
                  }
                  className={`h-3.5 w-3.5 rounded-[3px] border transition-colors ${getColor(
                    cell.count,
                    cell.future
                  )}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
