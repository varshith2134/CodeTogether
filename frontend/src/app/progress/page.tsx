"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { SnapshotTrendChart } from "@/components/charts/SnapshotTrendChart";
import { WeeklyProgressChart } from "@/components/charts/WeeklyProgressChart";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiClient, ApiError } from "@/lib/api";
import { formatDateTime, getBrowserTimezone } from "@/lib/utils";
import type { LeetCodeHistory } from "@/types/api";

export default function ProgressPage() {
  const [history, setHistory] = useState<LeetCodeHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timezone, setTimezone] = useState<string | null>(null);

  useEffect(() => {
    const tz = getBrowserTimezone();
    setTimezone(tz);
    void apiClient.leetcode
      .history(12, tz)
      .then(setHistory)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load history."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">My progress</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Historical stats snapshots and deduplicated accepted submissions preserved across
            refreshes.
            {timezone ? ` Times shown in ${timezone}.` : null}
          </p>
        </div>

        {error ? (
          <div className="rounded-[10px] border border-note-coral/40 bg-note-coral/10 px-4 py-3 text-sm text-note-coral-deep">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="space-y-4">
            <div className="h-72 animate-pulse rounded-xl bg-secondary/70" />
            <div className="h-64 animate-pulse rounded-xl bg-secondary/70" />
          </div>
        ) : (
          <>
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Cumulative progress curve</CardTitle>
                  <CardDescription>Total solved recorded across stats snapshots</CardDescription>
                </CardHeader>
                <CardContent>
                  <SnapshotTrendChart snapshots={history?.snapshots ?? []} />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Weekly unique problem output</CardTitle>
                  <CardDescription>
                    Drag the window to compare recent weeks
                    {timezone ? ` · weeks start Monday in ${timezone}` : null}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <WeeklyProgressChart data={history?.weekly_progress ?? []} scrubbable />
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Synced accepted submissions</CardTitle>
                <CardDescription>
                  Stored uniquely by submission ID or problem + timestamp key
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!history?.recent_submissions?.length ? (
                  <div className="rounded-lg border border-dashed border-ink/20 p-8 text-center text-sm text-muted-foreground">
                    No accepted submissions stored yet. Refresh your LeetCode stats from the
                    Overview or Profile page.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[520px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-border text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                          <th className="py-3 pr-4 font-medium">Problem</th>
                          <th className="py-3 pr-4 font-medium">Difficulty</th>
                          <th className="py-3 font-medium">
                            Accepted{timezone ? ` (${timezone})` : null}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/70">
                        {history.recent_submissions.map((sub) => (
                          <tr key={sub.id} className="transition-colors hover:bg-secondary/40">
                            <td className="py-3 pr-4 font-medium text-ink">
                              <a
                                href={`https://leetcode.com/problems/${sub.question_slug}/`}
                                target="_blank"
                                rel="noreferrer"
                                className="underline-offset-2 hover:underline"
                              >
                                {sub.question_title || sub.question_slug}
                              </a>
                            </td>
                            <td className="py-3 pr-4">
                              <Badge
                                variant={
                                  sub.difficulty === "Easy"
                                    ? "success"
                                    : sub.difficulty === "Medium"
                                      ? "warning"
                                      : sub.difficulty === "Hard"
                                        ? "destructive"
                                        : "secondary"
                                }
                              >
                                {sub.difficulty || "Unknown"}
                              </Badge>
                            </td>
                            <td className="py-3 font-mono text-[11px] text-muted-foreground">
                              {formatDateTime(sub.submitted_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
