/** Student-friendly labels tuned by lesson grade level. */

export type GradeBand = "k2" | "g35" | "g68" | "g912" | "college";

export function getGradeBand(gradeLevel: string): GradeBand {
  const g = gradeLevel.toLowerCase();
  if (g.includes("k-2") || g.includes("k–2")) return "k2";
  if (g.includes("3-5") || g.includes("3–5")) return "g35";
  if (g.includes("6") || g.includes("7") || g.includes("8") || g === "6-8") return "g68";
  if (g.includes("post") || g.includes("college") || g.includes("university")) return "college";
  if (g.includes("9") || g.includes("10") || g.includes("11") || g.includes("12")) return "g912";
  return "g68";
}

type CopySet = {
  shopTitle: string;
  placeMode: string;
  upgradeMode: string;
  coinsLabel: string;
  roundLabel: string;
  challengesLabel: string;
  hpLabel: string;
  buildHint: string;
  upgradeHint: string;
  prepSkip: string;
  prepOverlaySub: string;
  prepTitle: string;
  waveBanner: (n: number) => string;
  statPower: string;
  statReach: string;
  statSpeed: string;
  statArea: string;
  statSlow: string;
  statSave: string;
  statInterest: string;
  levelShort: string;
  notEnoughCoins: string;
  clearChallenges: string;
  questionRound: string;
};

const COPY: Record<GradeBand, CopySet> = {
  k2: {
    shopTitle: "Build helpers",
    placeMode: "Build",
    upgradeMode: "Make stronger",
    coinsLabel: "coins",
    roundLabel: "Round",
    challengesLabel: "review cards",
    hpLabel: "lives",
    buildHint: "Tap the map to build.",
    upgradeHint: "Tap a helper to make it stronger.",
    prepSkip: "Start round now",
    prepOverlaySub: "Build or upgrade helpers →",
    prepTitle: "Get ready",
    waveBanner: (n) => `Round ${n}`,
    statPower: "power",
    statReach: "reach",
    statSpeed: "speed",
    statArea: "helps friends nearby",
    statSlow: "slows cards down",
    statSave: "saves coins",
    statInterest: "extra coins later",
    levelShort: "Lv",
    notEnoughCoins: "Need more coins.",
    clearChallenges: "Clear all review cards first.",
    questionRound: "Answer questions to earn coins!",
  },
  g35: {
    shopTitle: "Helper shop",
    placeMode: "Build",
    upgradeMode: "Upgrade",
    coinsLabel: "coins",
    roundLabel: "Round",
    challengesLabel: "review cards",
    hpLabel: "lives",
    buildHint: "Click the map to place a helper.",
    upgradeHint: "Click one of your helpers to upgrade it.",
    prepSkip: "Start round early",
    prepOverlaySub: "Place or upgrade helpers →",
    prepTitle: "Get ready",
    waveBanner: (n) => `Round ${n}`,
    statPower: "power",
    statReach: "reach",
    statSpeed: "speed",
    statArea: "area help",
    statSlow: "slows cards",
    statSave: "saves",
    statInterest: "bonus coins",
    levelShort: "Lv",
    notEnoughCoins: "Not enough coins.",
    clearChallenges: "Clear all review cards on the path first.",
    questionRound: "Answer 5 questions to earn coins and keep going.",
  },
  g68: {
    shopTitle: "Tower shop",
    placeMode: "Place",
    upgradeMode: "Upgrade",
    coinsLabel: "coins",
    roundLabel: "Wave",
    challengesLabel: "challenges",
    hpLabel: "HP",
    buildHint: "Click the map to place a helper.",
    upgradeHint: "Click a helper on the map to upgrade it.",
    prepSkip: "Skip prep — start wave",
    prepOverlaySub: "Place or upgrade helpers →",
    prepTitle: "Prep time",
    waveBanner: (n) => `Wave ${n}`,
    statPower: "power",
    statReach: "range",
    statSpeed: "speed",
    statArea: "area effect",
    statSlow: "slows",
    statSave: "saves per wave",
    statInterest: "interest",
    levelShort: "Lv",
    notEnoughCoins: "Not enough coins.",
    clearChallenges: "Clear all challenges on the path first.",
    questionRound: "Answer 5 questions below to earn coins and continue.",
  },
  g912: {
    shopTitle: "Defense shop",
    placeMode: "Place",
    upgradeMode: "Upgrade",
    coinsLabel: "coins",
    roundLabel: "Wave",
    challengesLabel: "challenges",
    hpLabel: "HP",
    buildHint: "Click the map to place a defense.",
    upgradeHint: "Click a defense on the map to upgrade it.",
    prepSkip: "Skip prep — start wave",
    prepOverlaySub: "Place or upgrade defenses →",
    prepTitle: "Prep time",
    waveBanner: (n) => `Wave ${n}`,
    statPower: "power",
    statReach: "range",
    statSpeed: "fire rate",
    statArea: "area help",
    statSlow: "slow effect",
    statSave: "deposit rate",
    statInterest: "interest",
    levelShort: "Lv",
    notEnoughCoins: "Not enough coins.",
    clearChallenges: "Clear all path challenges before questions.",
    questionRound: "Answer 5 questions to earn coins and advance.",
  },
  college: {
    shopTitle: "Strategy shop",
    placeMode: "Place",
    upgradeMode: "Upgrade",
    coinsLabel: "coins",
    roundLabel: "Wave",
    challengesLabel: "challenges",
    hpLabel: "HP",
    buildHint: "Click the map to place a unit.",
    upgradeHint: "Click a unit on the map to upgrade it.",
    prepSkip: "Skip prep — start wave",
    prepOverlaySub: "Place or upgrade units →",
    prepTitle: "Prep time",
    waveBanner: (n) => `Wave ${n}`,
    statPower: "power",
    statReach: "range",
    statSpeed: "cooldown",
    statArea: "area effect",
    statSlow: "slow",
    statSave: "savings rate",
    statInterest: "interest",
    levelShort: "Lv",
    notEnoughCoins: "Not enough coins.",
    clearChallenges: "Clear all challenges before the question round.",
    questionRound: "Answer 5 questions to earn coins and continue.",
  },
};

export function getGameCopy(gradeLevel: string): CopySet {
  return COPY[getGradeBand(gradeLevel)];
}

export function formatTowerStatsLine(
  gradeLevel: string,
  stats: {
    damage: number;
    range: number;
    fireCooldown: number;
    splashRadius?: number;
    slowMultiplier?: number;
    economy?: boolean;
    depositRate?: number;
    interestRate?: number;
  },
): string {
  const c = getGameCopy(gradeLevel);
  if (stats.economy) {
    return `${c.statSave} ${Math.round((stats.depositRate ?? 0) * 100)}% · ${c.statInterest} ${Math.round((stats.interestRate ?? 0) * 100)}%`;
  }
  const parts = [
    `${c.statPower} ${stats.damage}`,
    `${c.statReach} ${stats.range}`,
    `${c.statSpeed} ${stats.fireCooldown.toFixed(2)}s`,
  ];
  if (stats.splashRadius) parts.push(c.statArea);
  if (stats.slowMultiplier) parts.push(c.statSlow);
  return parts.join(" · ");
}
