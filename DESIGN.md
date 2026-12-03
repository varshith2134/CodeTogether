# CodeTogether — DESIGN.md

## World: Fridge Door

A shared fridge door in a friend group's kitchen. Enamel-white ground, paper-white
cards pinned to it, a butter-yellow magnet strip for the current stop, and honest
handwriting where numbers belong. The product is a private LeetCode study group of
a few friends; the UI is the board on that fridge — not a startup dashboard.
At night the same kitchen exists as Night Kitchen: deep slate ground, dark card
stock, the same magnets at adjusted lightness.

Mode: **Operate**. Precision and restraint carry the ambition; the world enters
through type, palette, density, and exactly one signature move.

## Signature move — magnet chip

The magnet is the one load-bearing gesture of the world:

- **Nav**: the active route docks a butter magnet into the sidebar
  (`.magnet.magnet-docked` in `AppShell`).
- **Stat cards**: weekday chips are magnets — ink when a problem was solved that
  day, dashed outline when empty.
- **Leaderboard**: rank 1 is a butter magnet, rank 2 ink, rank 3 coral tint.
- Every magnet shares `rounded-[10px]`, a 1px ink/10 edge, a 1px paper shadow,
  and a 1px "dock" translate on press/active. Hover lift is 160ms, and all
  transitions are disabled under `prefers-reduced-motion`.

Magnets mark *position and counts*, never decoration. If a surface has nothing
to pin down, it gets no magnet.

## Tokens

Defined as HSL CSS variables in `frontend/src/app/globals.css`, mapped in
`tailwind.config.js`. Two schemes share one token set: **Fridge Door** (light,
the default) and **Night Kitchen** (`.dark`) — the same board with the kitchen
lights off. The toggle lives in the sidebar footer and the mobile header, stores
its choice in `localStorage` (`codetogether_theme`), and falls back to the OS
preference; an inline script in `layout.tsx` applies it before first paint.

| Token | Value | Use |
| --- | --- | --- |
| `background` | `198 18% 94%` | Enamel ground |
| `foreground` / `ink` | `213 14% 15%` | Body text, edges, primary button |
| `ink-contrast` | `0 0% 100%` | Text on ink-filled surfaces (dark scheme: the reverse) |
| `card` | `0 0% 100%` | Paper cards |
| `border` / `input` | `205 16% 84%` / `205 16% 79%` | Card edges, field edges |
| `muted-foreground` | `214 11% 37%` | Secondary copy (≥4.5:1 on paper and ground) |
| `note-butter` | `46 100% 60%` | Signature magnet, selection, highlight |
| `note-sky` | `204 94% 55%` | In-progress figures |
| `note-coral` | `9 96% 63%` | Hard difficulty, rank 3 tint |
| `note-mint` | `158 52% 42%` | Complete / met / resolved |
| `destructive` | `6 62% 41%` | Destructive text and edges (sign out, remove member) |
| `shade` / `scrim` | ink in light, black in dark | Shadows and the mobile drawer scrim |

Deep variants (`note-*-deep`) exist for text sitting on tinted backgrounds so
contrast stays above 4.5:1. In the dark scheme they invert to light tints, and
`note-butter` keeps `accent-foreground` (a fixed dark ink) as its text color —
never `ink`, which flips. Night Kitchen ground is `220 22% 8%` (deep slate, not
black); cards lift to `220 16% 12%` dark card stock.

## Type

- **Space Grotesk** (`--font-grotesk`) — UI and display. Headings use
  `text-wrap: balance`.
- **JetBrains Mono** (`--font-jetbrains`) — every figure: counts, streaks,
  percentages, handles, slugs, timestamps, sync times, invite tokens. Figures
  also carry `.tnum` so columns align. Mono is never used for prose.

## Components

- **Card** (`frontend/src/components/ui/card.tsx`) — white paper, `rounded-xl`,
  1px `ink/10` edge, 1px paper shadow. Never nested inside another card.
- **Button** (`frontend/src/components/ui/button.tsx`) — ink fill is primary;
  `outline` is the default secondary; `destructive` is an outlined red that only
  appears on genuinely destructive actions, isolated in its own column
  (`groups/[id]` member rows, settings sign-out).
- **Badge** (`frontend/src/components/ui/badge.tsx`) — small note-tinted chips
  (`Complete`, `Partial`, difficulty, role). `Partial` always means "coverage is
  incomplete", never "sort of done".
- **Input** — 10px radius, inset paper shadow, ink focus ring.

## Charts

Charts are data, so they are allowed to speak plainly:

- Weekly bars: sky `hsl(var(--note-sky))`, 4px top radius, `maxBarSize 44`,
  dashed `hsl(var(--border))` horizontal grid, ink tooltip with `ink-contrast`
  text.
- Difficulty: a single stacked bar (mint / butter / coral) plus mono rows —
  no donuts.
- Heatmap: mint intensity chips with visible edges; the total count in mono.
- Snapshot trend: sky area with `hsl(var(--note-sky-deep))` stroke, 22% → 0 fill.
- Chart chrome (grid, ticks, cursor) reads from tokens and needs no dark
  overrides.

## Honesty rules

- Coverage is a first-class state: `Partial` badges, a coverage banner on the
  group page, and `coverage_note` in the badge title. Partial runs are never
  rounded up into full completion.
- Weeks run Monday–Sunday in the group's timezone; all week labels say so.

## Layout

- Fixed 240px paper sidebar on ≥lg; drawer with `scrim` wash below. Content
  column `max-w-6xl`, 24px gutters, 8px rhythm. Theme toggle in the sidebar
  footer beside the account and in the mobile header.
- Tables keep `min-w-[780px]` and scroll horizontally rather than crush columns.

## Copy

Concrete, second person, no exclamation marks, no marketing superlatives.
"Refresh LeetCode stats", "Create invite link", "Sync your LeetCode account".
Empty states say what will appear once there is data.
