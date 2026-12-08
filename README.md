<div align="center">

# 🎬 One Take: Love in the ER

**A daily miniature hospital-romance puzzle game running inside an interactive Reddit post on Devvit Web.**

[![Devvit Web](https://img.shields.io/badge/Devvit_Web-0.15.4-FF4500?style=for-the-badge&logo=reddit&logoColor=white)](https://developers.reddit.com/apps/love-in-the-er)
[![React 19](https://img.shields.io/badge/React-19-0F766E?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-1C1917?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Levels Verified](https://img.shields.io/badge/Solver_Verified-7_Scenes-D97706?style=for-the-badge)](#-the-7-verified-scenes)

**[Play Live on r/OneTakeLoveER](https://www.reddit.com/r/OneTakeLoveER/)** · **[Devvit App Portal](https://developers.reddit.com/apps/love-in-the-er)**

</div>

---

## 🎥 Concept

You are the director of a tiny 8-beat hospital romance film.  
Each day at **00:00 UTC**, a new **6×6 miniature ER set** opens on Reddit. Instead of steering in real time, you choreograph **two paths simultaneously**:

1. **● Hero** — weave past rolling gurneys, grab the medicine, and hit your Sweetheart's mark on the final beat.
2. **■ Camera** — sweep the **3×3 warm spotlight frame** over the action (gliding right over rolling beds, but never through walls) to catch every marked **★ Key-Shot Beat**.

Press **🎬 ACTION!** and watch your scene roll in one continuous take. You get **5 takes per day** — best result is ranked by **most stars**, then **fewest takes**.

---

## 🕹️ Rules at a Glance

| Element | Rule |
| :--- | :--- |
| **Set & Beats** | **6×6** grid, **8 beats** (`1..8`). Tap an adjacent open square to move (`U/D/L/R`), or tap the current square to **WAIT** (`W`). |
| **Walls & Beds** | **Walls** block both Hero and Camera. **Rolling beds** follow visible repeating routes; Camera glides over beds, while Hero fails the take on any square share or head-on swap. |
| **3×3 Camera Frame** | Centered on the Camera and automatically clipped at grid edges. |
| **★ Star 1** | Hero picks up the **🩺 Medicine** and survives all 8 beats. |
| **★ Star 2** | Hero ends on the **💘 Sweetheart's** square at the end of **Beat 8 — and never before**. |
| **★ Star 3** | Hero is inside the **🎥 3×3 Camera frame** on **every** marked Key-Shot beat (`★`). |
| **Daily Limit** | **5 takes per post/day**. Score = most stars, then fewest takes. |

---

## 🎨 Visual & UX Craft

- **Handmade Miniature Film Set:** Clapperboard diagonal stripes, warm studio backdrop (`#181412`), cream cardstock floor tiles (`#FAF2E4`), cardboard cross-hatched walls, and custom SVG paper-cutout characters.
- **Mobile-First, Zero Page Scroll:** Fits cleanly inside `100dvh` (`splash.html` inline Poster → `game.html` expanded Set & Review Card) with `≥44px` touch targets.
- **Accessible by Design:** Every entity pairs color with distinct shapes & silhouettes, beat numbers render directly onto both paths, a Beat `0–8` scrubber previews rolling bed positions, and `prefers-reduced-motion` is respected.
- **Contextual First-Play Cues:** Short single-line director hints guide new players without an instruction wall.

---

## 🏗️ Architecture & Security

```mermaid
flowchart LR
  subgraph Client["Reddit Interactive Post (React 19 + Tailwind 4)"]
    Poster["Poster Screen (splash.html)"] -->|requestExpandedMode| Set["6x6 Set + Replay (game.html)"]
    Set --> Review["Review Card + Stats + Share"]
  end

  subgraph Shared["Shared Deterministic Core (src/shared)"]
    Engine["engine.ts (simulateTake, validateLevel)"]
    Solver["solver.ts (BFS + DP 3-Star Prover)"]
    Daily["daily.ts (00:00 UTC Rollover)"]
  end

  subgraph Server["Devvit Hono Backend (src/server)"]
    API["/api/state · /api/take · /api/comment"]
    Sched["/internal/scheduler/daily-post (0 0 * * *)"]
    Redis[("Devvit Redis (nx Locks & Txns)")]
  end

  Client -->|"Moves only (never client scores)"| API
  API --> Engine
  API --> Redis
  Sched --> Daily
  Sched --> Redis
```

### Key Technical Guarantees
- **Server-Authoritative Replay:** The client only submits `{ heroMoves, cameraMoves }`. The Hono server replays them through the shared deterministic `simulateTake()` engine and enforces the 5-take limit atomically using Redis `watch` / `multi` / `exec` transactions.
- **Zero-Duplicate Daily Posts (`00:00 UTC`):** Devvit Scheduler triggers `/internal/scheduler/daily-post` at `0 0 * * *` with a Redis `nx` lock (`daily:lock:<YYYY-MM-DD>`) + `daily:post:<YYYY-MM-DD>` registry. Each post stores `{ sceneNumber, dateKey, levelId }` in `postData` so archived posts stay playable forever.
- **UTC Streak Continuity:** Tracks consecutive UTC days solved, `bestStreak`, `totalSolved`, `totalThreeStars`, and optional `3d+` director flair (`tryUpdateStreakFlair`), while allowing archive replays without inflating or breaking active streaks.
- **Reddit Comment Policy Compliance:** Creating a post pins one distinguished **Director's Slate** prompt comment (`runAs: 'APP'`). Players can optionally post a custom movie title on explicit tap (`runAs: 'USER'` via `SUBMIT_COMMENT`): titled pitches post top-level, while blank score-only shares reply under the pinned slate thread.
- **Zero External APIs & Zero AI:** 100% self-contained deterministic puzzle logic, local JSON scenes, and Devvit-native Redis + Scheduler.

---

## 🧩 The 7 Verified Scenes

Every scene is validated and mathematically proven **3-star solvable** by [solver.ts](src/shared/game/solver.ts) via `npm run verify:levels`:

| Scene | Title | Rolling Beds | Key-Shot Beats | 3-Star Hero Paths | Core Mechanic |
| :---: | :--- | :---: | :---: | :---: | :--- |
| **#01** | *Code Blue Crush* | 1 | `3, 6, 8` | 9 | Wait 1 beat + camera glides over bed |
| **#02** | *Double Shift* | 2 | `2, 5, 8` | 6 | Twin intersecting ward patrols |
| **#03** | *The Waiting Room* | 2 | `3, 6, 8` | 14 | Beat-8-only Sweetheart timing cue |
| **#04** | *Glass Partition* | 2 | `2, 5, 8` | 7 | Split-ward Camera routing around walls |
| **#05** | *Gurney Waltz* | 2 | `3, 5, 8` | 9 | Slipstream chasing without swapping |
| **#06** | *Code Red Close-Up* | 3 | `2, 4, 6, 8` | 4 | Four-beat coverage across 3 gurneys |
| **#07** | *Season Finale: One Take* | 3 | `2, 4, 6, 8` | 1 | Tightest 3-gurney master choreography |

---

## 🛠️ Project Structure

```text
├── devvit.json                  # Devvit Web entrypoints, permissions, menu, triggers, scheduler
├── scripts/
│   └── solve-levels.ts          # CLI solver proving 3-star solvability for all levels
└── src/
    ├── shared/
    │   ├── api.ts               # Typed API contracts & runtime request parsers
    │   ├── game/
    │   │   ├── types.ts         # Grid, beat, move, trace, and score types
    │   │   ├── engine.ts        # Deterministic 6x6 / 8-beat simulation & validation
    │   │   ├── solver.ts        # BFS + DP 3-star puzzle prover
    │   │   └── daily.ts         # 00:00 UTC date rollover & scene index mapping
    │   └── levels/              # scene-01.json .. scene-07.json
    ├── server/
    │   ├── index.ts             # Hono server entrypoint
    │   ├── core/
    │   │   ├── gameStore.ts     # Transactional Redis persistence, streaks, daily locks
    │   │   └── post.ts          # Custom post creation, pinned prompt comment, streak flair
    │   ├── routes/              # api.ts, menu.ts, triggers.ts, scheduler.ts
    │   └── __tests__/           # 21 Node unit tests (engine, solver, store, daily, comments)
    └── client/
        ├── splash.tsx           # Inline Poster view
        ├── game.tsx             # Expanded Set, Replay & Review Card view
        ├── hooks/               # useGameSession.ts
        └── components/          # PosterScreen, StageGrid, ReviewCard, StatsModal, PaperIcons
```

---

## 🚀 Commands

```bash
npm install            # Install dependencies (Node >= 24)
npm run test:types     # TypeScript composite build check
npm run lint           # ESLint across src/
npm run test:unit      # Run 21 unit tests via Node native test runner
npm run verify:levels  # Run solver to verify all 7 scenes can earn 3 stars
npm run build          # Build dist/client and dist/server/index.cjs
npm run dev:local      # Local browser preview at http://localhost:5173/splash.html
npx devvit playtest    # Live playtest on Reddit
```

---

## 📜 License

BSD-3-Clause — see [LICENSE](LICENSE).
