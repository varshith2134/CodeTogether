"use client";

import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { WeeklyProgressPoint } from "@/types/api";

const TOOLTIP_STYLE = {
  backgroundColor: "hsl(var(--ink))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "10px",
  color: "hsl(var(--ink-contrast))",
  fontSize: "12px",
};

export function WeeklyProgressChart({
  data,
  scrubbable = false,
}: {
  data: WeeklyProgressPoint[];
  scrubbable?: boolean;
}) {
  const [windowSize, setWindowSize] = useState(Math.min(12, data.length));
  const shown = useMemo(
    () => data.slice(-Math.min(Math.max(windowSize, 1), data.length)),
    [data, windowSize]
  );

  if (!data.length) {
    return (
      <div className="flex h-60 items-center justify-center text-sm text-muted-foreground">
        Sync your LeetCode account to visualize weekly unique problems solved.
      </div>
    );
  }

  const effectiveWindow = Math.min(Math.max(windowSize, 1), data.length);

  return (
    <div>
      {scrubbable && data.length > 4 ? (
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">Weeks shown</span>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={4}
              max={data.length}
              step={1}
              value={effectiveWindow}
              onChange={(event) => setWindowSize(Number(event.target.value))}
              aria-label="Number of weeks shown"
              className="h-1.5 w-32 cursor-pointer accent-ink"
            />
            <span className="w-12 text-right font-mono text-xs text-ink tnum">
              {effectiveWindow} wk
            </span>
          </div>
        </div>
      ) : null}

      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={shown} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="2 4" stroke="hsl(var(--border))" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              cursor={{ fill: "hsl(var(--ink) / 0.05)" }}
              contentStyle={TOOLTIP_STYLE}
              labelStyle={{ color: "hsl(var(--ink-contrast) / 0.75)" }}
            />
            <Bar
              dataKey="unique_solved"
              name="Unique solved"
              fill="hsl(var(--note-sky))"
              radius={[4, 4, 0, 0]}
              maxBarSize={44}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
