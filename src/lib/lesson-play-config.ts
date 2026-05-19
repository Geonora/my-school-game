export const QUESTIONS_PER_WAVE = 5;
export const TOTAL_WAVES = 3;

export const STARTING_COINS = 60;
export const TOWER_COST = 30;
export const TOWER_RANGE = 95;
export const TOWER_DAMAGE = 14;
export const TOWER_FIRE_COOLDOWN = 0.75;

/** Coins awarded after answering all questions in a wave (scales up each wave). */
export function coinRewardForWave(wave: number): number {
  return 40 + wave * 25;
}

export function enemiesForWave(wave: number): number {
  return 4 + wave * 3;
}

/** Seconds before enemies spawn at the start of each combat phase. */
export const COMBAT_PREP_SECONDS = 18;

/** Seconds between each enemy spawn during a wave. */
export const ENEMY_SPAWN_INTERVAL = 1.15;
