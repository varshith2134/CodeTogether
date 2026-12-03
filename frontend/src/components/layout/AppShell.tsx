"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Code2,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Trophy,
  User as UserIcon,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { cn, noteTone } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/groups", label: "My Groups", icon: Users },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/progress", label: "My Progress", icon: Activity },
  { href: "/profile", label: "Profile", icon: UserIcon },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname || "/dashboard")}`);
    }
  }, [loading, user, router, pathname]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-ink/15 border-t-ink" />
          <p className="text-sm text-muted-foreground">Loading CodeTogether...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const avatarTone = noteTone(user.id);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <Link href="/dashboard" className="flex items-center gap-3 px-4 py-5">
          <span className="grid h-9 w-9 place-items-center rounded-[10px] border border-ink/10 bg-note-butter text-accent-foreground shadow-[0_1px_2px_hsl(var(--shade)/0.12)]">
            <Code2 className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-base font-bold leading-tight tracking-tight text-ink">
              CodeTogether
            </span>
            <span className="block text-[11px] text-muted-foreground">
              Solve together. Grow together.
            </span>
          </span>
        </Link>

        <nav className="mt-3 space-y-1 px-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname?.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-[10px] px-3 py-2 text-sm font-medium transition-[background-color,color,transform,box-shadow] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)]",
                  active
                    ? "magnet magnet-docked bg-note-butter font-semibold text-accent-foreground"
                    : "text-muted-foreground hover:bg-secondary/70 hover:text-ink"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4",
                    active ? "text-accent-foreground" : "text-muted-foreground"
                  )}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border/80 p-4">
        <div className="mb-3 flex items-center gap-3">
          <span
            className={cn(
              "grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border text-sm font-semibold",
              avatarTone
            )}
          >
            {user.name.slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">{user.name}</p>
            <p className="truncate font-mono text-[11px] text-muted-foreground">
              {user.leetcode_profile ? `@${user.leetcode_profile.username}` : user.email}
            </p>
          </div>
          <ThemeToggle />
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start hover:bg-destructive/10 hover:text-destructive"
          onClick={() => void logout()}
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="hidden w-60 shrink-0 border-r border-border/80 bg-card lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border/80 bg-background px-4 py-3 lg:hidden">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg border border-ink/10 bg-note-butter text-accent-foreground">
              <Code2 className="h-4 w-4" />
            </span>
            <span className="font-bold tracking-tight text-ink">CodeTogether</span>
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Toggle navigation"
              onClick={() => setMobileOpen((prev) => !prev)}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </header>

        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div className="fixed inset-0 bg-scrim/60" onClick={() => setMobileOpen(false)} />
            <aside className="relative z-50 w-60 border-r border-border bg-card">
              {sidebarContent}
            </aside>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
