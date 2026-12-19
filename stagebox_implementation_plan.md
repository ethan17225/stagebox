# `IMPLEMENTATION_PLAN.md` — **STAGEBOX** (3D-Enhanced Web Party Game)

**Project Codename:** `stagebox`  
**Product Concept:** A tactile, zero-friction, 3D-enhanced browser party game housing **Silent Charades** and **Alphabetical One-Word Clues** inside a cohesive, retro-modern physical game-show aesthetic, engineered for seamless desktop living-room play and mobile pass-and-play at 60fps.  
**Target Audience:** Personal / local group play (2–8 teams), mobile pass-and-play first or angled single-laptop play. Zero accounts, zero backend dependencies, 100% client-side standard web app.

---

## 1. Web & Mobile Game Best Practices Research

Before writing application code, the coding agent must enforce these engineering constraints derived from production browser games, mobile WebGL benchmarks, and cross-browser audio/touch quirks.

### 1.1 Browser Party Game UX Principles
* **Sub-15-Second Time-to-First-Round:** Local party games die during setup. Default teams (2 ready-to-go teams with distinct colors/totems) and sensible default rules must be pre-populated so tapping **Play Now** starts a round immediately, while deeper customization sits one tap away.
* **Anti-Peek Information Hygiene:** Pass-and-play games break if the next Actor—or a Guesser glancing at the screen—sees the secret word prematurely. Every turn transition requires an opaque, high-contrast **Privacy Curtain** coupled with an explicit intentional gesture (**Press & Hold 400ms** or **Slide to Reveal**) so stray taps during phone handoffs never leak words.
* **Forgiving Host Recovery:** Party play is chaotic—accidental double-taps, shouting an answer 0.2s after the buzzer, or skipping by mistake happen constantly. Build two safety nets:
  1. **Live Undo Toast** (non-blocking 4-second chip or `Z` hotkey) to revert the last action mid-round.
  2. **Post-Round Audit Ledger** (in the Round Recap screen) where every word played that round is listed as an interactive toggle pill (`Correct` / `Passed` / `Voided`) that recalculates round points live before committing to the scoreboard.
* **Anti-Repeat Word Cycling:** Never sample purely at random (`Math.random()`). Track played `wordId`s per mode in `IndexedDB` with a Least-Recently-Used (LRU) deck shuffle so a word never repeats until the entire active pool is exhausted.

### 1.2 Mobile 3D / WebGL Performance & Thermal Budgets
Mobile GPUs (especially mid-range Android Adreno/Mali and Safari iOS WebGL contexts) throttle aggressively under sustained high fill-rate or shader complexity. Enforce strict hard ceilings:

| Resource Metric | Mobile Budget (Hard Cap) | Desktop Budget | Implementation Rule |
| :--- | :--- | :--- | :--- |
| **Draw Calls / Frame** | `≤ 35` | `≤ 80` | Merge static stage props; use `THREE.InstancedMesh` for confetti, stage lights, and particles. |
| **Total Scene Triangles** | `≤ 25,000` | `≤ 80,000` | Use clean procedural low-poly geometry (`< 800` tris per team totem; beveled boxes/cylinders with smooth normals). |
| **Pixel Ratio (`dpr`)** | `Math.min(dpr, 1.5)` | `Math.min(dpr, 2)` | Pass `dpr={[1, 1.5]}` on mobile + `<PerformanceMonitor>` from `@react-three/drei` to dynamically step DPR down to `1.0` if FPS dips below 50. |
| **Dynamic Shadows** | **0 real-time shadow maps** on mobile | 1 soft shadow map (`1024px`) | Use `<ContactShadows frames="{1}"/>` (baked once) or radial gradient shadow blobs beneath totems/cards on mobile. |
| **Post-Processing** | **Disabled on mobile** | Optional subtle Bloom | Avoid `EffectComposer` on mobile; simulate glow using additive sprite halos or emissive materials. |
| **Asset Payload** | `0 KB` external `.glb` on initial load | Same | Construct all 3D models (cards, stage dial, trophies, 8 team totems) procedurally in code via Three.js primitives + custom `ExtrudeGeometry`/`LatheGeometry`. Zero network latency, instant boot, full dynamic team color tinting. |
| **Canvas Lifecycle** | Single persistent `<Canvas>` | Same | Mount **one** WebGL context at root and swap/animate scene rigs across routes. Never unmount/remount `<Canvas>` between screens (prevents iOS Safari WebGL context loss). |
| **Battery / Thermal Save** | Adaptive frameloop | Same | Pause non-essential idle animations when `document.hidden === true`; throttle idle hub animations when untouched for 60s. |

### 1.3 Touch Ergonomics & Mobile Browser Quirks
* **Thumb-Zone Architecture:** Place primary active-round actions (**PASS** left, **CORRECT** right) in the bottom 30% of the viewport with minimum `64px × 64px` hit targets and at least `16px` separation to eliminate cross-taps.
* **Kill Browser Gesture Interference:** Apply `touch-action: none` and `overscroll-behavior: none` on the active game card stage and root container so horizontal card swipes do not trigger iOS Safari edge-back navigation or Android pull-to-refresh.
* **Safe-Area Respect:** Wrap all fixed HUD headers and bottom controls with `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)` plus `100dvh` (never `100vh`) so mobile browser address bars never clip action buttons.
* **Screen Wake Lock API:** Acquire `navigator.wakeLock.request('screen')` upon entering the Active Round or Privacy Curtain; automatically re-acquire on `document.addEventListener('visibilitychange', ...)` and release on return to Hub. Gracefully no-op on unsupported browsers.
* **Tap Debounce & Swipe Hysteresis:** Enforce a `320ms` input lock after any Correct/Pass registration to prevent accidental double-triggers. For card swipes, require either horizontal displacement `> 30%` of viewport width OR fling velocity `> 600px/s`; otherwise spring smoothly back to center.

### 1.4 Web Audio API & Browser Autoplay Handling
iOS Safari and Chromium block `AudioContext` until an explicit user gesture occurs, and iOS mutes `<audio>` elements when the physical hardware silent switch is on unless Web Audio API is routed properly.
* **Singleton Lazy Unlock:** Instantiate `AudioContext` lazily on the very first `pointerdown` or `keydown` event anywhere in the app (`if (ctx.state === 'suspended') ctx.resume()`).
* **Silent-Buffer Warmup (iOS Safari Fix):** On first unlock, schedule a 1-sample silent `AudioBufferSourceNode` to permanently unlatch iOS WebAudio playback for the session.
* **Zero-Asset Procedural Synthesis:** Synthesize all SFX via Web Audio oscillators, filtered noise bursts, and gain envelopes (`exponentialRampToValueAtTime`). Benefits: `< 5 KB` total footprint, 0ms decode lag, pitch-shiftable streak combos, and zero network audio fetches.
* **Audio Clock Precision:** Schedule countdown ticks and drumrolls against `audioCtx.currentTime` rather than `setTimeout` to prevent audible jitter during frame drops.

---

## 2. Recommended AI Agent Skills

Before executing the implementation roadmap, equip the AI coding agent with the following specialized skills (via skill registry, local `.claude/skills` / `.agent/skills` folders, or system prompt playbooks). Each skill prevents a specific failure mode common to LLM-generated 3D web apps.

| Recommended Skill | Domain Focus | Concrete Value & Guardrails Enforced | When to Invoke |
| :--- | :--- | :--- | :--- |
| **`frontend-design`** (Anthropic / bespoke UI craft) | Visual direction, typography, color systems, anti-slop aesthetics | Eliminates generic SaaS boilerplate (inter/system fonts, flat Tailwind cards, purple gradients). Enforces tactile surface treatments, intentional color hierarchy, bold display typography, and high-contrast living-room legibility. | M1 (Design System), M3 (Hub/Setup UI), M4 (Active Round HUD) |
| **`react-three-fiber` / `threejs-performance`** | R3F v9, Three.js geometry, instancing, shaders, DPR tuning | Prevents common R3F footguns: calling `setState` inside `useFrame`, allocating `new THREE.Vector3()` per frame (GC stutter), un-disposed geometries/materials, excessive draw calls, and multi-canvas context loss on iOS. | M2 (3D Stage & Totems), M4 (3D Card), M6 (3D Podium & Confetti) |
| **`motion-choreography`** (Framer Motion / Spring Physics) | Spring physics, layout transitions, gesture mechanics | Enforces interruptible physics springs (`stiffness`, `damping`, `mass`) over linear CSS fades, `AnimatePresence` exit orchestration, gesture drag/velocity thresholds, and `prefers-reduced-motion` fallbacks. | M3–M6 (Privacy Curtain, Card Swipes, Scoreboard, Podium) |
| **`web-design-guidelines`** (Vercel / UI & A11y audit) | Responsive ergonomics, focus/keyboard a11y, touch targets, safe areas | Audits `100dvh` mobile viewports, `env(safe-area-inset-*)`, ARIA live regions for screen-reader/timer announcements, keyboard focus trapping in modals, and contrast ratios (`≥ 4.5:1`). | M3, M4, M7 (Pre-release QA) |
| **`react-state-architecture`** (Zustand / XState / TypeScript) | Deterministic state machines, strict typing, selector memoization | Prevents timer drift, stale React closures inside intervals, race conditions between timer expiry and final taps, and unnecessary 3D scene re-renders via atomic Zustand selectors. | M1 (Core State Engine & Persistence), M4 (Round FSM) |
| **`web-audio-synthesis`** (Procedural DSP & Game Juice) | Oscillators, ADSR envelopes, filter sweeps, limiter chains | Guides musical interval design (pentatonic streak ladders), DynamicsCompressorNode master bus limiting (prevents clipping on overlapping SFX), and iOS unlock lifecycles. | M2 (Audio Engine), M5–M6 (Urgency & Podium Fanfare) |
| **`playwright-e2e-mobile`** | Automated cross-viewport testing & WebGL verification | Verifies portrait mobile (`390×844`), landscape mobile (`844×390`), and desktop (`1440×900`) layouts, keyboard shortcuts, localStorage/IndexedDB persistence, and zero console/WebGL errors. | M7 (Verification & Polish) |

---

## 3. Creative Direction & UX Flows

### 3.1 Visual Identity: **"Tactile Studio Tabletop"**
A joyful, bold, physical-hardware aesthetic inspired by mid-century television game shows (*What's My Line?* meets *Nintendo Switch Sports* & Dieter Rams industrial design). Think chunky matte-vinyl buttons with physical 3D press depth, warm alabaster studio lighting, bold geometric typography, and colorful sculpted tabletop totems.

* **Anti-Patterns Strictly Banned:** No dark-mode neon purple/cyan gradients, no glassmorphic blur soup over busy backgrounds, no thin 1px gray SaaS borders, no tiny 12px labels during active gameplay.
* **Tactile Surface Language:**
  * Elevated surfaces use **chunky hard-edge bottom shadows** (`box-shadow: 0 6px 0 var(--ink-shadow)`) that compress to `translateY(4px); box-shadow: 0 2px 0` on `:active`.
  * Rounded physical radii (`16px` buttons, `24px` cards, `9999px` pill badges) paired with crisp `2.5px` ink outlines (`#1B1A24`) for high-visibility silhouette readability from 12 feet away.

### 3.2 Typography System
Load expressive Google Fonts (with **both `latin` and `vietnamese` unicode subsets** explicitly loaded via `@fontsource` or Google Fonts so Vietnamese diacritics never fall back to a mismatched system font):
* **Display / Word Cards / Scores:** **`Bricolage Grotesque`** (weights 700, 800, `latin` + `vietnamese`) — quirky, friendly, ultra-legible display grotesque with punchy terminals.
* **UI Controls / Lists / Metadata:** **`Plus Jakarta Sans`** (weights 500, 600, 700, `latin` + `vietnamese`) — crisp geometric clarity at small sizes and clean Vietnamese meaning subtitles.
* **Timers / Tabular Counters:** **`JetBrains Mono`** (weight 700, `font-variant-numeric: tabular-nums`) — rock-solid non-jittering countdown digits and A→Z letter badges.

**Living-Room Fluid Sizing Rules:**
* Active Secret Word: `clamp(2.5rem, 8vw, 6.5rem)` with automatic step-down scaling if word length `> 14` characters so words never overflow or hyphenate awkwardly.
* Vietnamese Meaning Subtitle (`meaningVi`): `clamp(1.125rem, 3vw, 2rem)` in `Plus Jakarta Sans` weight 600 directly below the English secret word (togglable via quick HUD/Settings toggle `showVietnameseMeaning`, default `true`).
* Countdown Timer: `clamp(2.25rem, 5vw, 4.5rem)` tabular bold.

### 3.3 Color System (CSS Custom Properties)

| Token | Hex | Role |
| :--- | :--- | :--- |
| `--stage-cream` | `#FBF7EE` | Primary warm daylight studio backdrop (Hub, Setup, Recap) |
| `--stage-theater` | `#181924` | High-focus darkened studio backdrop (Privacy Curtain, Podium Finale) |
| `--surface-card` | `#FFFFFF` | Tactile word card & modal face |
| `--ink-primary` | `#1B1A24` | Crisp near-black typography & tactile outlines |
| `--ink-muted` | `#5E5C6E` | Secondary descriptions & hints |
| `--action-correct` | `#12B76A` | Emerald green (Correct button, checkmarks, streak glow) |
| `--action-pass` | `#FF9F1C` | Warm marigold amber (Pass/Skip button, warnings) |
| `--action-urgent` | `#F04438` | Studio vermilion red (Final 10s pulse, buzzer, destructive actions) |
| `--accent-gold` | `#FFB800` | 1st-place trophy, streak crowns, active letter highlight |
| `--accent-charades` | `#FF5A5F` | Game 1 signature coral badge |
| `--accent-alpha` | `#2E6BFF` | Game 2 signature cobalt badge |

**8 Distinct Team Colorways** (high luminance contrast against both cream and theater stages):
1. Vermilion (`#F04438`)  2. Cobalt (`#2E6BFF`)  3. Emerald (`#10B981`)  4. Marigold (`#F59E0B`)  5. Magenta (`#EC4899`)  6. Teal (`#06B6D4`)  7. Tangerine (`#F97316`)  8. Violet (`#7C3AED`)

### 3.4 3D Scene Concepts (Single Unified `<StageCanvas/>`)
One persistent React Three Fiber `<Canvas>` sits behind the UI (`position: fixed; inset: 0; z-index: 0`), with the camera smoothly interpolating between **5 choreographed 3D Director Presets** based on the current game state:

1. **`HUB_STAGE` (Play Hub):** Warm studio floor with a slowly rotating circular turntable displaying all active teams' **3D Sculpted Totems** (procedural low-poly toys: *Rocket, Crown, Bolt, Star, Robot, Dino, Gem, Duck*) arranged in a playful ring, gently bobbing with soft baked contact shadows.
2. **`CURTAIN_STAGE` (Privacy Curtain):** Camera shifts tight; dark velvet-matte 3D theater curtains/louvers sweep closed across the viewport while the upcoming team's 3D Totem steps into a warm front spotlight, bouncing excitedly.
3. **`ROUND_STAGE` (Active Gameplay):**
   * **3D Tactile Word Plinth / Card:** Center-stage interactive 3D rounded card slab (`RoundedBox`) synchronized with gesture drag physics (tilting in 3D pitch/roll as you swipe left/right, flipping 180° on reveal, launching off-screen with a burst of 3D stars on Correct or tumbling softly left on Pass). *Note: Crisp secret-word typography is rendered via an HTML overlay matrix-synced to the card's transform (or crisp `<Html transform>` / high-res canvas texture) so text remains razor-sharp at any DPI and accessible.*
   * **3D Countdown Ring / Studio Arc:** A chunky 3D segmented ring/bezel framing the upper stage whose lit segments deplete clockwise. In the final 10 seconds, segments shift `#FF9F1C → #F04438` and pulse radially in sync with the heartbeat synth.
   * **Game 2 Alphabetical Carousel (Exclusive to Alpha Clues):** A floating 3D metallic/clay letter tile (`A` → `Z`) orbiting near the top of the card that physically spins and swaps out with a mechanical clack every time the letter advances.
   * **Streak Reactivity:** At `3+` consecutive correct answers, warm studio rim-lights intensify, the camera subtly eases in `4%`, and floating golden sparkle particles drift upward.
4. **`RECAP_STAGE` (Round Recap):** Camera pulls back to a relaxed studio angle; the current team's totem celebrates (jumps/spins proportional to points scored) beside a subtle glowing floor ring.
5. **`PODIUM_STAGE` (Kahoot-Style Endgame):** Dramatic darkened studio theater (`#181924`). Three tiered brushed-clay/metallic pedestals (`#CD7F32` bronze, `#D0D5DD` silver, `#FFB800` gold) emerge smoothly from the floor in reverse sequence: **3rd → 2nd → dramatic pause → 1st**. Sweeping volumetric-style cone spotlights lock onto each winner as their 3D Team Totem lands with squash-and-stretch physics. A gleaming, spinning 3D **Championship Cup** descends above #1 as 250 instanced 3D confetti ribbons burst across the screen.

### 3.5 Screen-by-Screen User Flows

```text
[1. PLAY HUB] ──(Select Mode: Charades OR Alpha Clues)──► [2. QUICK SETUP DRAWER / PANEL]
     │  (Instant "Quick Play" button skips Setup)                  │
     │  (Manage Teams / Word Studio / History modals)              │ (Start Match)
     ▼                                                             ▼
[3. PRIVACY CURTAIN] ◄────────────────────────────────────┐
     │  "Pass device to [Team] • Actor Only!"             │
     │  Shows: Round X/Y, Team Totem, Mode Rules,         │
     │  Next Letter (Game 2), [HOLD TO REVEAL]            │
     ▼                                                    │
[4. ACTIVE ROUND]                                         │
     │  3D Word Card + Timer Ring + Correct / Pass        │
     │  Controls: Pause, Live Undo, Mute, Shortcuts       │
     │  Final 10s Urgency Pulse → Buzzer (0.0s)           │
     ▼                                                    │
[5. ROUND RECAP & HOST AUDIT]                             │
     │  Word-by-word list (tap any pill to override       │
     │  Correct/Pass/Void) + Live Team Standings          │
     ├──(More turns remaining)────────────────────────────┘
     │
     ▼ (Match Complete OR Host triggers "End & Podium")
[6. KAHOOT-STYLE PODIUM FINALE]
     │  Choreographed 3rd → 2nd → 1st 3D Reveal
     │  Trophy + Confetti + Fanfare
     ├── [Rematch (Same Settings)] ──► [3. PRIVACY CURTAIN]
     └── [Back to Hub] ──────────────► [1. PLAY HUB]
```

#### Adaptive Desktop vs. Mobile Behavior
* **Mobile Pass-and-Play (Primary, `< 768px`):** Portrait-first ergonomic layout. Top slim HUD bar (Team pill, Timer, Pause/Mute/VI toggle). Center 55% = Interactive 3D Swipeable Card + Secret Word (+ Vietnamese meaning subtitle). Bottom 30% = Giant split tactile buttons (`PASS` left amber, `CORRECT` right emerald) + small floating Undo pill above. Landscape mode shifts controls cleanly to left/right thumb rails flanking the centered card.
* **Single-Laptop Angled-Screen Play (Secondary, `≥ 1024px`):** Clean widescreen 3D studio stage with enlarged typography legible from a few feet away when angled toward the Actor. Persistent subtle keyboard shortcut footer with zero hotkey conflicts (`[Space] Correct  •  [S] Pass  •  [Z] Undo  •  [P] Pause  •  [M] Mute`).

---

## 4. Tech Stack & Architecture

### 4.1 Recommended Stack (Optimal for Local-First 60fps 3D)

| Layer | Choice | Rationale |
| :--- | :--- | :--- |
| **Build & Bundler** | **Vite 6 + TypeScript 5 (Strict)** | Instant HMR, zero SSR hydration overhead, clean static bundle deployable anywhere as a standard client-side web app. (Avoids Next.js RSC complexity that adds zero value to a local-first WebGL game.) |
| **UI Framework** | **React 19** | Seamless ecosystem alignment with React Three Fiber v9 and Framer Motion. |
| **3D Engine** | **Three.js + `@react-three/fiber` (v9) + `@react-three/drei`** | Declarative scene graph, built-in `PerformanceMonitor`, `ContactShadows`, `RoundedBox`, and zero-boilerplate resize/DPR management. |
| **2D Motion & Gestures** | **`motion` (Framer Motion) + `@use-gesture/react`** | Interruptible spring physics for UI modals/curtains + precision touch drag/velocity recognition for mobile card swiping. |
| **Styling** | **Tailwind CSS v4 + CSS Design Tokens** | Fast responsive utilities paired with custom tactile shadow/press utility classes. |
| **State Management** | **Zustand v5 (with `subscribeWithSelector`)** | Atomic selectors prevent 60fps timer/card updates from re-rendering unrelated UI trees; directly readable inside R3F `useFrame` via `store.getState()` with zero React overhead. |
| **Persistence** | **`localStorage` + `Dexie.js` (IndexedDB)** | `localStorage` for synchronous instant-boot settings/active session snapshot; `Dexie.js` for structured word packs, custom lists, anti-repeat LRU logs, and match history. |
| **Icons** | **`lucide-react`** | Clean rounded stroke icons for HUD chrome (distinct from the 3D sculpted team totems). |
| **Audio** | **Custom Web Audio API Engine** (zero external audio library) | Eliminates Howler.js bloat; full procedural control over streak pitch ladders, urgency heartbeat, and fanfare chords. |
| **Testing** | **Vitest + Playwright** | Unit tests for FSM, scoring, alphabetical progression, and LRU word shuffling; Playwright for desktop & mobile viewport verification. |

### 4.2 Folder Structure

```text
stagebox/
├── public/
│   └── favicon.svg
├── src/
│   ├── main.tsx
│   ├── App.tsx                       # Root shell: Persistent <StageCanvas /> + UI Overlay Router
│   ├── styles/
│   │   ├── tokens.css                # Color, shadow, radius, fluid type CSS variables
│   │   └── tactile.css               # 3D button depression, urgency pulse keyframes
│   ├── types/
│   │   ├── game.ts                   # GameMode, Team, RoundConfig, MatchState, WordEntry
│   │   └── audio.ts                  # SfxId, AudioSettings
│   ├── data/
│   │   ├── words-charades.ts         # Curated themed Charades packs (Classics, Actions, Pop Culture, Animals, Everyday; 300+ words w/ Vietnamese meanings)
│   │   └── words-alpha.ts            # Curated themed A–Z packs (min 18 strong words PER letter A–Z, w/ category, difficulty & Vietnamese meanings)
│   ├── persistence/
│   │   ├── db.ts                     # Dexie.js IndexedDB schema (wordPacks, history, wordUsage)
│   │   ├── localPrefs.ts             # Typed localStorage wrapper (audio, teams, lastConfig)
│   │   └── wordDeckService.ts        # LRU anti-repeat deck builder & A→Z progression resolver
│   ├── store/
│   │   ├── useGameStore.ts           # Main Finite State Machine + Match/Round actions + Undo stack
│   │   ├── useTeamStore.ts           # Persistent Teams CRUD, reordering, colors, totems
│   │   └── useSettingsStore.ts       # Audio volume/mute, haptics, reduced-motion, host shortcuts
│   ├── engine/
│   │   ├── timerController.ts        # Drift-free performance.now() RAF timer loop + pause accounting
│   │   ├── audioEngine.ts            # Singleton Web Audio API procedural synthesizer
│   │   ├── haptics.ts                # Safe navigator.vibrate patterns
│   │   └── wakeLock.ts               # Screen Wake Lock API manager with visibility re-acquire
│   ├── three/
│   │   ├── StageCanvas.tsx           # Persistent R3F <Canvas> + PerformanceMonitor + ErrorBoundary
│   │   ├── CameraRig.tsx             # Smooth damped camera preset transitions + streak/urgency reactions
│   │   ├── LightingRig.tsx           # Dynamic studio lights (daylight, theater spotlight, red urgency pulse)
│   │   ├── models/
│   │   │   ├── TeamTotem.tsx         # 8 procedural low-poly 3D mascots with dynamic color tinting
│   │   │   ├── WordCard3D.tsx        # Physical 3D rounded card slab synced to swipe/flip state
│   │   │   ├── CountdownRing3D.tsx   # Segmented 3D arc depleting smoothly with timer progress
│   │   │   ├── AlphaTile3D.tsx       # Rotating 3D letter block for Game 2 (A → Z)
│   │   │   ├── Trophy3D.tsx          # Procedural gold championship cup
│   │   │   └── ConfettiBurst3D.tsx   # InstancedMesh 250-piece GPU-light celebratory confetti
│   │   └── scenes/
│   │       ├── HubScene.tsx          # Rotating team totem turntable
│   │       ├── CurtainScene.tsx      # 3D stage curtains + spotlighted active team totem
│   │       ├── RoundScene.tsx        # Card plinth + countdown ring + streak particles
│   │       └── PodiumScene.tsx       # Animated 3rd→2nd→1st tiered pedestals + spotlights + trophy
│   ├── components/
│   │   ├── ui/                       # TactileButton, ModalSheet, SegmentedControl, TogglePill
│   │   ├── hud/                      # TopBar (Mute/Volume, Pause, Home, Shortcuts)
│   │   ├── hub/                      # PlayHub, ModeCard, TeamRosterEditor, WordPackManager, HistoryModal
│   │   ├── setup/                    # MatchSetupSheet (rules, timer, passes, A–Z range, difficulty)
│   │   ├── round/                    # PrivacyCurtain, ActiveRoundOverlay, SwipeCardSurface, UndoToast, PauseModal
│   │   ├── recap/                    # RoundRecap, WordAuditList, LiveStandingsBar
│   │   └── podium/                   # PodiumOverlay, WinnerBanner, MatchStatsCard
│   └── hooks/
│       ├── useKeyboardShortcuts.ts   # Desktop hotkeys with input-focus guard
│       └── useDeviceCapabilities.ts  # Mobile detection, reduced-motion, touch vs pointer
└── tests/
    ├── unit/                         # FSM, scoring, alpha progression, LRU deck tests
    └── e2e/                          # Playwright desktop + mobile full-match walkthroughs
```

### 4.3 Deterministic Game & Timer State Machine

All match progression is governed by a strict Finite State Machine inside `useGameStore.ts`. Invalid transitions are ignored cleanly.

```typescript
export type AppPhase =
  | 'HUB'
  | 'SETUP'
  | 'PRIVACY_CURTAIN'
  | 'ROUND_ACTIVE'
  | 'ROUND_PAUSED'
  | 'ROUND_RECAP'
  | 'SUDDEN_DEATH'
  | 'PODIUM_SEQUENCE'
  | 'PODIUM_FINAL';

export type GameMode = 'CHARADES' | 'ALPHA_CLUES';

export interface WordEntry {
  id: string;
  text: string;
  meaningVi?: string;              // Natural Vietnamese translation (optional in custom packs)
  category: string;                // e.g., 'Classics' | 'Actions' | 'Pop Culture' | 'Animals' | 'Everyday'
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  letter?: string;                 // Starting A–Z letter (populated for ALPHA_CLUES)
}

export interface MatchRules {
  mode: GameMode;
  roundDurationSec: number;        // 30 | 45 | 60 | 90 | 120 | custom (15–300)
  roundsPerTeam: number;           // 1–10 (ignored when alphaEndCondition === 'COMPLETE_ALPHABET')
  passLimitPerRound: number | null;// null = unlimited, or 0..10
  pointsPerCorrect: number;        // default: 1
  streakBonusThreshold: number;    // default: 3 (0 = disabled)
  streakBonusPoints: number;       // default: 1 extra point per streak milestone
  passPenaltyPoints: number;       // default: 0 (configurable: 0 or -1)
  difficultyTiers: ('EASY' | 'MEDIUM' | 'HARD')[];
  selectedPackIds: string[];
  // Game 2 (Alphabetical One-Word Clues) specific rules:
  // Core rule: Secret word starts with the active A→Z letter; clue-giver gives any single-word clue (Password-style).
  // Progress is tracked independently per team.
  alphaRangeStart: string;         // default: 'A'
  alphaRangeEnd: string;           // default: 'Z'
  alphaEndCondition: 'FIXED_ROUNDS' | 'COMPLETE_ALPHABET'; // default: 'FIXED_ROUNDS'
  alphaCompleteBonusPoints: number;// default: 5 (awarded when clearing alphaRangeEnd & wrapping to start in FIXED_ROUNDS)
  alphaAdvanceOnPass: boolean;     // default: false (stay on letter w/ new word) OR true (skip letter)
  alphaResetPerRound: boolean;     // default: false (continuous per-team A→Z across turns) OR true (start at A each round)
}
```

#### Drift-Free Timer Architecture (`timerController.ts`)
Never use `setInterval(() => setTime(t - 1), 1000)`—background tab throttling and frame jank cause severe drift.
* Store `roundEndTimestampMs` anchored to `performance.now()`.
* On **Pause**, record `remainingMs = Math.max(0, roundEndTimestampMs - performance.now())` and halt the `requestAnimationFrame` loop.
* On **Resume**, recalculate `roundEndTimestampMs = performance.now() + remainingMs`.
* Expose **two update channels**:
  1. **60fps mutable ref (`timerRef.progress` in `0..1`)** read directly by R3F `CountdownRing3D` inside `useFrame` (zero React re-renders!).
  2. **Integer second boundary events (`Math.ceil(remainingMs / 1000)`)** pushed to Zustand only once per second (or 10Hz below 10s for urgent display) to trigger audio ticks, screen pulse, and `0.0s` buzzer expiry.

#### Game 2 (`ALPHA_CLUES`), Pass Limit, Deck Exhaustion & Tiebreaker Rules
* **Alphabetical Progression (`ALPHA_CLUES`):** The **secret word** must start with the team's active `A → Z` letter; the clue-giver may give any single-word clue (Password-style, no starting-letter constraint on the clue). Each team maintains its own independent letter pointer (`alphaResetPerRound: false` by default).
* **End Conditions:**
  * `'FIXED_ROUNDS'` (default): Play `roundsPerTeam`. Clearing `alphaRangeEnd` (e.g., `Z`) mid-round awards `alphaCompleteBonusPoints` (default `+5`) with a celebration banner/SFX and wraps cleanly back to `alphaRangeStart` (`A`).
  * `'COMPLETE_ALPHABET'` ("Race to Finish A→Z"): Once any team clears `alphaRangeEnd`, finish the current round cycle so all teams receive equal turns, then transition to Podium (or Tiebreaker prompt if tied for 1st).
* **Pass Limit Enforcement:** When `passesUsed === passLimitPerRound`, the Pass button disables with a gentle shake and `"No passes left"` toast (swipe-left snaps back). When `passPenaltyPoints !== 0`, each valid pass deducts that penalty.
* **Deck Exhaustion:** When an active filtered pool runs out of unplayed words, `wordDeckService` automatically reshuffles that pool's LRU queue and shows a non-blocking `"Deck reshuffled"` toast so gameplay never stalls.
* **1st-Place Tie Resolution (`SUDDEN_DEATH` vs. Co-Champions):** On the final `ROUND_RECAP` (after any host audit overrides), if 2+ teams are tied for 1st place, prompt the host with two choices:
  1. **Sudden-Death Tiebreaker:** Starts a 1-round `30s` turn for each tied team (repeating if still tied) until a sole winner emerges.
  2. **Crown Co-Champions:** Proceeds straight to `PODIUM_SEQUENCE`, where tied winners share the gold 1st-place pedestal with side-by-side 3D totems.

#### Undo, Buzzer Expiry & Post-Round Override Model
Every tap during `ROUND_ACTIVE`—plus the unresolved word on screen when the timer hits `0.0s`—appends an immutable `RoundEvent`:
```typescript
export interface RoundEvent {
  id: string;
  wordId: string;
  wordText: string;
  meaningVi?: string;
  letter?: string; // Populated in ALPHA_CLUES
  outcome: 'CORRECT' | 'PASSED' | 'VOIDED';
  voidReason?: 'MANUAL' | 'BUZZER_UNRESOLVED'; // Labeled "Voided (Buzzer)" in Recap
  timestampMs: number;
  streakAtTime: number;
  awardedPoints: number;
}
```
* **Buzzer (`0.0s`) Unresolved Word:** When the timer expires with an active word still on screen, go straight to `ROUND_RECAP` (no blocking extra modal) and append that word as `outcome: 'VOIDED', voidReason: 'BUZZER_UNRESOLVED'`, displayed as **`Voided (Buzzer)`** at the bottom of the audit list. If the team beat the buzzer, the host can tap it to flip to `CORRECT`.
* **Live Undo (`undoLastAction`):** Pops the last `RoundEvent` within the active round, restores that exact word back onto the card, restores the previous `currentStreak` and `passesUsed` (and previous letter in Game 2 if `alphaAdvanceOnPass` was enabled), plays a subtle reverse-pop SFX, and flashes a confirmation pill.
* **Host Audit Override (`overrideRoundEventOutcome`):** In `ROUND_RECAP`, tapping any word cycles `CORRECT → PASSED → VOIDED → CORRECT`. Scores, streaks, alphabet wrap bonuses, AND each team's next `A → Z` letter pointer are **deterministically recomputed from `events[]`**—never incrementally mutated—eliminating all rounding or streak-desync bugs.

### 4.4 Browser Storage Schema (`localStorage` + `IndexedDB`)

#### A. `localStorage` (Synchronous Boot — `< 10 KB`)
* `stagebox:v1:teams` — `Team[]` (id, name, colorId, totemId, order) — **Teams only** (no individual player rosters inside teams, keeping setup under 15 seconds).
* `stagebox:v1:lastRules` — Last used `MatchRules` per `GameMode`
* `stagebox:v1:prefs` — `{ masterVolume, muted, hapticsEnabled, reducedMotionOverride, showKeyboardHints, showVietnameseMeaning }` (`showVietnameseMeaning` defaults to `true`)
* `stagebox:v1:activeMatchSnapshot` — Auto-saved after every turn transition so an accidental browser refresh mid-game offers an immediate **"Resume Match"** banner on reload.

#### B. `IndexedDB` via `Dexie.js` (`stagebox_db`, version 1)
```typescript
// Tables & Indexes
wordPacks: '++id, name, mode, isBuiltIn, updatedAt'
// Record: { id, name, mode: 'CHARADES' | 'ALPHA_CLUES' | 'BOTH', isBuiltIn, words: WordEntry[] }

wordUsage: '[mode+wordId], mode, lastPlayedAt'
// Tracks LRU timestamps so words never repeat until pool exhausted

matchHistory: '++id, playedAt, mode, winnerTeamId'
// Record: { id, playedAt, mode, rules, finalStandings: TeamStanding[], totalWordsGuessed, bestStreak, roundsSummary }
```
* **Custom Word Manager Features:** Create/edit/delete custom packs, bulk paste newline-separated words (supports optional pipe-delimited `English | Nghĩa tiếng Việt` syntax—plain English lines import cleanly with `meaningVi` omitted; auto-tags starting letter for Game 2 and deduplicates), assign difficulty (`EASY` / `MEDIUM` / `HARD`) and category, and one-click **Export JSON / Import JSON** for backing up personal lists across devices. App UI chrome stays in English.

---

## 5. Detailed UI, Animation & Sound Spec

### 5.1 Core Components & Ergonomic Layout Spec

| Screen / Component | Key Elements & Interactions | Desktop Adaptations | Mobile Adaptations |
| :--- | :--- | :--- | :--- |
| **`PlayHub`** | Top utility bar (Word Studio, History, Audio); dual hero tactile mode cards (**Silent Charades** coral, **Alpha One-Word** cobalt); horizontal Team Strip with quick `+ Add` / drag-reorder / edit avatar; prominent **Quick Play** CTA + **Customize Rules** secondary button. | Split layout: left 55% controls over right 45% live 3D Team Totem turntable. | Vertical stack: top 32% 3D totem showcase window, bottom 68% thumb-reachable cards & Quick Play CTA. |
| **`PrivacyCurtain`** | Opaque velvet-dark stage overlay displaying active Team badge, their spotlighted 3D Totem, Round badge (`Round 2 of 4`), concise 1-line mode reminder (*"No sounds or lip-syncing!"* vs. *"One-word clues only! Starting at Letter G"*), and a chunky **Hold to Start (400ms)** radial-fill button. | Also accepts holding `Enter` or `Space` for 400ms (with visible progress fill). | Full-width bottom-anchored hold pill; prevents accidental tap reveal during phone handoff. |
| **`ActiveRoundOverlay`** | Top bar: Team color pill, live score + streak flame badge, numeric countdown, Pause/Mute/VI toggle icons. Center: crisp floating English Secret Word + Vietnamese meaning subtitle (`meaningVi`, togglable) + difficulty/category chip + **A→Z Progress Track** (Game 2 only). Bottom: Giant split **PASS** (`amber`) & **CORRECT** (`emerald`) tactile buttons + swipe gesture layer + floating 4s **Undo** toast. | Keyboard hints strip (`Space` Correct / `S` Pass / `Z` Undo / `P` Pause / `M` Mute) for single-laptop angled-screen play. | Swipe Right = Correct, Swipe Left = Pass (with live green/amber card edge tint & check/skip icon scaling with drag distance). |
| **`RoundRecap`** | Headline burst (`"+7 Points!"` + streak / alphabet-complete bonus callout); scrollable `WordAuditList` (including final **`Voided (Buzzer)`** word if timer expired mid-word) where host can tap any word pill to toggle `Correct / Pass / Void` and immediately see score, streak, and next A→Z letter recalculate; compact horizontal team standings bar; bottom **Next Turn: [Team Name]** primary CTA (+ **"End Match & Podium"** override, and on final-round 1st-place ties: **Sudden-Death Tiebreaker (30s each)** OR **Crown Co-Champions**). | Two-column layout: Left = Word Audit list, Right = Live Leaderboard & Totem preview. | Single-column scrollable sheet with pinned bottom CTA above safe-area inset. |
| **`PodiumOverlay`** | Choreographed 4-beat Kahoot-style reveal (`3rd → 2nd → Suspense Drumroll → 1st`); floating animated rank badges above 3D pedestals; MVP stat chips (*Longest Streak*, *Fastest Round*, *Most Words*); **Quick Rematch** & **Back to Hub** buttons. | Full widescreen theatrical view with dramatic spotlights. | Portrait-adjusted 3D camera FOV (`55°`) so all 3 pedestals fit comfortably side-by-side. |

### 5.2 Procedural 3D Models & Scene Graph Specs
All 3D meshes are constructed using memoized Three.js geometry primitives (`useMemo`) with shared matte-vinyl `MeshStandardMaterial` (`roughness: 0.42, metalness: 0.08`) to keep draw calls minimal and bundle size tiny:

1. **8 Procedural Team Totems (`TeamTotem.tsx`)** — Each `< 600` triangles, dynamically tinted with the team's primary hex color + cream accents:
   * `ROCKET`: Cone nose + cylinder fuselage + 3 fin boxes + glowing emissive thruster ring.
   * `CROWN`: Tapered hollow cylinder + 5 pointed pyramid spikes + gold sphere tips.
   * `BOLT`: Extruded 2D lightning polygon (`ExtrudeGeometry`, bevel enabled).
   * `STAR`: Extruded 5-point chunky rounded star.
   * `ROBOT`: Rounded box head + twin emissive visor eyes + spring antenna sphere.
   * `GEM`: Faceted `OctahedronGeometry` with specular clearcoat-like highlights (`roughness: 0.15, metalness: 0.35`).
   * `CACTUS`: Main capsule trunk + two angled capsule arms + small flower crown on top.
   * `DUCK`: Sculpted spheres/capsules + bright marigold beak cone (instant crowd favorite).
2. **`WordCard3D.tsx`**: Single `RoundedBox` (`width: 3.4, height: 2.1, depth: 0.14, radius: 0.14`). Driven directly in `useFrame` via spring-damped target values (`posX`, `rotZ`, `rotY`) populated from gesture drag state:
   * Dragging right tilts `rotZ` clockwise up to `-0.22 rad`, shifts card emissive rim toward `#12B76A`.
   * Releasing past threshold launches card along exit vector (`posX = ±9, rotZ = ±0.8`) while a fresh card rises from `posY = -2.5` with a crisp `180°` Y-flip.
3. **`CountdownRing3D.tsx`**: 24 instanced capsule/box segments arranged in a smooth arc/ring. Segment `i` scales down and dims smoothly as `timerRef.progress` passes `(i / 24)`. Below `10s`, remaining lit segments pulse scale (`1.0 → 1.18`) synced to the exact second tick and lerp emissive color to `#F04438`.
4. **`AlphaTile3D.tsx` (Game 2):** Chunky 3D bevel tile displaying the active alphabet letter (rendered via high-DPI `CanvasTexture` regenerated only when the letter changes, `< 1ms` cost). Performs a snappy 360° flip (`rotX`) on every letter advance.
5. **`ConfettiBurst3D.tsx`**: Single `InstancedMesh` of 250 thin rectangular quads (`1 draw call total`). Velocity, gravity, flutter rotation, and colorful team-palette instance colors update inside `useFrame` using pre-allocated `THREE.Object3D` scratch matrices (zero per-frame heap allocation).

### 5.3 Animation Curves, Micro-Interactions & Final-10s Urgency

| Interaction | Motion Spec / Physics | Feedback Pairing |
| :--- | :--- | :--- |
| **Tactile Button Press** | `scale: 0.96, y: 4px`, spring `{ stiffness: 600, damping: 28 }` | Crisp mechanical click SFX + `10ms` haptic tap |
| **Privacy Curtain Open/Close** | `y: '0%' ↔ '-105%'`, spring `{ stiffness: 260, damping: 30, mass: 0.9 }` | Low velvet whoosh SFX + 3D stage curtain sync |
| **Word Card Reveal Flip** | `rotateY: 180° → 0°`, spring `{ stiffness: 320, damping: 24 }` | Paper-card flick SFX |
| **Swipe Correct / Pass Launch** | Spring exit `{ stiffness: 380, damping: 26 }` + `320ms` input debounce | Ascending streak chime / soft rubbery boop + `25ms` haptic |
| **Swipe Cancel Snapback** | Spring `{ stiffness: 450, damping: 22 }` (slight playful overshoot) | Subtle soft thud |
| **Final-10-Second Urgency** | At `≤ 10s`: radial crimson screen vignette pulses at `1Hz` (`opacity: 0 → 0.28 → 0`); at `≤ 5s`: doubles to `2Hz` with subtle `±2px` timer digit shake and 3D spotlight pulsing red | Heartbeat sub-bass thump + crisp woodblock tick; double-time tick below `5s`; haptic `15ms` pulse at `3, 2, 1` |
| **Podium Reveal Choreography** | Staggered timeline: `0.0s` Stage darkens → `0.6s` 3rd pedestal rises (`spring mass 1.2`) + spotlight → `2.2s` 2nd pedestal rises → `3.8s` **1.6s Drumroll suspense** (spotlights sweep erratically) → `5.4s` **1st Place slams up**, Trophy descends, 250-piece Confetti explodes | Ascending timpani hits for 3rd/2nd → Snare-style filtered noise drumroll → Major-9th brass/chime victory fanfare |

* **`prefers-reduced-motion` Support:** Automatically disables camera micro-shake, swaps 3D card fling/flips for clean `150ms` cross-fades, slows turntable rotation to `0`, and softens vignette flashes to a static border highlight.

### 5.4 Web Audio API Procedural Sound Engine Spec (`audioEngine.ts`)

Master signal chain: `[Synth Voices] → [Master GainNode (volume/mute)] → [DynamicsCompressorNode (threshold -12dB, ratio 8)] → [audioCtx.destination]`.

| `SfxId` | Trigger | Procedural Synthesis Recipe |
| :--- | :--- | :--- |
| `UI_TAP` | Any standard button press | Short sine/triangle chirp (`680Hz → 420Hz`, `35ms`, fast exponential decay). |
| `HOLD_TICK` | While holding Privacy Curtain reveal | Rising soft woodblock pings every `80ms` (`440Hz → 660Hz`). |
| `CARD_REVEAL` | Curtain opens / new card enters | Bandpass-filtered white noise burst (`1.8kHz`, `90ms`) + crisp triangle snap (`520Hz → 780Hz`). |
| `CORRECT(streak)` | Correct guess (scales with streak 1–8+) | Dual-oscillator marimba/bell (sine + 2nd harmonic triangle, `240ms`). Root pitch climbs a joyful **C Major Pentatonic ladder**: `[C5, D5, E5, G5, A5, C6, D6, E6]` (`523.25Hz` up to `1318.5Hz`). At streak `≥ 3`, layers a sparkling fifth harmony (`+7 semitones`) `40ms` later. |
| `PASS` | Word skipped / passed | Soft matte two-note downward slide (triangle `340Hz → 230Hz`, `140ms`, lowpass `900Hz`)—clear, never harsh. |
| `UNDO` | Live undo triggered | Reverse-envelope chirp (`320Hz → 580Hz`, `80ms`). |
| `TICK_URGENT(sec)` | `10s..1s` remaining | Sharp wooden rim-click (highpass noise `2.4kHz`, `25ms`) + sub-bass heartbeat thump (`95Hz → 42Hz`, `110ms`). Pitch raises `+1 semitone` on `3, 2, 1`. |
| `BUZZER` | Timer reaches `0.0s` | Classic warm game-show horn: two detuned sawtooth oscillators (`146.8Hz` + `149.2Hz`) through resonant lowpass (`650Hz → 280Hz`, `580ms`)—bold without piercing ears. |
| `PODIUM_STEP(rank)` | 3rd & 2nd pedestal reveal | Warm timpani boom (`110Hz → 65Hz`) + ascending brassy triad arpeggio (`C4-E4-G4` for 3rd, `D4-F#4-A4` for 2nd). |
| `DRUMROLL` | 1.6s suspense before 1st place | Rapid accelerating bandpass noise bursts (`18Hz → 32Hz` rate) with rising gain envelope. |
| `VICTORY_FANFARE` | 1st place crown & confetti | Celebratory 5-note stacked fanfare (`C5 → G5 → A5 → B5 → C6` over a rich sustained Cmaj9 pad + shimmering high bell sparkles). |

---

## 6. Phased Implementation Roadmap

Execute milestones sequentially. Do not advance to the next milestone until all Acceptance Criteria for the current milestone pass.

### Milestone 0 — Project Scaffolding & Tooling
* **Deliverables:** Initialize Vite + React 19 + TypeScript (`strict: true`), Tailwind CSS v4, `@react-three/fiber`, `@react-three/drei`, `three`, `motion`, `@use-gesture/react`, `zustand`, `dexie`, `lucide-react`, `vitest`, and `@playwright/test`. Configure `@fontsource` (or Google Fonts preload) loading **`latin` + `vietnamese` subsets** for *Bricolage Grotesque* and *Plus Jakarta Sans*, plus *JetBrains Mono*. Set up standard mobile viewport meta (`viewport-fit=cover`) — no PWA manifest or Service Worker.
* **Acceptance Criteria:** `npm run dev`, `npm run build`, and `npm run test` pass with zero TypeScript or bundler warnings; Vietnamese diacritics render cleanly in both display and body fonts.

### Milestone 1 — Core Data, Persistence & Deterministic Game Engine
* **Deliverables:**
  * Curated themed built-in word banks with Vietnamese translations (`meaningVi`), `category`, and `difficulty`: `words-charades.ts` (themed packs such as *Classics*, *Actions*, *Pop Culture*, *Animals*, *Everyday*; 300+ actable words/phrases) and `words-alpha.ts` (themed A–Z packs; minimum **18 strong, fun words for every single letter A–Z**, including creative Q/X/Y/Z entries).
  * `db.ts` (Dexie IndexedDB), `localPrefs.ts` (including `showVietnameseMeaning`, default `true`), and `wordDeckService.ts` (LRU anti-repeat deck generator with automatic reshuffle + toast signal, plus per-team A→Z letter range resolver).
  * `useTeamStore.ts` (teams-only CRUD), `useSettingsStore.ts`, `useGameStore.ts` (full FSM including `SUDDEN_DEATH`, streak calculation, pass caps & penalties, `alphaEndCondition` + `+5` wrap bonus, `BUZZER_UNRESOLVED` capture at `0.0s`, live undo stack, deterministic post-round audit recalculation including next A→Z letter pointer, active match snapshot auto-save/resume).
  * `timerController.ts` (drift-free `performance.now()` RAF timer with pause/resume).
* **Acceptance Criteria:** Vitest suite achieves 100% coverage on FSM transitions (including `SUDDEN_DEATH` and Co-Champions paths), streak scoring, pass-limit enforcement, per-team A→Z wrap/`+5` bonus/skip/race-to-finish rules, `BUZZER_UNRESOLVED` audit override recalculating letter pointer, live undo, and LRU non-repetition + reshuffle.

### Milestone 2 — Procedural Audio Engine & Persistent 3D Stage Foundation
* **Deliverables:**
  * `audioEngine.ts` implementing all 11 procedural SFX recipes, DynamicsCompressorNode limiter, iOS Safari silent-buffer unlock on first gesture, and instant volume/mute binding.
  * `haptics.ts` and `wakeLock.ts`.
  * `StageCanvas.tsx` (single persistent `<Canvas>` with `PerformanceMonitor`, DPR clamping `[1, 1.5]` mobile / `[1, 2]` desktop, WebGL context-loss fallback banner).
  * `CameraRig.tsx`, `LightingRig.tsx`, and `TeamTotem.tsx` (all 8 low-poly procedural mascots) + `HubScene.tsx` turntable.
* **Acceptance Criteria:** 3D turntable renders at locked 60fps on desktop and mobile viewport emulation; draw calls `≤ 25` on Hub; every SFX plays crisply after first click/tap with zero clipping when spammed rapidly.

### Milestone 3 — Tactile Design System, Play Hub, Team Studio & Setup Flow
* **Deliverables:**
  * `tokens.css` and `tactile.css` implementing the Tactile Studio Tabletop system and fluid typography.
  * `TopBar` HUD (persistent quick mute/volume popover, Word Studio, History, Shortcuts toggle).
  * `PlayHub` with Silent Charades & Alpha One-Word hero cards, instant **Quick Play**, and live-synced **Team Roster Editor** (add/delete/reorder teams, custom names, 8 colors, 8 3D totems that update immediately on the 3D turntable).
  * `MatchSetupSheet` (full host control over timers, rounds, pass limits, streak bonuses, difficulty tiers, themed pack toggles, and Game 2 A→Z range + `alphaEndCondition` Fixed vs. Race + `+5` wrap bonus + advance-on-pass + per-round reset toggles).
  * `WordPackManager` (custom pack CRUD, bulk paste import with optional `English | Nghĩa tiếng Việt` syntax, JSON export/import) and `HistoryModal` (past matches & high scores).
* **Acceptance Criteria:** Refreshing the page preserves all custom teams, rules, and custom word packs; starting either mode from Hub takes `≤ 2` taps.

### Milestone 4 — Privacy Curtain, Active Round Gameplay & 3D Card Interaction
* **Deliverables:**
  * `CurtainScene.tsx` + `PrivacyCurtain` (400ms Press-and-Hold reveal preventing accidental phone-handoff peeks).
  * `RoundScene.tsx` (`WordCard3D`, `CountdownRing3D`, `AlphaTile3D`, streak particle emitter).
  * `ActiveRoundOverlay` + `SwipeCardSurface` (`@use-gesture/react` drag/velocity physics synced to `WordCard3D`, `320ms` tap debounce, split bottom Correct/Pass tactile buttons, Vietnamese `meaningVi` subtitle + quick HUD toggle, A→Z letter progress bar for Game 2, Live Undo toast, Pause modal, disabled-pass shake + `"No passes left"` feedback, `"Deck reshuffled"` toast).
  * `useKeyboardShortcuts.ts` (`Space` Correct, `S`/`Backspace` Pass, `Z` Undo, `P` Pause, `M` Mute, `Enter`).
  * Final-10-second urgency orchestration (radial pulse, color shift, 3D ring/spotlight red pulse, synced heartbeat + woodblock audio ticks, buzzer on `0.0s`).
* **Acceptance Criteria:** Zero accidental double-counts under rapid tapping; swipe rollback works cleanly; timer pauses accurately to the millisecond; Screen Wake Lock activates during round and releases on Hub; words stay crisp and never clip from `320px` mobile to `4K` desktop.

### Milestone 5 — Round Recap, Host Audit & Continuous Match Loop
* **Deliverables:**
  * `RoundRecap` screen with animated round point counter (plus Alphabet Complete `+5` bonus callout when triggered), `WordAuditList` (including final `Voided (Buzzer)` word when timer hits `0.0s`; click/tap any played word to override `Correct` / `Passed` / `Voided` with live score, streak, & next A→Z letter recalculation), updated team standings, and seamless transition into the next team's `PrivacyCurtain`.
  * Final-round 1st-place tie prompt offering **Sudden-Death Tiebreaker (30s each)** or **Crown Co-Champions**.
  * Host escape hatches: mid-match **"Edit Teams / Rules"** and **"Finish Early → Go to Podium"** button.
  * Crash/refresh recovery: reloading mid-match displays a **"Resume Unfinished Match"** card on the Hub.
* **Acceptance Criteria:** Overriding words in Recap accurately updates match totals and persists to `activeMatchSnapshot`; completing all configured rounds (or finishing the A→Z target range) automatically routes into the Podium Finale.

### Milestone 6 — Kahoot-Style 3D Podium Finale & Celebrations
* **Deliverables:**
  * `PodiumScene.tsx` (3 tiered animated pedestals supporting **shared side-by-side totems for Co-Champions**, sweeping cone spotlights, team totems landing with bounce physics, rotating `Trophy3D`, `ConfettiBurst3D` instanced 250-piece burst).
  * `PodiumOverlay` orchestrating the exact `3rd → 2nd → Drumroll → 1st` reveal timeline (gracefully handling 2-team matches and ties!).
  * Audio choreography (`PODIUM_STEP`, `DRUMROLL`, `VICTORY_FANFARE`) + Match MVP badges + automatic save to `IndexedDB` `matchHistory`.
  * One-tap **Rematch (Same Teams & Rules)** and **Back to Hub** actions.
* **Acceptance Criteria:** Full podium animation plays smoothly on mobile (`≥ 55fps`) and desktop (`60fps`); 2-team, 3-team, 6-team, and tied-score matches all render clean podium placements without overlap.

### Milestone 7 — Cross-Platform QA, Performance Profiling & Polish
* **Deliverables:**
  * Playwright E2E test suite running complete matches of both **Silent Charades** and **Alphabetical One-Word Clues** across Desktop (`1440×900`), Mobile Portrait (`390×844`), and Mobile Landscape (`844×390`).
  * Three.js telemetry audit (`renderer.info.render.calls` and `triangles`) verifying every scene stays under the Section 1.2 hard caps.
  * Accessibility & edge-case sweep: `prefers-reduced-motion` verification, safe-area inset checks, Vietnamese diacritic rendering checks across cards/recap/custom packs, empty/exhausted custom word pack auto-reshuffle & fallback warnings, and Sudden-Death + Co-Champions tie handling.
* **Final Verification Checklist:**
  - [ ] Zero console errors or WebGL warnings across full multi-round matches in both modes.
  - [ ] Mobile WebGL draw calls `≤ 35`, triangles `≤ 25,000`, sustained `60fps` during confetti burst and card swipes.
  - [ ] iOS Safari & Android Chrome touch tests pass: no pull-to-refresh or edge-swipe hijack during card swipes, audio unlocks cleanly on first tap.
  - [ ] All host controls (team customization, rule overrides, live undo, recap word audit, custom word packs, local persistence) verified end-to-end.