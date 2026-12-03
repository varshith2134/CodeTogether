"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn, formatRelativeTime, noteTone } from "@/lib/utils";
import type { LeaderboardEntry } from "@/types/api";

interface LeaderboardTableProps {
  entries: LeaderboardEntry[];
  weeklyTarget: number;
  currentUserId?: string;
  groupId?: string;
}

function rankChipClass(rank: number) {
  if (rank === 1) return "border-note-butter-deep/30 bg-note-butter text-accent-foreground";
  if (rank === 2) return "border-ink bg-ink text-ink-contrast";
  if (rank === 3) return "border-note-coral/40 bg-note-coral/10 text-note-coral-deep";
  return "border-ink/15 bg-card text-muted-foreground";
}

export function LeaderboardTable({
  entries,
  weeklyTarget,
  currentUserId,
  groupId,
}: LeaderboardTableProps) {
  if (!entries.length) {
    return (
      <div className="rounded-lg border border-dashed border-ink/20 p-8 text-center text-sm text-muted-foreground">
        No members in this group yet.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[780px] text-left text-sm">
        <thead>
          <tr className="border-b border-border text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
            <th className="py-3 pr-3 font-medium">Rank</th>
            <th className="py-3 pr-4 font-medium">Member</th>
            <th className="py-3 pr-4 font-medium">This week</th>
            <th className="py-3 pr-4 font-medium">E / M / H</th>
            <th className="py-3 pr-4 font-medium">Cumulative</th>
            <th className="py-3 pr-4 font-medium">Coverage</th>
            <th className="py-3 font-medium">Synced</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {entries.map((entry) => {
            const isMe = entry.user_id === currentUserId;
            const progress = weeklyTarget
              ? Math.min(100, (entry.unique_solved / weeklyTarget) * 100)
              : 0;
            return (
              <tr
                key={entry.user_id}
                className={cn(
                  "align-middle transition-colors",
                  isMe ? "bg-note-butter/15" : "hover:bg-secondary/40"
                )}
              >
                <td className="py-3 pr-3">
                  <span
                    className={cn(
                      "grid h-6 w-6 place-items-center rounded-md border font-mono text-xs tnum",
                      rankChipClass(entry.rank)
                    )}
                  >
                    {entry.rank}
                  </span>
                </td>
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        "grid h-8 w-8 shrink-0 place-items-center rounded-[9px] border text-[11px] font-semibold",
                        noteTone(entry.user_id)
                      )}
                    >
                      {entry.name.slice(0, 2).toUpperCase()}
                    </span>
                    {groupId ? (
                      <Link
                        href={`/groups/${groupId}/members/${entry.user_id}`}
                        className="group min-w-0"
                      >
                        <div className="flex items-center gap-1.5 font-medium text-ink">
                          <span className="truncate group-hover:underline">{entry.name}</span>
                          {isMe ? <Badge variant="default">You</Badge> : null}
                        </div>
                        <p className="truncate font-mono text-[11px] text-muted-foreground">
                          {entry.leetcode_username
                            ? `@${entry.leetcode_username}`
                            : "not linked"}
                        </p>
                      </Link>
                    ) : (
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-medium text-ink">
                          <span className="truncate">{entry.name}</span>
                          {isMe ? <Badge variant="default">You</Badge> : null}
                        </div>
                        <p className="truncate font-mono text-[11px] text-muted-foreground">
                          {entry.leetcode_username
                            ? `@${entry.leetcode_username}`
                            : "not linked"}
                        </p>
                      </div>
                    )}
                  </div>
                </td>
                <td className="py-3 pr-4">
                  <div className="flex items-baseline gap-1">
                    <span className="font-mono text-base font-semibold text-ink tnum">
                      {entry.unique_solved}
                    </span>
                    <span className="font-mono text-xs text-muted-foreground tnum">
                      / {weeklyTarget}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1 w-24 overflow-hidden rounded-full bg-secondary">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        entry.target_met ? "bg-note-mint" : "bg-note-sky"
                      )}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </td>
                <td className="py-3 pr-4 font-mono text-xs tnum">
                  <span className="text-note-mint-deep">{entry.easy_solved}E</span>
                  <span className="mx-1 text-muted-foreground">·</span>
                  <span className="text-note-butter-ink">{entry.medium_solved}M</span>
                  <span className="mx-1 text-muted-foreground">·</span>
                  <span className="text-note-coral-deep">{entry.hard_solved}H</span>
                  {entry.unknown_difficulty_solved > 0 ? (
                    <span className="ml-1 text-muted-foreground">
                      +{entry.unknown_difficulty_solved}
                    </span>
                  ) : null}
                </td>
                <td className="py-3 pr-4 font-mono text-xs text-muted-foreground tnum">
                  {entry.cumulative_total_solved}
                </td>
                <td className="py-3 pr-4">
                  {entry.coverage_complete ? (
                    <Badge variant="success">Complete</Badge>
                  ) : (
                    <span title={entry.coverage_note || "Incomplete submission window"}>
                      <Badge variant="warning">
                        <AlertTriangle className="h-3 w-3" />
                        Partial
                      </Badge>
                    </span>
                  )}
                </td>
                <td className="py-3">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {formatRelativeTime(entry.last_synced_at)}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
