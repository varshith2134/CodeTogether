# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A small group of friends (roughly a handful to a dozen) who practice LeetCode together. They know each other personally, join by invitation, and check in repeatedly during the week to compare progress. Primary job: stay consistent with problem-solving practice and enjoy friendly, private competition — not a public or gamified-loud experience.

## Product Purpose

CodeTogether is a private, collaborative LeetCode study platform. It lets friends track individual LeetCode progress, form invite-only groups, and compete on transparent weekly leaderboards backed by historical snapshots. Success means members practice more consistently and trust the numbers because scoring is fair and explainable.

## Positioning

A private, invite-only study circle rather than a public competitive platform. Each group's weekly leaderboard is computed from real LeetCode submission history — unique accepted problems per week, counted in the group's own timezone — and it explicitly marks "incomplete coverage" instead of guessing missing activity as zero.

## Operating Context

Members connect their LeetCode username, then manually refresh/sync stats (with a cooldown). They browse an overview dashboard, per-group weekly leaderboards (with prior-week history), personal progress charts, profile, and settings. Groups carry a timezone and weekly target; invites are shareable codes with expiry/max-uses. No real third-party user data is bundled — displayed data is member-generated or synthetic seed data.

## Capabilities and Constraints

Confirmed features to preserve (verbatim from the user: "All features & flows"):

- Email/password auth with httpOnly cookie sessions.
- LeetCode username connect plus manual sync (cooldown, coverage tracking).
- Per-group weekly leaderboards with historical snapshots and complete/incomplete coverage flags.
- Personal stats and history charts (heatmap, difficulty, weekly trend, snapshot trend).
- Groups: create, invite codes (expiry/max uses), join, member management, roles.
- Profile and settings (name, avatar, timezone, weekly target).

Technical constraints: existing Next.js (App Router) + TypeScript + Tailwind + Recharts + Lucide frontend; FastAPI + PostgreSQL backend; self-hostable via Docker (currently Oracle free tier). Redesign restyles within this stack and must not remove or rename core flows.

## Brand Commitments

The name "CodeTogether" and the tagline "Solve together. Grow together." are established in code and docs. Current copy is friendly, peer-to-peer, and low-hype (evidence, not a user-set constraint). No logo assets exist beyond a code icon.

## Evidence on Hand

No real testimonials, benchmarks, customer logos, or press. All in-product data is member-generated or synthetic seed data and must not be presented as real. No brand photography or dedicated logo asset exists.

## Product Principles

- Privacy and trust over virality: private groups, transparent, explainable scoring.
- Honest data: surface coverage gaps rather than inferring zeros.
- Motivation through peers, not loud gamification.
- Frictionless weekly check-in: fast to see progress and act.
