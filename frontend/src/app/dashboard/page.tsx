"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  RefreshCw,
  Trophy,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatCards } from "@/components/dashboard/StatCards";
import { ActivityHeatmap } from "@/components/charts/ActivityHeatmap";
import { WeeklyProgressChart } from "@/components/charts/WeeklyProgressChart";
import { DifficultyChart } from "@/components/charts/DifficultyChart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { apiClient, ApiError } from "@/lib/api";
import { cn, formatDateTime, formatRelativeTime, getBrowserTimezone, noteTone } from "@/lib/utils";
import type {
  LeetCodeHistory,
  LeetCodeStats,
  StudyGroup,
  WeeklyLeaderboard,
} from "@/types/api";

export default function DashboardPage() {
  const { user, refreshUser } = useAuth();
  const [stats, setStats] = useState<LeetCodeStats | null>(null);
  const [history, setHistory] = useState<LeetCodeHistory | null>(null);
  const [groups, setGroups] = useState<StudyGroup[]>([]);
  const [previewLeaderboard, setPreviewLeaderboard] = useState<WeeklyLeaderboard | null>(null);
  const [timezone, setTimezone] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [connectUsername, setConnectUsername] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(
    null
  );

  const loadDashboard = useCallback(async () => {
    const tz = getBrowserTimezone();
    setTimezone(tz);
    setLoading(true);
    try {
      const [statsRes, historyRes, groupsRes] = await Promise.all([
        apiClient.leetcode.stats(tz),
        apiClient.leetcode.history(8, tz),
        apiClient.groups.list(),
      ]);
      setStats(statsRes);
      setHistory(historyRes);
      setGroups(groupsRes);
      if (groupsRes.length > 0) {
        try {
          const lb = await apiClient.groups.leaderboard(groupsRes[0].id, 0);
          setPreviewLeaderboard(lb);
        } catch {
          setPreviewLeaderboard(null);
        }
      } else {
        setPreviewLeaderboard(null);
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to load dashboard.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleSync = async () => {
    const tz = getBrowserTimezone();
    setTimezone(tz);
    setSyncing(true);
    setFeedback(null);
    try {
      const res = await apiClient.leetcode.sync(tz);
      setStats(res.stats);
      const historyRes = await apiClient.leetcode.history(8, tz);
      setHistory(historyRes);
      await refreshUser();
      setFeedback({
        type: "success",
        text: `Synced @${res.stats.username} (${res.new_submissions_added} new accepted submission${
          res.new_submissions_added === 1 ? "" : "s"
        } recorded).`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Synchronization failed.",
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleQuickConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectUsername.trim()) return;
    setConnecting(true);
    setFeedback(null);
    try {
      await apiClient.leetcode.connect(connectUsername.trim());
      await refreshUser();
      await loadDashboard();
      setConnectUsername("");
      setFeedback({
        type: "success",
        text: "LeetCode username connected. Click Refresh Stats to pull your first snapshot.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Could not connect LeetCode username.",
      });
    } finally {
      setConnecting(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 rounded-xl border border-ink/10 bg-card p-5 shadow-[0_1px_2px_hsl(var(--shade)/0.06)] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span
              className={cn(
                "grid h-12 w-12 shrink-0 place-items-center rounded-[12px] border text-base font-semibold",
                noteTone(user?.id ?? "me")
              )}
            >
              {user?.name.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-ink">
                Welcome back, {user?.name.split(" ")[0]}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {stats?.connected ? (
                  <>
                    <a
                      href={stats.profile_url || "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-ink underline decoration-note-butter decoration-2 underline-offset-2 hover:bg-note-butter/30"
                    >
                      @{stats.username}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <span className="text-border">|</span>
                    <Badge
                      variant={
                        stats.sync_status === "success"
                          ? "success"
                          : stats.sync_status === "failed"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {stats.sync_status === "success"
                        ? "Synced"
                        : stats.sync_status === "failed"
                          ? "Last sync failed"
                          : "Never synced"}
                    </Badge>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                      <Clock className="h-3 w-3" />
                      {formatRelativeTime(stats.last_synced_at)}
                    </span>
                  </>
                ) : (
                  <span>No LeetCode username connected yet</span>
                )}
              </div>
            </div>
          </div>

          {stats?.connected ? (
            <Button onClick={() => void handleSync()} disabled={syncing}>
              <RefreshCw className={cn("h-4 w-4", syncing && "animate-spin")} />
              {syncing ? "Refreshing..." : "Refresh LeetCode stats"}
            </Button>
          ) : null}
        </div>

        {feedback ? (
          <div
            className={cn(
              "flex items-center gap-2 rounded-[10px] border px-4 py-3 text-sm",
              feedback.type === "error"
                ? "border-note-coral/40 bg-note-coral/10 text-note-coral-deep"
                : "border-note-mint/40 bg-note-mint/10 text-note-mint-deep"
            )}
          >
            {feedback.type === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        ) : null}

        {!loading && stats && !stats.connected ? (
          <Card className="border-note-sky/35 bg-note-sky/[0.06]">
            <CardHeader>
              <CardTitle>Connect your LeetCode account</CardTitle>
              <CardDescription>
                Link your public LeetCode username to fetch solved statistics, recent accepted
                submissions, and your submission calendar.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleQuickConnect} className="flex flex-col gap-3 sm:flex-row">
                <Input
                  placeholder="Enter your LeetCode username (e.g. neal_wu)"
                  value={connectUsername}
                  onChange={(e) => setConnectUsername(e.target.value)}
                  className="max-w-md"
                />
                <Button type="submit" disabled={connecting}>
                  {connecting ? "Verifying..." : "Connect username"}
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : null}

        {loading || !stats ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[1.5fr_1fr_1fr]">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-40 animate-pulse rounded-xl bg-secondary/70" />
            ))}
          </div>
        ) : (
          <StatCards
            stats={stats}
            weeklyTarget={previewLeaderboard?.weekly_target ?? groups[0]?.weekly_target ?? null}
          />
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Weekly unique problems solved</CardTitle>
              <CardDescription>
                Unique accepted problems per Monday–Sunday week
                {timezone ? ` · weeks start Monday in ${timezone}` : null}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <WeeklyProgressChart data={history?.weekly_progress ?? []} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Difficulty distribution</CardTitle>
              <CardDescription>Cumulative solved breakdown</CardDescription>
            </CardHeader>
            <CardContent>
              <DifficultyChart
                easy={stats?.easy_solved ?? 0}
                medium={stats?.medium_solved ?? 0}
                hard={stats?.hard_solved ?? 0}
              />
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Submission activity heatmap</CardTitle>
            <CardDescription>
              Daily submission intensity from your synced LeetCode calendar
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ActivityHeatmap data={stats?.heatmap ?? []} />
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>My study groups</CardTitle>
                <CardDescription>Private invite-only groups</CardDescription>
              </div>
              <Link href="/groups">
                <Button variant="outline" size="sm">
                  Manage
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {groups.length === 0 ? (
                <div className="rounded-lg border border-dashed border-ink/20 p-6 text-center text-sm text-muted-foreground">
                  You haven&apos;t joined a study group yet.{" "}
                  <Link
                    href="/groups"
                    className="font-medium text-ink underline decoration-note-butter decoration-2 underline-offset-2"
                  >
                    Create or join one
                  </Link>
                  .
                </div>
              ) : (
                <div className="divide-y divide-border/70">
                  {groups.map((g) => (
                    <Link
                      key={g.id}
                      href={`/groups/${g.id}`}
                      className="flex items-center gap-3 py-3 transition-colors first:pt-0 last:pb-0 hover:bg-secondary/30"
                    >
                      <span
                        className={cn(
                          "grid h-9 w-9 shrink-0 place-items-center rounded-[9px] border text-[11px] font-semibold",
                          noteTone(g.id)
                        )}
                      >
                        {g.name.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-medium text-ink">{g.name}</p>
                          <Badge variant={g.my_role === "owner" ? "default" : "secondary"}>
                            {g.my_role}
                          </Badge>
                        </div>
                        <p className="truncate font-mono text-[11px] text-muted-foreground">
                          {g.member_count} member{g.member_count === 1 ? "" : "s"} · target{" "}
                          {g.weekly_target}/wk · {g.timezone}
                        </p>
                      </div>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </Link>
                  ))}
                </div>
              )}

              {previewLeaderboard ? (
                <div className="mt-4 border-t border-border pt-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-ink">
                      <Trophy className="h-3.5 w-3.5 text-note-butter-deep" />
                      {previewLeaderboard.group_name} · this week
                    </span>
                    <Link
                      href={`/groups/${previewLeaderboard.group_id}`}
                      className="text-xs font-medium text-ink underline decoration-note-butter decoration-2 underline-offset-2"
                    >
                      Full table
                    </Link>
                  </div>
                  <div className="divide-y divide-border/60">
                    {previewLeaderboard.entries.slice(0, 3).map((entry) => (
                      <div
                        key={entry.user_id}
                        className="flex items-center gap-3 py-2 text-sm"
                      >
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
                        <span className="truncate text-ink">{entry.name}</span>
                        <span className="ml-auto font-mono text-sm text-ink tnum">
                          {entry.unique_solved} solved
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Recent accepted submissions</CardTitle>
                <CardDescription>Deduplicated from manual refreshes</CardDescription>
              </div>
              <Link href="/progress">
                <Button variant="outline" size="sm">
                  All history
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {!stats?.recent_submissions?.length ? (
                <div className="rounded-lg border border-dashed border-ink/20 p-6 text-center text-sm text-muted-foreground">
                  No accepted submissions synced yet.
                </div>
              ) : (
                <div className="divide-y divide-border/60">
                  {stats.recent_submissions.slice(0, 6).map((sub) => (
                    <div key={sub.id} className="flex items-center gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <a
                          href={`https://leetcode.com/problems/${sub.question_slug}/`}
                          target="_blank"
                          rel="noreferrer"
                          className="truncate font-medium text-ink underline-offset-2 hover:underline"
                        >
                          {sub.question_title || sub.question_slug}
                        </a>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {formatDateTime(sub.submitted_at)}
                        </p>
                      </div>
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
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
