"use client";

import React, { useState } from "react";
import { LogOut } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { apiClient, ApiError } from "@/lib/api";
import { cn, getBrowserTimezone } from "@/lib/utils";

const COMMON_TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

const selectClass =
  "flex h-10 w-full rounded-[10px] border border-input bg-card px-3 py-2 font-mono text-sm text-ink shadow-[inset_0_1px_2px_hsl(var(--shade)/0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/80 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export default function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || "");
  const [tz, setTz] = useState(() => getBrowserTimezone());
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const updated = await apiClient.users.updateMe({
        name: name.trim(),
        avatar_url: avatarUrl.trim() || null,
      });
      setUser(updated);
      if (typeof window !== "undefined") {
        window.localStorage.setItem("codetogether_tz", tz);
      }
      setStatusMsg("Settings saved.");
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your account profile and personal dashboard timezone.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Account and preferences</CardTitle>
            <CardDescription>Signed in as {user?.email}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              {statusMsg ? (
                <div className="rounded-[10px] border border-note-mint/40 bg-note-mint/10 px-3 py-2 text-sm text-note-mint-deep">
                  {statusMsg}
                </div>
              ) : null}
              {errorMsg ? (
                <div className="rounded-[10px] border border-note-coral/40 bg-note-coral/10 px-3 py-2 text-sm text-note-coral-deep">
                  {errorMsg}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ink" htmlFor="display-name">
                  Display name
                </label>
                <Input
                  id="display-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ink" htmlFor="avatar-url">
                  Avatar URL (optional)
                </label>
                <Input
                  id="avatar-url"
                  placeholder="https://..."
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  className="font-mono text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ink" htmlFor="timezone">
                  Personal dashboard timezone
                </label>
                <select
                  id="timezone"
                  value={tz}
                  onChange={(e) => setTz(e.target.value)}
                  className={selectClass}
                >
                  {COMMON_TIMEZONES.includes(tz) ? null : <option value={tz}>{tz}</option>}
                  {COMMON_TIMEZONES.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">
                  Used for weekly windows and dates on your dashboard. Group rankings use each
                  group&apos;s own timezone.
                </p>
              </div>

              <div className="pt-2">
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save changes"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="border-t border-border pt-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-ink">Session</p>
              <p className="text-xs text-muted-foreground">
                Sign out on this device. Your synced history stays with the account.
              </p>
            </div>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void logout()}
              className={cn("shrink-0")}
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
