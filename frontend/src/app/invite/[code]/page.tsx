"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Code2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { apiClient, ApiError } from "@/lib/api";

export default function InviteLandingPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { user, loading } = useAuth();
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(`/invite/${params.code}`)}`);
    }
  }, [loading, user, router, params.code]);

  const handleJoin = async () => {
    setJoining(true);
    setError(null);
    try {
      const group = await apiClient.groups.join(params.code);
      router.push(`/groups/${group.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not join group.");
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-4 py-10">
      <Link href="/dashboard" className="flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-[10px] border border-ink/10 bg-note-butter text-accent-foreground shadow-[0_1px_2px_hsl(var(--shade)/0.12)]">
          <Code2 className="h-5 w-5" />
        </span>
        <span className="text-lg font-bold tracking-tight text-ink">CodeTogether</span>
      </Link>

      <Card className="w-full max-w-md text-center">
        <CardHeader className="space-y-2">
          <CardTitle>Private study group invite</CardTitle>
          <CardDescription>
            Accept this invitation to join the group and appear on its weekly leaderboard.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? (
            <div className="rounded-[10px] border border-note-coral/40 bg-note-coral/10 px-3 py-2 text-sm text-note-coral-deep">
              {error}
            </div>
          ) : null}

          <Button className="w-full" onClick={() => void handleJoin()} disabled={joining || loading}>
            {joining ? "Joining group..." : "Accept and join group"}
          </Button>
          <Link
            href="/groups"
            className="block text-xs text-muted-foreground underline-offset-2 hover:text-ink hover:underline"
          >
            Back to my groups
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
