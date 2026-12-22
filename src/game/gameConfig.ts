export type GameMode = 'araf' | 'adiba' | 'anam';

export interface CharacterConfig {
  baseSpeed: number; // Visual scroll speed (px/s)
  baseAdvance: number; // Steady forward chase rate (px/s)
  dodgeLeap: number; // Smooth forward dash per clean toy dodge (px)
  catchUpAdvance: number; // Extra advance rate (px/s) during speed-up recovery
  catchUpDuration: number; // Duration (s) of post-stumble speed-up
  dodgeBoostDuration: number; // Duration (s) of post-dodge mini speed-up
  powerUpDash: number; // Smooth forward dash when grabbing mid-air star/chocolate (px)
  powerUpBoostDuration: number; // Duration (s) of turbo sprint from power-up
  toyInterval: number; // Base ms between Arabi's toy throws
  toyFlingExtra: number; // Extra speed added to thrown toys (px/s)
  milkInterval: number; // Ms between milk bottles for Arabi
  milkBoostAmount: number; // % boost Arabi gains per milk (100% = Arabi wins, NEVER decays)
  powerUpInterval: number; // Ms between floating player power-ups
  jumpPower: number; // Initial vertical jump velocity (px/s)
  stumbleDuration: number; // Slow-down duration on hit (s)
  stumbleBack: number; // Smooth knockback on hit (px)
  scale: number;
  originY: number;
}

export const GAME_WORLD = {
  CANVAS_WIDTH: 1280,
  CANVAS_HEIGHT: 720,
  PLAYER_START_X_RATIO: 0.22, // 281.6px
  ARABI_START_X_RATIO: 0.78, // 998.4px (initial gap = 716.8px)
  MIN_PLAYER_X_RATIO: 0.12, // 153.6px
  CATCH_GAP_PX: 72, // Player catches Arabi when player.x >= arabi.x - 72
  RUBBER_BAND_THRESHOLD_PX: 540,
  RUBBER_BAND_FACTOR: 0.05,
  RUBBER_BAND_MAX_PX_S: 12,
  COMBO_ADVANCE_PER_STACK: 3.0,
  COMBO_ADVANCE_MAX: 18,
  TELEGRAPH_DURATION_MS: 350,
  MIN_TOY_SPACING_PX: 340,
} as const;

export const CHARACTER_CONFIGS: Record<GameMode, CharacterConfig> = {
  araf: {
    // 5yo boy - Easy & Forgiving (Wins with 0-3 hits; close at 4; Arabi wins 5+ / AFK)
    baseSpeed: 285,
    baseAdvance: 7,
    dodgeLeap: 66,
    catchUpAdvance: 26,
    catchUpDuration: 2.2,
    dodgeBoostDuration: 1.4,
    powerUpDash: 75,
    powerUpBoostDuration: 2.8,
    toyInterval: 2700,
    toyFlingExtra: 115,
    milkInterval: 4000, // 10 bottles = ~40s
    milkBoostAmount: 10,
    powerUpInterval: 8500,
    jumpPower: -625,
    stumbleDuration: 0.80,
    stumbleBack: 145,
    scale: 0.52,
    originY: 396 / 420,
  },
  adiba: {
    // 9yo sister - Balanced Medium (Wins with 0-2 hits; photo-finish at 3; Arabi wins 4+ / AFK)
    baseSpeed: 330,
    baseAdvance: 7,
    dodgeLeap: 60,
    catchUpAdvance: 28,
    catchUpDuration: 2.1,
    dodgeBoostDuration: 1.3,
    powerUpDash: 70,
    powerUpBoostDuration: 2.6,
    toyInterval: 2350,
    toyFlingExtra: 145,
    milkInterval: 3400, // 10 bottles = ~34s
    milkBoostAmount: 10,
    powerUpInterval: 9500,
    jumpPower: -610,
    stumbleDuration: 0.85,
    stumbleBack: 165,
    scale: 0.55,
    originY: 430 / 450,
  },
  anam: {
    // 13yo brother - Exciting Challenge (Wins with 0-1 hit; photo-finish at 2; Arabi wins 3+ / AFK)
    baseSpeed: 375,
    baseAdvance: 7,
    dodgeLeap: 54,
    catchUpAdvance: 30,
    catchUpDuration: 2.0,
    dodgeBoostDuration: 1.2,
    powerUpDash: 68,
    powerUpBoostDuration: 2.4,
    toyInterval: 2000,
    toyFlingExtra: 175,
    milkInterval: 2900, // 10 bottles = ~29s
    milkBoostAmount: 10,
    powerUpInterval: 10500,
    jumpPower: -600,
    stumbleDuration: 0.90,
    stumbleBack: 185,
    scale: 0.60,
    originY: 460 / 480,
  },
};
