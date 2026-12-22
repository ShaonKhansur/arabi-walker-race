# Project Specification & Maintenance Guide: Arabi's Walker Run (আরাবির ওয়াকার রান)

## 1. Overview & Target Audience

- **Game Type:** Single-player 2D Side-Scrolling Family Chase Runner (HTML5 Canvas / Phaser + React + TypeScript), deployed on Vercel as an installable, offline-capable, auto-updating PWA.
- **Core Premise:** **Arabi (Age 1)** zooms ahead in her blue-and-white baby walker across their home, flinging toys behind her and drinking floating milk bottles. One of her three siblings chases her and tries to catch her before her **Milk Boost reaches 100%**.
- **Playable Characters & Difficulty Modes:**
  1. **আরাফ (Araf — Age 5, Easy):** Forgiving pace, high jump, generous recovery; wins with 0–5 hits, Arabi wins if AFK / 6+ hits.
  2. **আদিবা (Adiba — Age 9, Medium):** Balanced chase pace and obstacle rhythm; wins with 0–4 hits, photo-finish at 5 hits, Arabi wins if AFK.
  3. **আনাম (Anam — Age 13, Challenge):** Fast-paced thrilling chase; wins with 0–4 hits, Arabi escapes at 5+ hits or AFK.

---

## 2. Core Gameplay Mechanics & Win-Win Strategy

- **Manual Start Only:** The game pauses physics and animations on load and never auto-starts until the player explicitly taps **"খেলা শুরু করুন! 🎮"** (or Restart).
- **Controls (Mobile & Desktop):**
  - **Mobile Portrait & Landscape:** Tap anywhere on screen to jump / double-jump. In Portrait mode, a dedicated bottom **👆 লাফ দিন (JUMP) | ডাবল জাম্প 🚀** pad provides thumb-friendly ergonomics.
  - **Desktop:** `Space` or `Up Arrow` (or mouse click) to jump / double-jump.
- **Arabi's Milk Boost (`0% → 100%`):**
  - **Never decays.** Only increases (`+10%`) each time Arabi drinks a milk bottle.
  - Reaching `100%` triggers Arabi's Rocket Escape win animation.
- **Realistic Telegraphed Obstacles:**
  - Arabi shows a `0.35s` warning telegraph (`🧸!`) before throwing.
  - **Anti-Unfair Spawner:** Never throws during player stumble recovery or within `340px` of a previous toy.
  - **Per-Toy Physics:** Rolling **Ball** bounces along the floor (`bounce = 0.72`); **Blocks/Pan** arc from Arabi's walker and slide; **Cushion** lands with a soft squish.
- **Two-Phase Hit Recovery (Slow Down → Speed Up):**
  - **Phase 1 (`🐢 স্লো ডাউন!`):** Hitting a toy slows the player to 45% speed with smooth knockback (`0.75–0.90s`) and `1.5s` invulnerability.
  - **Phase 2 (`⚡ স্পিড আপ!`):** Automatically transitions into a comeback speed surge (`1.30x` speed + speed lines) so Arabi remains reachable with skillful dodging.
- **Skill Rewards & Active Power-Ups:**
  - **Clean Toy Dodge:** Smooth forward dash + score bonus + **Combo Streak** (`🔥 3x কম্বো!`).
  - **Mid-Air Turbo Power-Up (`⚡ সুপার স্পিড`):** Jumping to grab floating golden lightning badges grants `+100` score, forward dash, and Turbo Sprint.
  - **Final-Stretch Camera:** Subtle zoom-in when within 3 meters of Arabi.
- **Emotional Win-Win End Screen:** Every round awards **1–3 Stars ⭐** and joyful Bengali family titles (*🏆 সুপার চ্যাম্পিয়ন!*, *⚡ সুপার স্পিড হিরো!*, *🌟 দারুণ জাম্পার — আরাবি খুশি!*, *💛 আরাবির প্রিয় খেলার সাথী!*) regardless of whether the sibling or baby Arabi wins.

---

## 3. Mobile-First & PWA Architecture

- **Portrait & Landscape Playable:** No full-screen landscape blocker. Works immediately inside **Messenger, Facebook, Instagram, WhatsApp In-App Browsers** as well as **Chrome & Safari**.
- **Zero-Scroll Responsive Layout:** Locked to `100dvh` with `overscroll-behavior: none`, `touch-action: none`, and iOS/Android safe-area insets (`env(safe-area-inset-*)`) so notched screens never clip HUD controls.
- **PWA Features (`vite.config.ts`, `src/main.tsx`, `src/hooks/usePWAInstall.ts`):**
  - `display: 'standalone'`, `orientation: 'any'` (plays smoothly in both portrait and landscape once installed).
  - One-tap native install prompt on Android Chrome/Edge + guided install modals for iOS Safari (`IOSInstallModal.tsx`) and In-App Browsers (`InAppBrowserGuideModal.tsx`).
  - Full offline precaching via Workbox (`skipWaiting: true`, `clientsClaim: true`, `cleanupOutdatedCaches: true`).
  - **Live Auto-Updates (`PWAUpdateBanner.tsx`):** Checks for new Vercel deployments every 15 minutes and whenever the user returns to the installed app, offering a one-tap **"✨ গেমের নতুন আপডেট এসেছে! আপডেট"** refresh.
- **Social Sharing (Open Graph):** Custom banner (`public/assets/bg/og-banner.jpg`, `1200x630`) configured in `index.html` for rich previews on Messenger, WhatsApp, Facebook, and X.

---

## 4. Codebase Architecture Map

| Path | Responsibility |
| :--- | :--- |
| `src/game/gameConfig.ts` | **Single source of truth** for all character speeds, jump power, toy/milk intervals, stumble/catch-up tuning, and world constants. |
| `src/game/GameScene.ts` | Phaser scene: physics, parallax, telegraphed throws, power-ups, camera zoom, speed lines, particles, and round lifecycle. |
| `src/game/PhaserGame.tsx` | React wrapper mounting and resizing the Phaser canvas (`Phaser.Scale.FIT`). |
| `src/game/SoundManager.ts` | Web Audio API procedural sound effects, cheerful BGM, Arabi's giggle WAV, and Bengali speech synthesis. |
| `src/App.tsx` | Top-level state, modal lifecycle, single-tap jump routing, high score persistence. |
| `src/components/HUDOverlay.tsx` | Responsive top HUD, live Arabi Boost bar, distance gap, Slow/Boost/Combo pills, speech bubbles, and Portrait Jump Pad. |
| `src/components/ModeSelectModal.tsx` | Start screen with game banner, 3 character cards, and one-tap PWA install banner. |
| `src/components/GameOverModal.tsx` | Win-Win result screen with 1–3 Star awards, Bengali titles, dodge/combo stats, and quick replay buttons. |
| `src/components/OrientationPrompt.tsx` | Non-blocking dismissible top tip bar in portrait mode. |
| `src/components/PWAUpdateBanner.tsx` | One-tap update notification when a new version is deployed. |
| `src/hooks/usePWAInstall.ts` | Native `beforeinstallprompt`, iOS Safari detection, and In-App Browser detection. |
| `scripts/verify-balance.mjs` | Automated physics simulator verifying Win/Loss balance across all characters and hit counts. |

---

## 5. How to Update the Game Later

### A. Tuning Difficulty or Chase Balance
1. Edit numbers in `src/game/gameConfig.ts` (`CHARACTER_CONFIGS` or `GAME_WORLD`).
2. Run the automated balance verifier to confirm every character remains fair and winnable:
   ```bash
   npm run verify-balance
   ```
3. Verify the production build:
   ```bash
   npm run build
   ```

### B. Adding a New Character
1. Add the 6-frame running spritesheet (`public/assets/sprites/<name>-sheet.png`) and preview PNG (`<name>-run.png`).
2. Add the character ID to `GameMode` and `CHARACTER_CONFIGS` in `src/game/gameConfig.ts`.
3. Register the spritesheet & animation in `GameScene.ts` (`preload`, `create`, `setMode`) and add Bengali quotes.
4. Add the character selection card in `ModeSelectModal.tsx` and replay button in `GameOverModal.tsx`.

### C. Updating Assets (Sprites, Banner, Audio)
- Place raw assets in `_raw_assets/` and export processed files into:
  - Sprites: `public/assets/sprites/`
  - Backgrounds & Share Banner: `public/assets/bg/` (`game-banner.jpg` and `og-banner.jpg`)
  - Audio: `public/assets/audio/`

### D. Deploying Updates to All Mobile PWAs
1. Commit and push to `main`:
   ```bash
   git add . && git commit -m "your update message" && git push origin main
   ```
2. Vercel builds and deploys automatically.
3. Installed mobile PWAs automatically detect the new Service Worker on next open (or within 15 minutes) and display the one-tap **"✨ গেমের নতুন আপডেট এসেছে!"** banner.
