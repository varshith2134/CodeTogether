"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, Clock, ExternalLink } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { DifficultyChart } from "@/components/charts/DifficultyChart";
import { WeeklyProgressChart } from "@/components/charts/WeeklyProgressChart";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiClient, ApiError } from "@/lib/api";
import { cn, formatDateTime, formatRelativeTime, noteTone } from "@/lib/utils";
import type { MemberProfile } from "@/types/api";

function difficultyVariant(difficulty: string | null) {
  if (difficulty === "Easy") return "success" as const;
  if (difficulty === "Medium") return "warning" as const;
  if (difficulty === "Hard") return "destructive" as const;
  return "secondary" as const;
}

export default function MemberProfilePage() {
  const params = useParams<{ id: string; userId: string }>();
  const { id: groupId, userId } = params;

  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void apiClient.groups
      .memberProfile(groupId, userId)
      .then(setProfile)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Failed to load member profile.")
      )
      .finally(() => setLoading(false));
  }, [groupId, userId]);

  const target = profile?.weekly_target ?? 0;
  const weeklyProgress = target
    ? Math.min(100, (profile!.weekly_solved / target) * 100)
    : 0;

  return (
    <AppShell>
      <div className="space-y-6">
        <Link
          href={`/groups/${groupId}`}
          className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-ink"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to group
        </Link>

        {error ? (
          <div className="rounded-[10px] border border-note-coral/40 bg-note-coral/10 px-4 py-3 text-sm text-note-coral-deep">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="space-y-4">
            <div className="h-32 animate-pulse rounded-xl bg-secondary/70" />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-xl bg-secondary/70" />
              ))}
            </div>
            <div className="h-64 animate-pulse rounded-xl bg-secondary/70" />
          </div>
        ) : profile ? (
          <>
            <div className="flex flex-col gap-4 rounded-xl border border-ink/10 bg-card p-5 shadow-[0_1px_2px_hsl(var(--shade)/0.06)] sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <span
                  className={cn(
                    "grid h-12 w-12 shrink-0 place-items-center rounded-[12px] border text-base font-semibold",
                    noteTone(profile.user_id)
                  )}
                >
                  {profile.name.slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-2xl font-bold tracking-tight text-ink">
                      {profile.name}
                    </h1>
                    <Badge variant={profile.role === "owner" ? "default" : "secondary"}>
                      {profile.role}
                    </Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
                    {profile.leetcode_username ? (
                      <a
                        href={profile.leetcode_profile_url || "#"}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-ink underline decoration-note-butter decoration-2 underline-offset-2 hover:bg-note-butter/30"
                      >
                        @{profile.leetcode_username}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span>LeetCode not linked</span>
                    )}
                    <span className="text-border">|</span>
                    <Link
                      href={`/groups/${profile.group_id}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {profile.group_name}
                    </Link>
                    <span className="text-border">|</span>
                    <span>joined {formatDateTime(profile.joined_at)}</span>
                    <span className="text-border">|</span>
                    <span>{profile.timezone}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={
                    profile.sync_status === "success"
                      ? "success"
                      : profile.sync_status === "failed"
                        ? "destructive"
                        : "secondary"
                  }
                >
                  {profile.sync_status === "success"
                    ? "Synced"
                    : profile.sync_status === "failed"
                      ? "Last sync failed"
                      : "Never synced"}
                </Badge>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  {formatRelativeTime(profile.last_synced_at)}
                </span>
              </div>
            </div>

            {profile.sync_status === "not_connected" ? (
              <div className="rounded-[10px] border border-note-sky/35 bg-note-sky/[0.06] px-4 py-3 text-sm text-muted-foreground">
                {profile.name} hasn&apos;t linked a LeetCode username yet, so stats will stay at
                zero until they connect one.
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Card>
                <CardContent className="p-5">
                  <p className="text-sm font-medium text-muted-foreground">Total solved</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-ink tnum">
                    {profile.total_solved}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-muted-foreground tnum">
                    {profile.easy_solved}E / {profile.medium_solved}M / {profile.hard_solved}H
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-muted-foreground">This week</p>
                    <Badge variant={profile.weekly_coverage_complete ? "success" : "warning"}>
                      {profile.weekly_coverage_complete ? "Full week" : "Partial window"}
                    </Badge>
                  </div>
                  <p className="mt-2 font-mono text-sm text-ink tnum">
                    <span className="text-2xl font-semibold">{profile.weekly_solved}</span>
                    <span className="text-muted-foreground"> / {target} target</span>
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        profile.weekly_coverage_complete ? "bg-note-mint" : "bg-note-sky"
                      )}
                      style={{ width: `${weeklyProgress}%` }}
                    />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5">
                  <p className="text-sm font-medium text-muted-foreground">Current streak</p>
                  <p className="mt-2 font-mono text-ink tnum">
                    <span className="text-2xl font-semibold">{profile.current_streak}</span>
                    <span className="ml-1 text-sm text-muted-foreground">
                      {profile.current_streak === 1 ? "day" : "days"}
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    From their synced LeetCode calendar
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5">
                  <p className="text-sm font-medium text-muted-foreground">Contest rating</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-ink tnum">
                    {profile.contest_rating != null ? Math.round(profile.contest_rating) : "—"}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Latest synced snapshot
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Weekly progress</CardTitle>
                  <CardDescription>
                    Unique accepted problems solved · weeks start Monday in {profile.timezone}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <WeeklyProgressChart data={profile.weekly_progress} />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Difficulty split</CardTitle>
                  <CardDescription>Cumulative solved breakdown</CardDescription>
                </CardHeader>
                <CardContent>
                  <DifficultyChart
                    easy={profile.easy_solved}
                    medium={profile.medium_solved}
                    hard={profile.hard_solved}
                  />
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Recent accepted submissions</CardTitle>
                <CardDescription>Times shown in {profile.timezone}</CardDescription>
              </CardHeader>
              <CardContent>
                {!profile.recent_submissions.length ? (
                  <div className="rounded-lg border border-dashed border-ink/20 p-8 text-center text-sm text-muted-foreground">
                    No accepted submissions recorded yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[520px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-border text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                          <th className="py-3 pr-4 font-medium">Problem</th>
                          <th className="py-3 pr-4 font-medium">Difficulty</th>
                          <th className="py-3 font-medium">Accepted</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/70">
                        {profile.recent_submissions.map((sub) => (
                          <tr
                            key={sub.id}
                            className="transition-colors hover:bg-secondary/40"
                          >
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
                              <Badge variant={difficultyVariant(sub.difficulty)}>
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
        ) : null}
      </div>
    </AppShell>
  );
}
