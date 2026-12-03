"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Trophy } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { LeaderboardTable } from "@/components/groups/LeaderboardTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { apiClient, ApiError } from "@/lib/api";
import type { StudyGroup, WeeklyLeaderboard } from "@/types/api";

export default function LeaderboardPage() {
  const { user } = useAuth();
  const [groups, setGroups] = useState<StudyGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>("");
  const [weekOffset, setWeekOffset] = useState(0);
  const [leaderboard, setLeaderboard] = useState<WeeklyLeaderboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void apiClient.groups
      .list()
      .then((list) => {
        setGroups(list);
        if (list.length > 0) {
          setSelectedGroupId(list[0].id);
        } else {
          setLoading(false);
        }
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Failed to load groups.");
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!selectedGroupId) return;
    setLoading(true);
    void apiClient.groups
      .leaderboard(selectedGroupId, weekOffset)
      .then((res) => {
        setLeaderboard(res);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load rankings."))
      .finally(() => setLoading(false));
  }, [selectedGroupId, weekOffset]);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink">Weekly leaderboard</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Compare unique accepted problems solved across your private study groups.
            </p>
          </div>

          {groups.length > 0 ? (
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Group
              <select
                value={selectedGroupId}
                onChange={(e) => {
                  setWeekOffset(0);
                  setSelectedGroupId(e.target.value);
                }}
                className="h-10 rounded-[10px] border border-input bg-card px-3 text-sm text-ink shadow-[inset_0_1px_2px_hsl(var(--shade)/0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/80 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        {error ? (
          <div className="rounded-[10px] border border-note-coral/40 bg-note-coral/10 px-4 py-3 text-sm text-note-coral-deep">
            {error}
          </div>
        ) : null}

        {!loading && groups.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center p-10 text-center">
              <span className="mb-4 grid h-12 w-12 place-items-center rounded-[12px] border border-note-butter-deep/25 bg-note-butter/40 text-note-butter-deep">
                <Trophy className="h-6 w-6" />
              </span>
              <p className="font-medium text-ink">No study groups yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Create or join a private study group to see weekly rankings.
              </p>
              <Link href="/groups" className="mt-4 inline-block">
                <Button>Go to my groups</Button>
              </Link>
            </CardContent>
          </Card>
        ) : loading ? (
          <div className="h-64 animate-pulse rounded-xl bg-secondary/70" />
        ) : leaderboard ? (
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>{leaderboard.group_name}</CardTitle>
                <CardDescription>
                  {new Date(leaderboard.week_start).toLocaleDateString()} –{" "}
                  {new Date(leaderboard.week_end).toLocaleDateString()} · {leaderboard.timezone}
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setWeekOffset((w) => w - 1)}>
                  <ChevronLeft className="h-4 w-4" />
                  Prev week
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={weekOffset === 0}
                  onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
                >
                  Next week
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <LeaderboardTable
                entries={leaderboard.entries}
                weeklyTarget={leaderboard.weekly_target}
                currentUserId={user?.id}
                groupId={leaderboard.group_id}
              />
            </CardContent>
          </Card>
        ) : null}
      </div>
    </AppShell>
  );
}
