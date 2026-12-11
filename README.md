# CoVay — Xianxia Fantasy Go (Baduk / Weiqi)

A Chinese Xianxia fantasy Go game built with **React**, **TypeScript**, **Vite**, **Zustand**, **Framer Motion**, and **SVG**, featuring a pure TypeScript Go rules engine, Chinese & Japanese scoring, a 5-tier modular heuristic AI, Practice Mode liberty analyzer, and Replay Records archive.

## Features

- **Xianxia Celestial Realm Aesthetic**: Full-screen owner-supplied Xianxia realm artwork (`src/assets/backgrounds/xianxia-realm.png`), animated mist clouds, drifting cherry blossom petals, golden Qi particles, optional pointer parallax, and full `prefers-reduced-motion` support.
- **Reusable Xianxia Design System**: `PrimaryButton`, `SecondaryButton`, `IconButton`, `OrnatePanel`, `PlayerAvatar`, `PlayerInfo`, `GoldBadge`, `Modal`, `Tooltip`, `NotificationToast`, `LoadingScreen`, backed by CSS custom property tokens (`src/styles/tokens.css`).
- **Interactive SVG Go Board**: Supports **9×9**, **13×13**, and **19×19** (default) with authentic wood/ink-wash parchment themes, imperial gold frame, diamond star points (hoshi), hover/touch placement preview, latest move marker, move numbers, Ko marker, territory overlay, and capture burst animations.
- **Pure TypeScript Go Engine (`src/engine/`)**: Completely decoupled from React. Enforces orthogonal group connectivity (non-diagonal), shared liberties, multi-group captures, suicide prevention, Simple Ko & Positional Superko, pass/double-pass scoring review, dead-stone group toggling, resignation, and deterministic undo.
- **Chinese Area & Japanese Territory Scoring**: Configurable Komi, flood-fill territory visualization, dead-stone removal, and detailed score verdict breakdown.
- **Game Modes**:
  - **Play Against AI**: 5 distinct offline difficulty tiers (Beginner → Expert) featuring tactical capture & atari reading, ladder & ladder-breaker analysis, snapback detection, double-atari, connection/cutting shape heuristics, secured-territory discipline, and selective alpha-beta lookahead with pruning.
  - **Play with Friend**: Local two-player pass-and-play (kept independent of single-player profile statistics).
  - **Practice Mode**: Free stone setup/removal, live group liberty inspection, and capture exploration.
  - **Replay Records**: Move-by-move playback of saved matches and curated classical Go study records, with schema-validated LocalStorage persistence.
  - **Online Match Architecture**: Typed WebSocket/REST integration contract (`src/services/onlineService.ts`) documenting required server-side infrastructure without simulating fake online players.
- **Web Audio Synthesizer (`src/services/audio.ts`)**: Procedural stone placement clacks, capture chimes, UI clicks, victory/defeat fanfares, and optional pentatonic ambient guzheng melody.

## Architecture

```
src/
├── assets/backgrounds/xianxia-realm.png   # Custom Xianxia realm backdrop
├── styles/                                # Design tokens & global styles
├── engine/                                # Pure TypeScript Go rules, scoring, AI & Vitest tests
├── services/                              # Web Audio, LocalStorage, Online multiplayer contract
├── store/                                 # Zustand state stores (App, Game, Replay)
├── components/
│   ├── ui/                                # Reusable Xianxia design system components
│   ├── environment/                       # Background & atmospheric particles layer
│   ├── board/                             # Responsive SVG Go board
│   └── layout/                            # Modals (Settings, Match Setup, Verdict, Online)
└── screens/                               # Main Menu, Game, Replay, Profile, Leaderboard, Collection
```

## Development & Verification

```bash
npm install
npm run dev        # Start Vite dev server
npm test           # Run Vitest Go engine & AI test suite
npm run typecheck  # Strict TypeScript verification
npm run build      # Production build (dist/)
```

## Deployment

Build the static production bundle with `npm run build` and deploy the `dist/` directory to any static host (Vercel, Netlify, Cloudflare Pages, or GitHub Pages).

## Online Multiplayer Backend Status

Online matchmaking and remote multiplayer rooms are architected in `src/services/onlineService.ts` (`OnlineMultiplayerClient`) and await a deployed WebSocket + REST backend (`VITE_COVAY_WS_URL`). Local 2-player, AI, Practice, and Replay modes work fully client-side.
