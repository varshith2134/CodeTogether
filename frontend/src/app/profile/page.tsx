"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { apiClient, ApiError } from "@/lib/api";
import { cn, formatDateTime, getBrowserTimezone } from "@/lib/utils";
import type { LeetCodeStats } from "@/types/api";

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [username, setUsername] = useState(user?.leetcode_profile?.username || "");
  const [stats, setStats] = useState<LeetCodeStats | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(
    null
  );

  useEffect(() => {
    if (user?.leetcode_profile?.username) {
      setUsername(user.leetcode_profile.username);
    }
    void apiClient.leetcode
      .stats(getBrowserTimezone())
      .then(setStats)
      .catch(() => null);
  }, [user]);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await apiClient.leetcode.connect(username.trim());
      await refreshUser();
      const updatedStats = await apiClient.leetcode.stats(getBrowserTimezone());
      setStats(updatedStats);
      setMessage({ type: "success", text: "LeetCode username linked successfully." });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to connect username.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    setMessage(null);
    try {
      const res = await apiClient.leetcode.sync(getBrowserTimezone());
      setStats(res.stats);
      await refreshUser();
      setMessage({
        type: "success",
        text: `Synced successfully! ${res.new_submissions_added} new submissions saved.`,
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to sync LeetCode data.",
      });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">LeetCode profile</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Link your LeetCode username and manage manual synchronization.
          </p>
        </div>

        {message ? (
          <div
            className={cn(
              "rounded-[10px] border px-4 py-3 text-sm",
              message.type === "error"
                ? "border-note-coral/40 bg-note-coral/10 text-note-coral-deep"
                : "border-note-mint/40 bg-note-mint/10 text-note-mint-deep"
            )}
          >
            {message.text}
          </div>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <Card>
            <CardHeader>
              <CardTitle>Link LeetCode username</CardTitle>
              <CardDescription>
                We validate that your username exists on LeetCode before linking it.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleConnect} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-ink" htmlFor="leetcode-username">
                    LeetCode username
                  </label>
                  <Input
                    id="leetcode-username"
                    required
                    placeholder="e.g. neal_wu"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="font-mono"
                  />
                </div>
                <Button type="submit" disabled={saving}>
                  {saving ? "Validating..." : "Save LeetCode username"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Synchronization status</CardTitle>
              <CardDescription>
                Manual refreshes preserve your previous snapshots if upstream fails.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="divide-y divide-border/70">
                <div className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
                  <span className="text-muted-foreground">Linked profile</span>
                  {stats?.connected ? (
                    <a
                      href={stats.profile_url || "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-xs font-medium text-ink underline decoration-note-butter decoration-2 underline-offset-2 hover:bg-note-butter/30"
                    >
                      @{stats.username}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <span className="text-muted-foreground">Not connected</span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-muted-foreground">Status</span>
                  <Badge
                    variant={
                      stats?.sync_status === "success"
                        ? "success"
                        : stats?.sync_status === "failed"
                          ? "destructive"
                          : "secondary"
                    }
                  >
                    {stats?.sync_status || "not_connected"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-muted-foreground">Last synced</span>
                  <span className="font-mono text-xs text-ink tnum">
                    {formatDateTime(stats?.last_synced_at)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5 last:pb-0">
                  <span className="text-muted-foreground">Tracked submission window</span>
                  <span className="font-mono text-xs text-ink tnum">
                    {formatDateTime(stats?.coverage_start)}
                  </span>
                </div>
              </div>

              {stats?.last_sync_error ? (
                <div className="rounded-[10px] border border-note-coral/30 bg-note-coral/10 p-3 font-mono text-xs text-note-coral-deep">
                  Last error: {stats.last_sync_error}
                </div>
              ) : null}

              {stats?.connected ? (
                <Button onClick={() => void handleSync()} disabled={syncing} className="w-full">
                  <RefreshCw className={cn("h-4 w-4", syncing && "animate-spin")} />
                  {syncing ? "Syncing..." : "Refresh LeetCode stats now"}
                </Button>
              ) : null}

              {stats?.sync_status === "success" ? (
                <p className="flex items-center gap-1.5 text-xs text-note-mint-deep">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Historical snapshots and deduplicated submissions are up to date.
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
