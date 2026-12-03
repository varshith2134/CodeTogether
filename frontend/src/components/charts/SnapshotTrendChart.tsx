"use client";

import React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SnapshotItem } from "@/types/api";

export function SnapshotTrendChart({ snapshots }: { snapshots: SnapshotItem[] }) {
  if (!snapshots.length) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        Refresh your LeetCode stats over time to build a historical snapshot curve.
      </div>
    );
  }

  const data = snapshots.map((s) => ({
    label: new Date(s.captured_at).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    }),
    total: s.total_solved,
    easy: s.easy_solved,
    medium: s.medium_solved,
    hard: s.hard_solved,
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="totalGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="hsl(var(--note-sky))" stopOpacity={0.22} />
              <stop offset="95%" stopColor="hsl(var(--note-sky))" stopOpacity={0} />
            </linearGradient>
          </defs>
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
            contentStyle={{
              backgroundColor: "hsl(var(--ink))",
              border: "1px solid hsl(var(--border))",
              borderRadius: "10px",
              color: "hsl(var(--ink-contrast))",
              fontSize: "12px",
            }}
            labelStyle={{ color: "hsl(var(--ink-contrast) / 0.75)" }}
          />
          <Area
            type="monotone"
            dataKey="total"
            name="Total solved"
            stroke="hsl(var(--note-sky-deep))"
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#totalGradient)"
            activeDot={{ r: 4, strokeWidth: 0, fill: "hsl(var(--ink))" }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
