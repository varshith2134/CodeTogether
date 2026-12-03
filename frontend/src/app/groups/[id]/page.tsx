"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Link2,
  Pencil,
  RefreshCw,
  Trash2,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { LeaderboardTable } from "@/components/groups/LeaderboardTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { apiClient, ApiError } from "@/lib/api";
import { cn, copyToClipboard, formatDateTime, formatRelativeTime, noteTone } from "@/lib/utils";
import type { GroupInvite, StudyGroupDetail, WeeklyLeaderboard } from "@/types/api";

export default function GroupDetailPage() {
  const params = useParams<{ id: string }>();
  const groupId = params.id;
  const { user } = useAuth();

  const [detail, setDetail] = useState<StudyGroupDetail | null>(null);
  const [leaderboard, setLeaderboard] = useState<WeeklyLeaderboard | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [latestInvite, setLatestInvite] = useState<GroupInvite | null>(null);
  const [loading, setLoading] = useState(true);
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [syncingMembers, setSyncingMembers] = useState(false);
  const [syncSummary, setSyncSummary] = useState<string | null>(null);
  const [inviteExpiry, setInviteExpiry] = useState("168");
  const [inviteMaxUses, setInviteMaxUses] = useState("unlimited");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetDraft, setTargetDraft] = useState("5");
  const [savingTarget, setSavingTarget] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [detailRes, lbRes] = await Promise.all([
        apiClient.groups.detail(groupId),
        apiClient.groups.leaderboard(groupId, weekOffset),
      ]);
      setDetail(detailRes);
      setLeaderboard(lbRes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load group.");
    } finally {
      setLoading(false);
    }
  }, [groupId, weekOffset]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleGenerateInvite = async () => {
    setCreatingInvite(true);
    setError(null);
    try {
      const inv = await apiClient.groups.createInvite(groupId, {
        expires_in_hours: inviteExpiry === "never" ? null : Number(inviteExpiry),
        max_uses: inviteMaxUses === "unlimited" ? null : Number(inviteMaxUses),
      });
      setLatestInvite(inv);
      const updated = await apiClient.groups.detail(groupId);
      setDetail(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to generate invite.");
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleRevokeInvite = async (inviteId: string) => {
    try {
      await apiClient.groups.revokeInvite(groupId, inviteId);
      const updated = await apiClient.groups.detail(groupId);
      setDetail(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to revoke invite.");
    }
  };

  const startEditingTarget = () => {
    if (!detail) return;
    setTargetDraft(String(detail.weekly_target));
    setEditingTarget(true);
  };

  const handleSaveTarget = async () => {
    if (!detail) return;
    const value = Number(targetDraft);
    if (!Number.isInteger(value) || value < 1 || value > 200) {
      setError("Weekly target must be a whole number between 1 and 200.");
      return;
    }
    setSavingTarget(true);
    setError(null);
    try {
      const updated = await apiClient.groups.update(groupId, { weekly_target: value });
      setDetail((prev) => (prev ? { ...prev, weekly_target: updated.weekly_target } : prev));
      setEditingTarget(false);
      const lb = await apiClient.groups.leaderboard(groupId, weekOffset);
      setLeaderboard(lb);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update weekly target.");
    } finally {
      setSavingTarget(false);
    }
  };

  const handleRemoveMember = async (targetUserId: string) => {
    try {
      await apiClient.groups.removeMember(groupId, targetUserId);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to remove member.");
    }
  };

  const handleSyncMembers = async () => {
    setSyncingMembers(true);
    setError(null);
    try {
      const res = await apiClient.groups.sync(groupId);
      const parts: string[] = [];
      if (res.synced_count) parts.push(`${res.synced_count} synced`);
      if (res.cooldown_count) parts.push(`${res.cooldown_count} resting until next window`);
      if (res.not_connected_count) parts.push(`${res.not_connected_count} not linked`);
      if (res.failed_count) parts.push(`${res.failed_count} failed`);
      setSyncSummary(parts.length > 0 ? parts.join(" · ") : "Nothing to sync yet.");
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to sync group members.");
    } finally {
      setSyncingMembers(false);
    }
  };

  const copyInviteLink = async (code: string) => {
    const link =
      typeof window !== "undefined" ? `${window.location.origin}/invite/${code}` : code;
    const ok = await copyToClipboard(link);
    if (!ok) {
      setError("Your browser blocked clipboard access — copy the invite code shown on the card manually.");
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {error ? (
          <div className="rounded-[10px] border border-note-coral/40 bg-note-coral/10 px-4 py-3 text-sm text-note-coral-deep">
            {error}
          </div>
        ) : null}

        {loading || !detail ? (
          <div className="space-y-4">
            <div className="h-32 animate-pulse rounded-xl bg-secondary/70" />
            <div className="h-64 animate-pulse rounded-xl bg-secondary/70" />
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-4 rounded-xl border border-ink/10 bg-card p-5 shadow-[0_1px_2px_hsl(var(--shade)/0.06)]">
              <div className="flex items-start gap-4">
                <span
                  className={cn(
                    "grid h-12 w-12 shrink-0 place-items-center rounded-[12px] border text-sm font-semibold",
                    noteTone(detail.id)
                  )}
                >
                  {detail.name.slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-2xl font-bold tracking-tight text-ink">{detail.name}</h1>
                    <Badge variant={detail.my_role === "owner" ? "default" : "secondary"}>
                      {detail.my_role}
                    </Badge>
                  </div>
                  {detail.description ? (
                    <p className="mt-1 text-sm text-muted-foreground">{detail.description}</p>
                  ) : null}
                  <div className="mt-2.5 flex flex-wrap items-center gap-3 font-mono text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {detail.member_count} members
                    </span>
                    <span className="text-border">|</span>
                    {editingTarget ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span>target</span>
                        <input
                          type="number"
                          min={1}
                          max={200}
                          value={targetDraft}
                          onChange={(e) => setTargetDraft(e.target.value)}
                          aria-label="Weekly target"
                          className="h-7 w-16 rounded-md border border-input bg-card px-2 font-mono text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/80 tnum"
                        />
                        <span>/week</span>
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          disabled={savingTarget}
                          onClick={() => void handleSaveTarget()}
                        >
                          {savingTarget ? "Saving..." : "Save"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          disabled={savingTarget}
                          onClick={() => setEditingTarget(false)}
                        >
                          Cancel
                        </Button>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5">
                        <span>target {detail.weekly_target}/week</span>
                        {detail.my_role === "owner" ? (
                          <button
                            type="button"
                            onClick={startEditingTarget}
                            aria-label="Edit weekly target"
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-ink"
                          >
                            <Pencil className="h-3 w-3" />
                            edit
                          </button>
                        ) : null}
                      </span>
                    )}
                    <span className="text-border">|</span>
                    <span>{detail.timezone}</span>
                  </div>
                </div>
              </div>

              {detail.my_role === "owner" ? (
                <div className="flex flex-col gap-2.5 border-t border-ink/10 pt-4 sm:flex-row sm:items-center sm:justify-end">
                  <label className="flex items-center gap-2 whitespace-nowrap text-xs text-muted-foreground">
                    Expires
                    <select
                      value={inviteExpiry}
                      onChange={(e) => setInviteExpiry(e.target.value)}
                      className="h-10 flex-1 rounded-[10px] border border-input bg-card px-3 text-sm text-ink shadow-[inset_0_1px_2px_hsl(var(--shade)/0.06)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/80 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:flex-none"
                    >
                      <option value="24">1 day</option>
                      <option value="72">3 days</option>
                      <option value="168">7 days</option>
                      <option value="720">30 days</option>
                      <option value="never">Never</option>
                    </select>
                  </label>
                  <label className="flex items-center gap-2 whitespace-nowrap text-xs text-muted-foreground">
                    Max uses
                    <select
                      value={inviteMaxUses}
                      onChange={(e) => setInviteMaxUses(e.target.value)}
                      className="h-10 flex-1 rounded-[10px] border border-input bg-card px-3 text-sm text-ink shadow-[inset_0_1px_2px_hsl(var(--shade)/0.06)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/80 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:flex-none"
                    >
                      <option value="unlimited">Unlimited</option>
                      <option value="1">1</option>
                      <option value="3">3</option>
                      <option value="5">5</option>
                      <option value="10">10</option>
                    </select>
                  </label>
                  <Button
                    className="w-full sm:w-auto"
                    onClick={() => void handleGenerateInvite()}
                    disabled={creatingInvite}
                  >
                    <Link2 className="h-4 w-4" />
                    {creatingInvite ? "Generating..." : "Create invite link"}
                  </Button>
                </div>
              ) : null}
            </div>

            {latestInvite?.invite_code ? (
              <Card className="border-note-butter-deep/25 bg-note-butter/20">
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">New invitation</p>
                    <p className="mt-1 truncate font-mono text-sm text-ink">
                      <span className="text-muted-foreground">code&nbsp;</span>
                      <span className="font-bold">{latestInvite.invite_code}</span>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {latestInvite.expires_at
                        ? `Expires ${formatDateTime(latestInvite.expires_at)}`
                        : "Never expires"}
                      {" · "}
                      {latestInvite.max_uses
                        ? `up to ${latestInvite.max_uses} join${latestInvite.max_uses === 1 ? "" : "s"}`
                        : "unlimited joins"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void copyInviteLink(latestInvite.invite_code!)}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copied ? "Copied link" : "Copy invite link"}
                  </Button>
                </CardContent>
              </Card>
            ) : null}

            {leaderboard ? (
              <Card>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle>Weekly leaderboard</CardTitle>
                    <CardDescription>
                      {new Date(leaderboard.week_start).toLocaleDateString()} –{" "}
                      {new Date(leaderboard.week_end).toLocaleDateString()} (
                      {leaderboard.timezone})
                    </CardDescription>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full sm:w-auto"
                      onClick={() => void handleSyncMembers()}
                      disabled={syncingMembers}
                    >
                      <RefreshCw className={cn("h-3.5 w-3.5", syncingMembers && "animate-spin")} />
                      {syncingMembers ? "Syncing..." : "Sync members"}
                    </Button>
                    <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setWeekOffset((w) => w - 1)}
                      >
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
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {syncSummary ? (
                    <p className="text-xs text-muted-foreground">{syncSummary}</p>
                  ) : null}
                  {!leaderboard.is_complete ? (
                    <div className="flex items-start gap-2.5 rounded-[10px] border border-note-butter-deep/25 bg-note-butter/20 p-3.5 text-xs text-ink">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-note-butter-deep" />
                      <div>
                        <p className="font-semibold">
                          Incomplete weekly coverage ({leaderboard.incomplete_member_count} member
                          {leaderboard.incomplete_member_count === 1 ? "" : "s"})
                        </p>
                        <p className="mt-0.5 text-muted-foreground">
                          {leaderboard.methodology_note}
                        </p>
                      </div>
                    </div>
                  ) : null}

                  <LeaderboardTable
                    entries={leaderboard.entries}
                    weeklyTarget={leaderboard.weekly_target}
                    currentUserId={user?.id}
                    groupId={groupId}
                  />
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader>
                <CardTitle>Member progress</CardTitle>
                <CardDescription>
                  Manual synchronization timestamps and cumulative LeetCode totals
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="divide-y divide-border/70">
                  {detail.members.map((m) => {
                    const progress = leaderboard?.weekly_target
                      ? Math.min(100, (m.weekly_solved / leaderboard.weekly_target) * 100)
                      : 0;
                    return (
                      <div
                        key={m.user_id}
                        className="flex items-center gap-3 py-3.5 first:pt-0 last:pb-0"
                      >
                        <span
                          className={cn(
                            "grid h-9 w-9 shrink-0 place-items-center rounded-[9px] border text-[11px] font-semibold",
                            noteTone(m.user_id)
                          )}
                        >
                          {m.name.slice(0, 2).toUpperCase()}
                        </span>
                        <Link
                          href={`/groups/${groupId}/members/${m.user_id}`}
                          className="group min-w-0 flex-1"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate font-medium text-ink group-hover:underline">
                              {m.name}
                            </span>
                            <Badge variant={m.role === "owner" ? "default" : "secondary"}>
                              {m.role}
                            </Badge>
                          </div>
                          <p className="truncate font-mono text-[11px] text-muted-foreground">
                            {m.leetcode_username ? `@${m.leetcode_username}` : "not linked"} ·{" "}
                            {m.total_solved} total ({m.easy_solved}E / {m.medium_solved}M /{" "}
                            {m.hard_solved}H)
                          </p>
                          <div className="mt-1.5 flex items-center gap-2">
                            <div className="h-1 w-24 overflow-hidden rounded-full bg-secondary">
                              <div
                                className="h-full rounded-full bg-note-sky"
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                            <span className="font-mono text-[11px] text-muted-foreground tnum">
                              {m.weekly_solved} this week
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              {formatRelativeTime(m.last_synced_at)}
                            </span>
                          </div>
                        </Link>

                        {detail.my_role === "owner" && m.user_id !== detail.owner_id ? (
                          <div className="ml-2 shrink-0 border-l border-border pl-3">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Remove ${m.name}`}
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => void handleRemoveMember(m.user_id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {detail.my_role === "owner" && detail.active_invites.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Group invitations</CardTitle>
                  <CardDescription>
                    Issued invite tokens (stored hashed; revoke anytime)
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="divide-y divide-border/70">
                    {detail.active_invites.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-xs text-ink">
                            {inv.code_prefix}••••••
                          </span>
                          <span className="ml-3 font-mono text-[11px] text-muted-foreground">
                            uses {inv.use_count}
                            {inv.max_uses ? `/${inv.max_uses}` : ""} · expires{" "}
                            {inv.expires_at ? formatDateTime(inv.expires_at) : "never"}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Badge variant={inv.is_active ? "success" : "secondary"}>
                            {inv.is_active ? "Active" : "Inactive"}
                          </Badge>
                          {inv.is_active ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => void handleRevokeInvite(inv.id)}
                            >
                              <Ban className="h-3.5 w-3.5" />
                              Revoke
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </>
        )}
      </div>
    </AppShell>
  );
}
