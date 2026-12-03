"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface DifficultyChartProps {
  easy: number;
  medium: number;
  hard: number;
}

const SEGMENTS = [
  { key: "easy", label: "Easy", bar: "bg-note-mint", dot: "bg-note-mint" },
  { key: "medium", label: "Medium", bar: "bg-note-butter", dot: "bg-note-butter" },
  { key: "hard", label: "Hard", bar: "bg-note-coral", dot: "bg-note-coral" },
] as const;

export function DifficultyChart({ easy, medium, hard }: DifficultyChartProps) {
  const values = { easy, medium, hard };
  const total = easy + medium + hard;

  if (total === 0) {
    return (
      <div className="flex h-60 items-center justify-center text-sm text-muted-foreground">
        No solved problems recorded yet.
      </div>
    );
  }

  return (
    <div className="flex h-60 flex-col justify-center gap-6">
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-secondary">
        {SEGMENTS.map((segment) => (
          <span
            key={segment.key}
            className={cn("h-full", segment.bar)}
            style={{ width: `${(values[segment.key] / total) * 100}%` }}
          />
        ))}
      </div>

      <ul className="space-y-3">
        {SEGMENTS.map((segment) => (
          <li key={segment.key} className="flex items-center gap-2.5 text-sm">
            <span className={cn("h-2.5 w-2.5 rounded-full", segment.dot)} />
            <span className="text-muted-foreground">{segment.label}</span>
            <span className="ml-auto font-mono text-ink tnum">{values[segment.key]}</span>
            <span className="w-12 text-right font-mono text-xs text-muted-foreground tnum">
              {Math.round((values[segment.key] / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
