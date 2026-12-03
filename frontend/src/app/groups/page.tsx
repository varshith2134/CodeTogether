"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, Plus, Users } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiClient, ApiError } from "@/lib/api";
import { cn, getBrowserTimezone, noteTone } from "@/lib/utils";
import type { StudyGroup } from "@/types/api";

export default function GroupsPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<StudyGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [timezone, setTimezone] = useState(() => getBrowserTimezone());
  const [weeklyTarget, setWeeklyTarget] = useState(5);
  const [inviteCode, setInviteCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(
    null
  );

  const loadGroups = useCallback(async () => {
    setLoading(true);
    try {
      const list = await apiClient.groups.list();
      setGroups(list);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to load groups.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setFeedback(null);
    try {
      const created = await apiClient.groups.create({
        name: name.trim(),
        description: description.trim() || undefined,
        timezone,
        weekly_target: Number(weeklyTarget) || 5,
      });
      setName("");
      setDescription("");
      router.push(`/groups/${created.id}`);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Could not create study group.",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setJoining(true);
    setFeedback(null);
    try {
      const joined = await apiClient.groups.join(inviteCode.trim());
      setInviteCode("");
      router.push(`/groups/${joined.id}`);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to join group.",
      });
    } finally {
      setJoining(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">My study groups</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Private, invite-only LeetCode groups with weekly timezone-aligned leaderboards.
          </p>
        </div>

        {feedback ? (
          <div
            className={cn(
              "rounded-[10px] border px-4 py-3 text-sm",
              feedback.type === "error"
                ? "border-note-coral/40 bg-note-coral/10 text-note-coral-deep"
                : "border-note-mint/40 bg-note-mint/10 text-note-mint-deep"
            )}
          >
            {feedback.text}
          </div>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-md border border-note-butter-deep/25 bg-note-butter/40 text-note-butter-deep">
                  <Plus className="h-3.5 w-3.5" />
                </span>
                Create private group
              </CardTitle>
              <CardDescription>
                Set a weekly problem goal and timezone for Monday–Sunday rankings.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="space-y-3.5">
                <Input
                  required
                  placeholder="Group name (e.g. Bay Area Grind)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <Input
                  placeholder="Description (optional)"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-ink">
                      Weekly target
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={200}
                      value={weeklyTarget}
                      onChange={(e) => setWeeklyTarget(Number(e.target.value))}
                      className="font-mono tnum"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-ink">
                      Group timezone
                    </label>
                    <Input
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      placeholder="UTC"
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
                <Button type="submit" disabled={creating} className="w-full">
                  {creating ? "Creating..." : "Create group"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-md border border-note-sky/35 bg-note-sky/10 text-note-sky-deep">
                  <KeyRound className="h-3.5 w-3.5" />
                </span>
                Join with invite code
              </CardTitle>
              <CardDescription>
                Paste a private invitation code shared by a group owner.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleJoin} className="space-y-3.5">
                <Input
                  required
                  placeholder="Paste invitation code"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  className="font-mono text-sm"
                />
                <Button type="submit" variant="outline" disabled={joining} className="w-full">
                  {joining ? "Joining..." : "Join private group"}
                </Button>
                <p className="text-xs text-muted-foreground">
                  Codes expire and can be revoked by the group owner at any time.
                </p>
              </form>
            </CardContent>
          </Card>
        </div>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold tracking-tight text-ink">Your groups</h2>
            <span className="font-mono text-xs text-muted-foreground tnum">
              {groups.length} total
            </span>
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {[1, 2].map((i) => (
                <div key={i} className="h-32 animate-pulse rounded-xl bg-secondary/70" />
              ))}
            </div>
          ) : groups.length === 0 ? (
            <div className="rounded-xl border border-dashed border-ink/20 bg-card/50 p-8 text-center text-sm text-muted-foreground">
              You are not a member of any study group yet. Create one above or ask a friend for
              an invite code.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {groups.map((g) => (
                <Link
                  key={g.id}
                  href={`/groups/${g.id}`}
                  className="group flex flex-col justify-between rounded-xl border border-ink/10 bg-card p-5 shadow-[0_1px_2px_hsl(var(--shade)/0.06)] transition-[border-color,box-shadow] duration-150 hover:border-ink/25"
                >
                  <div>
                    <div className="flex items-start gap-3">
                      <span
                        className={cn(
                          "grid h-9 w-9 shrink-0 place-items-center rounded-[9px] border text-[11px] font-semibold",
                          noteTone(g.id)
                        )}
                      >
                        {g.name.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="truncate font-semibold text-ink">{g.name}</h3>
                          <Badge variant={g.my_role === "owner" ? "default" : "secondary"}>
                            {g.my_role}
                          </Badge>
                        </div>
                        {g.description ? (
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                            {g.description}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                      <Users className="h-3.5 w-3.5" />
                      {g.member_count} member{g.member_count === 1 ? "" : "s"} · target{" "}
                      {g.weekly_target}/wk
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-ink">
                      Open
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
