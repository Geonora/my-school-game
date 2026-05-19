"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  COMBAT_PREP_SECONDS,
  ENEMY_SPAWN_INTERVAL,
  QUESTIONS_PER_WAVE,
  coinRewardForWave,
  enemiesForWave,
} from "@/lib/lesson-play-config";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  GAME_PATH,
  findTowerAt,
  isValidTowerPosition,
} from "@/lib/tower-placement";
import {
  MAX_TOWER_LEVEL,
  TOWER_TYPE_LIST,
  TOWER_TYPES,
  getTowerStats,
  placementCost,
  upgradeCost,
  type SavedTower,
  type TowerStats,
  type TowerTypeId,
} from "@/lib/tower-types";
import {
  formatEngineerStatsLine,
  getEngineerConfig,
  getEngineerBuffTotals,
  getEngineerSkillModifiers,
  isEngineerTower,
  pickTrapPathT,
  TRAP_PATH_TRIGGER_RADIUS,
  type SavedTrap,
} from "@/lib/engineer-tower";
import { formatTowerStatsLine, getGameCopy } from "@/lib/game-copy";
import {
  type MuzzleFlash,
  type Particle,
  drawBackground,
  drawEnemy,
  drawMuzzleFlash,
  drawParticles,
  drawPath,
  drawTraps,
  drawPrepOverlay,
  drawProjectile,
  drawTower,
  drawWaveBanner,
  spawnDeathBurst,
  spawnFloatDamage,
  spawnImpact,
  updateMuzzleFlashes,
  updateParticles,
} from "@/lib/tower-defense-visuals";
import type { PerkEffect } from "@/lib/reward-catalog";
import { getEnemySkinTheme, getTowerSkinTheme } from "@/lib/reward-catalog";
import { applySkillsToTowerStats } from "@/lib/tower-skill-effects";
import {
  applyPerksToTowerStats,
  getBaseHpBonus,
} from "@/lib/student-rewards";

export type GameLoadout = {
  towerSkinId: string;
  enemySkinId: string;
  perks: PerkEffect[];
  unlockedSkillIds: string[];
};

export type PlayQuestion = {
  id: string;
  prompt: string;
  choices: [string, string, string, string];
};

type Props = {
  lessonId: string;
  groupName: string;
  gradeLevel: string;
  questions: PlayQuestion[];
  sessionId: string;
  initialWave: number;
  initialQuestionsAnswered: number;
  initialCoins: number;
  initialWavePhase: "combat" | "questions" | "complete";
  initialTowers: SavedTower[];
  initialTraps?: SavedTrap[];
  loadout: GameLoadout;
  initialStudyPoints?: number;
  initialSkillPoints?: number;
};

type Enemy = {
  id: number;
  t: number;
  hp: number;
  maxHp: number;
  speedMul: number;
  slowUntil: number;
  trappedUntil: number;
};

type PlacedTower = SavedTower & { lastFire: number; stats: TowerStats };

type Projectile = {
  x: number;
  y: number;
  tx: number;
  ty: number;
  life: number;
  damage: number;
  color: string;
  splash?: number;
  slowMul?: number;
  slowDuration?: number;
  /** Single-target shots (focus tower, blaster, etc.) only damage this enemy. */
  targetEnemyId?: number;
};

type Phase = "combat" | "question" | "feedback" | "waveReward" | "lessonComplete";
type ShopMode = "place" | "upgrade";

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function pointOnPath(t: number) {
  const segments = GAME_PATH.length - 1;
  const clamped = Math.max(0, Math.min(0.999, t)) * segments;
  const seg = Math.floor(clamped);
  const local = clamped - seg;
  const a = GAME_PATH[seg]!;
  const b = GAME_PATH[Math.min(seg + 1, GAME_PATH.length - 1)]!;
  return {
    x: a.x + (b.x - a.x) * local,
    y: a.y + (b.y - a.y) * local,
  };
}

function toPlaced(t: SavedTower, perks: PerkEffect[], skillIds: string[]): PlacedTower {
  const withPerks = applyPerksToTowerStats(getTowerStats(t.typeId, t.level), perks);
  return {
    ...t,
    lastFire: 0,
    stats: applySkillsToTowerStats(withPerks, skillIds),
  };
}

function newLocalId() {
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

const dashBtnClass =
  "relative z-10 inline-flex min-h-11 w-full items-center justify-center rounded-xl border-2 border-[var(--accent-2)] bg-[var(--accent-2)] px-4 text-sm font-semibold text-[#0b1020] hover:brightness-110";

export function TowerDefenseGame({
  lessonId,
  groupName,
  gradeLevel,
  questions,
  sessionId,
  initialWave,
  initialQuestionsAnswered,
  initialCoins,
  initialWavePhase,
  initialTowers,
  initialTraps = [],
  loadout,
  initialStudyPoints = 0,
  initialSkillPoints = 0,
}: Props) {
  const router = useRouter();
  const loadoutRef = useRef(loadout);
  loadoutRef.current = loadout;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const enemiesRef = useRef<Enemy[]>([]);
  const towersRef = useRef<PlacedTower[]>(
    initialTowers.map((t) => toPlaced(t, loadout.perks, loadout.unlockedSkillIds ?? [])),
  );
  const projectilesRef = useRef<Projectile[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const muzzleFlashesRef = useRef<MuzzleFlash[]>([]);
  const waveBannerTimeRef = useRef(0);
  const nextEnemyId = useRef(1);
  const spawnQueue = useRef(0);
  const spawnTimer = useRef(0);
  const prepTimeLeft = useRef(0);
  const combatStarted = useRef(false);
  const advancingToQuestions = useRef(false);
  const combatCycleRef = useRef(0);
  const questionsEnteredForCycleRef = useRef(-1);
  const pendingTowerPlacementsRef = useRef(0);
  const phaseRef = useRef<Phase>(
    initialWavePhase === "complete"
      ? "lessonComplete"
      : initialWavePhase === "questions"
        ? "question"
        : "combat",
  );
  const savedTowersRef = useRef<SavedTower[]>([...initialTowers]);
  const trapsRef = useRef<SavedTrap[]>([...initialTraps]);
  const engineerSkillModsRef = useRef(
    getEngineerSkillModifiers(loadout.unlockedSkillIds ?? []),
  );
  engineerSkillModsRef.current = getEngineerSkillModifiers(
    loadout.unlockedSkillIds ?? [],
  );

  const [wave, setWave] = useState(initialWave);
  const [coins, setCoins] = useState(initialCoins);
  const [questionsAnswered, setQuestionsAnswered] = useState(initialQuestionsAnswered);
  const [phase, setPhase] = useState<Phase>(phaseRef.current);
  const [waveRewardCoins, setWaveRewardCoins] = useState(0);
  const [selectedType, setSelectedType] = useState<TowerTypeId>("blaster");
  const [shopMode, setShopMode] = useState<ShopMode>("place");
  const [selectedTowerId, setSelectedTowerId] = useState<string | null>(null);
  const [shopMsg, setShopMsg] = useState<string | null>(null);
  const [questionsReady, setQuestionsReady] = useState(initialWavePhase === "questions");
  const [pendingQuestions, setPendingQuestions] = useState(false);
  const [, bumpRender] = useState(0);

  const questionQueueRef = useRef(shuffle(questions));
  const queuePosRef = useRef(0);
  const [currentQuestion, setCurrentQuestion] = useState<PlayQuestion | null>(
    () => questionQueueRef.current[0] ?? null,
  );
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    correctChoice: string;
    selectedChoice: string;
  } | null>(null);
  const [baseHp, setBaseHp] = useState(8 + getBaseHpBonus(loadout.perks));
  const [studyPoints, setStudyPoints] = useState(initialStudyPoints);
  const [skillPoints, setSkillPoints] = useState(initialSkillPoints);
  const [lastSkillPointGranted, setLastSkillPointGranted] = useState(false);
  const [lastPointsEarned, setLastPointsEarned] = useState<number | null>(null);
  const [showSkipPrep, setShowSkipPrep] = useState(false);
  const [prepSecondsDisplay, setPrepSecondsDisplay] = useState(0);

  const syncTowers = useCallback((list: SavedTower[]) => {
    savedTowersRef.current = list;
    towersRef.current = list.map((t) =>
      toPlaced(t, loadoutRef.current.perks, loadoutRef.current.unlockedSkillIds ?? []),
    );
    bumpRender((n) => n + 1);
  }, []);

  const syncTraps = useCallback((list: SavedTrap[]) => {
    trapsRef.current = list;
    bumpRender((n) => n + 1);
  }, []);

  const getEngineerList = useCallback(() => {
    return savedTowersRef.current
      .filter((t) => isEngineerTower(t.typeId))
      .map((t) => ({ x: t.x, y: t.y, level: t.level, id: t.id }));
  }, []);

  const setPhaseBoth = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  const goToDashboard = useCallback(async () => {
    try {
      await fetch(`/api/student/lessons/${lessonId}/finish`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
    } catch {
      /* still navigate home */
    }
    router.push("/student");
  }, [lessonId, sessionId, router]);

  const pickNextQuestion = useCallback(() => {
    queuePosRef.current += 1;
    if (queuePosRef.current >= questionQueueRef.current.length) {
      questionQueueRef.current = shuffle(questions);
      queuePosRef.current = 0;
    }
    setCurrentQuestion(questionQueueRef.current[queuePosRef.current] ?? null);
  }, [questions]);

  const startWaveCombat = useCallback(
    (waveNum: number) => {
      enemiesRef.current = [];
      projectilesRef.current = [];
      particlesRef.current = [];
      muzzleFlashesRef.current = [];
      waveBannerTimeRef.current = 0;
      combatCycleRef.current += 1;
      questionsEnteredForCycleRef.current = -1;
      spawnQueue.current = enemiesForWave(waveNum);
      spawnTimer.current = 0;
      prepTimeLeft.current = COMBAT_PREP_SECONDS;
      setPrepSecondsDisplay(COMBAT_PREP_SECONDS);
      setShowSkipPrep(true);
      combatStarted.current = true;
      advancingToQuestions.current = false;
      setShopMode("place");
      setSelectedTowerId(null);
      setPhaseBoth("combat");
      const c = getGameCopy(gradeLevel);
      setShopMsg(
        `${c.roundLabel} ${waveNum}: helpers stay placed. Build or upgrade during prep.`,
      );
    },
    [gradeLevel, setPhaseBoth],
  );

  const skipPrep = useCallback(() => {
    if (prepTimeLeft.current <= 0) return;
    prepTimeLeft.current = 0;
    setShowSkipPrep(false);
    setPrepSecondsDisplay(0);
    const c = getGameCopy(gradeLevel);
    setShopMsg(`${c.roundLabel} started — ${c.challengesLabel} are on the way!`);
  }, [gradeLevel]);

  const syncQuestionPhaseOnServer = useCallback(async () => {
    const res = await fetch(`/api/student/lessons/${lessonId}/complete-combat`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, traps: trapsRef.current }),
    });
    const text = await res.text();
    let data: {
      error?: string;
      wavePhase?: string;
      towers?: SavedTower[];
      traps?: SavedTrap[];
    } = {};
    try {
      data = text ? (JSON.parse(text) as typeof data) : {};
    } catch {
      return { ok: false, error: "Invalid server response." };
    }
    if (!res.ok) {
      return { ok: false, error: data.error ?? `Could not start questions (${res.status}).` };
    }
    return { ok: true, towers: data.towers, traps: data.traps };
  }, [lessonId, sessionId]);

  const enterQuestionPhase = useCallback(async () => {
    const cycle = combatCycleRef.current;
    if (questionsEnteredForCycleRef.current === cycle) return;
    if (advancingToQuestions.current) return;

    questionsEnteredForCycleRef.current = cycle;
    advancingToQuestions.current = true;
    combatStarted.current = false;
    setShowSkipPrep(false);
    setPendingQuestions(true);
    setQuestionsReady(false);
    setShopMsg("Preparing questions…");

    const waitForPlacements = async () => {
      let waited = 0;
      while (pendingTowerPlacementsRef.current > 0 && waited < 8000) {
        await new Promise((r) => setTimeout(r, 100));
        waited += 100;
      }
    };

    try {
      await waitForPlacements();
      const result = await syncQuestionPhaseOnServer();
      if (!result.ok) {
        advancingToQuestions.current = false;
        setPhaseBoth("question");
        setShopMsg(
          `${result.error ?? "Could not start questions."} Use Retry below or refresh the page.`,
        );
        return;
      }

      if (result.towers) syncTowers(result.towers);
      if (result.traps) syncTraps(result.traps);

      setPendingQuestions(false);
      setPhaseBoth("question");
      setQuestionsReady(true);
      setShopMsg(getGameCopy(gradeLevel).questionRound);
    } catch {
      advancingToQuestions.current = false;
      setPhaseBoth("question");
      setShopMsg("Network error — use Retry below when your connection is back.");
    } finally {
      advancingToQuestions.current = false;
    }
  }, [gradeLevel, syncQuestionPhaseOnServer, setPhaseBoth, syncTowers, syncTraps]);

  const retryQuestionPhaseSync = useCallback(() => {
    questionsEnteredForCycleRef.current = -1;
    void enterQuestionPhase();
  }, [enterQuestionPhase]);

  useEffect(() => {
    if (!showSkipPrep) return;
    const id = setInterval(() => {
      const left = prepTimeLeft.current;
      setPrepSecondsDisplay(Math.ceil(left));
      if (left <= 0) setShowSkipPrep(false);
    }, 200);
    return () => clearInterval(id);
  }, [showSkipPrep]);

  useEffect(() => {
    syncTowers(initialTowers);
  }, [initialTowers, syncTowers]);

  useEffect(() => {
    if (initialWavePhase === "combat") {
      startWaveCombat(initialWave);
    } else {
      setPhaseBoth("question");
      setQuestionsReady(true);
      setShopMsg(
        `Answer ${QUESTIONS_PER_WAVE - initialQuestionsAnswered} more question(s) to earn ${copy.coinsLabel}.`,
      );
    }
  }, [initialWave, initialWavePhase, initialQuestionsAnswered, startWaveCombat, setPhaseBoth]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const nowSec = now / 1000;
      const currentPhase = phaseRef.current;

      if (currentPhase === "combat" && combatStarted.current) {
        if (prepTimeLeft.current > 0) {
          prepTimeLeft.current = Math.max(0, prepTimeLeft.current - dt);
        } else if (spawnQueue.current > 0) {
          spawnTimer.current += dt;
          if (spawnTimer.current >= ENEMY_SPAWN_INTERVAL) {
            spawnTimer.current = 0;
            spawnQueue.current -= 1;
            enemiesRef.current.push({
              id: nextEnemyId.current++,
              t: 0,
              hp: 28 + wave * 12,
              maxHp: 28 + wave * 12,
              speedMul: 1,
              slowUntil: 0,
              trappedUntil: 0,
            });
          }
        }

        const engineers = getEngineerList();
        const skillMods = engineerSkillModsRef.current;
        const triggeredTrapIds = new Set<string>();

        for (const e of enemiesRef.current) {
          if (e.trappedUntil > nowSec) continue;

          for (const trap of trapsRef.current) {
            if (triggeredTrapIds.has(trap.id)) continue;
            if (Math.abs(e.t - trap.pathT) < TRAP_PATH_TRIGGER_RADIUS) {
              const owner = savedTowersRef.current.find((t) => t.id === trap.ownerTowerId);
              const cfg = getEngineerConfig(owner?.level ?? 1);
              const dmg = Math.round(cfg.trapDamage * skillMods.trapDamageMult);
              e.hp -= dmg;
              e.trappedUntil = nowSec + cfg.trapRootDuration + skillMods.rootDurationBonus;
              e.speedMul = 0;
              triggeredTrapIds.add(trap.id);
              const tp = pointOnPath(trap.pathT);
              spawnImpact(particlesRef.current, tp.x, tp.y, "#f97316", false);
              spawnFloatDamage(particlesRef.current, tp.x, tp.y - 8, dmg);
            }
          }

          const speed =
            (0.06 + wave * 0.012) * (e.slowUntil > nowSec ? e.speedMul : 1);
          e.t += dt * speed;
          if (e.slowUntil <= nowSec && e.trappedUntil <= nowSec) e.speedMul = 1;
        }

        if (triggeredTrapIds.size > 0) {
          trapsRef.current = trapsRef.current.filter((t) => !triggeredTrapIds.has(t.id));
        }

        for (const eng of engineers) {
          const tower = towersRef.current.find((t) => t.id === eng.id);
          if (!tower) continue;
          const cfg = getEngineerConfig(eng.level);
          const ownedTraps = trapsRef.current.filter((t) => t.ownerTowerId === eng.id);
          if (ownedTraps.length >= cfg.maxTraps) continue;
          if (nowSec - tower.lastFire < cfg.trapInterval) continue;
          const pathT = pickTrapPathT(eng.x, eng.y, trapsRef.current);
          if (pathT == null) continue;
          tower.lastFire = nowSec;
          trapsRef.current.push({
            id: newLocalId(),
            pathT,
            ownerTowerId: eng.id,
          });
        }

        const escaped = enemiesRef.current.filter((e) => e.t >= 1);
        if (escaped.length > 0) {
          enemiesRef.current = enemiesRef.current.filter((e) => e.t < 1);
          setBaseHp((hp) => Math.max(0, hp - escaped.length));
        }

        for (const tower of towersRef.current) {
          if (isEngineerTower(tower.typeId)) continue;

          const buffs = getEngineerBuffTotals(
            tower.x,
            tower.y,
            tower.typeId,
            engineers,
            skillMods,
          );
          const s = {
            ...tower.stats,
            damage: Math.round(tower.stats.damage * buffs.damageMult),
            fireCooldown: Math.max(
              0.15,
              tower.stats.fireCooldown * buffs.fireCooldownMult,
            ),
          };
          if (nowSec - tower.lastFire < s.fireCooldown) continue;
          let nearest: Enemy | null = null;
          let nearestDist = s.range;
          for (const e of enemiesRef.current) {
            const p = pointOnPath(e.t);
            const d = Math.hypot(p.x - tower.x, p.y - tower.y);
            if (d < nearestDist) {
              nearestDist = d;
              nearest = e;
            }
          }
          if (nearest) {
            tower.lastFire = nowSec;
            const tp = pointOnPath(nearest.t);
            const def = TOWER_TYPES[tower.typeId];
            const angle = Math.atan2(tp.y - tower.y, tp.x - tower.x);
            muzzleFlashesRef.current.push({
              x: tower.x,
              y: tower.y,
              angle,
              life: 0.1,
              color: s.projectileColor,
            });
            projectilesRef.current.push({
              x: tower.x,
              y: tower.y,
              tx: tp.x,
              ty: tp.y,
              life: 0.45,
              damage: s.damage,
              color: s.projectileColor,
              splash: s.splashRadius,
              slowMul: def.slowMultiplier,
              slowDuration: s.slowDuration,
              targetEnemyId: s.splashRadius ? undefined : nearest.id,
            });
          }
        }

        for (const p of projectilesRef.current) {
          p.life -= dt;
          const dx = p.tx - p.x;
          const dy = p.ty - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 14) {
            let hitAny = false;
            if (p.splash) {
              for (const e of enemiesRef.current) {
                const ep = pointOnPath(e.t);
                const hitDist = Math.hypot(ep.x - p.tx, ep.y - p.ty);
                if (hitDist < p.splash) {
                  e.hp -= p.damage;
                  hitAny = true;
                }
                if (p.slowMul && hitDist < p.splash) {
                  e.speedMul = p.slowMul;
                  e.slowUntil = nowSec + (p.slowDuration ?? 2);
                }
              }
            } else if (p.targetEnemyId != null) {
              const target = enemiesRef.current.find((e) => e.id === p.targetEnemyId);
              if (target) {
                target.hp -= p.damage;
                hitAny = true;
                if (p.slowMul) {
                  target.speedMul = p.slowMul;
                  target.slowUntil = nowSec + (p.slowDuration ?? 2);
                }
              }
            } else {
              let best: Enemy | null = null;
              let bestDist = 22;
              for (const e of enemiesRef.current) {
                const ep = pointOnPath(e.t);
                const hitDist = Math.hypot(ep.x - p.tx, ep.y - p.ty);
                if (hitDist < bestDist) {
                  bestDist = hitDist;
                  best = e;
                }
              }
              if (best) {
                best.hp -= p.damage;
                hitAny = true;
                if (p.slowMul) {
                  best.speedMul = p.slowMul;
                  best.slowUntil = nowSec + (p.slowDuration ?? 2);
                }
              }
            }
            if (hitAny) {
              spawnImpact(particlesRef.current, p.tx, p.ty, p.color, !!p.splash);
              if (!p.splash && Math.random() < 0.35) {
                spawnFloatDamage(particlesRef.current, p.tx, p.ty, p.damage);
              }
            }
            p.life = 0;
          } else {
            p.x += (dx / dist) * 340 * dt;
            p.y += (dy / dist) * 340 * dt;
          }
        }
        projectilesRef.current = projectilesRef.current.filter((p) => p.life > 0);

        const dead: { x: number; y: number }[] = [];
        for (const e of enemiesRef.current) {
          if (e.hp <= 0) {
            const ep = pointOnPath(e.t);
            dead.push({ x: ep.x, y: ep.y });
          }
        }
        for (const d of dead) spawnDeathBurst(particlesRef.current, d.x, d.y);
        enemiesRef.current = enemiesRef.current.filter((e) => e.hp > 0);

        updateParticles(particlesRef.current, dt);
        updateMuzzleFlashes(muzzleFlashesRef.current, dt);
        if (waveBannerTimeRef.current < 3) waveBannerTimeRef.current += dt;

        if (
          prepTimeLeft.current <= 0 &&
          spawnQueue.current === 0 &&
          enemiesRef.current.length === 0 &&
          currentPhase === "combat" &&
          !advancingToQuestions.current &&
          questionsEnteredForCycleRef.current !== combatCycleRef.current
        ) {
          void enterQuestionPhase();
        }
      }

      const animTime = now / 1000;

      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      const towerSkin = getTowerSkinTheme(loadoutRef.current.towerSkinId);
      const enemySkin = getEnemySkinTheme(loadoutRef.current.enemySkinId);

      drawBackground(ctx, animTime);
      drawPath(ctx, animTime);

      const trapPoints = trapsRef.current.map((trap) => pointOnPath(trap.pathT));
      drawTraps(ctx, trapPoints, animTime);

      for (const tower of towersRef.current) {
        drawTower(
          ctx,
          tower.x,
          tower.y,
          tower.typeId,
          tower.stats,
          tower.id === selectedTowerId,
          animTime,
          towerSkin,
        );
      }

      drawMuzzleFlash(ctx, muzzleFlashesRef.current);

      for (const e of enemiesRef.current) {
        const p = pointOnPath(e.t);
        drawEnemy(
          ctx,
          p.x,
          p.y,
          e.id,
          e.hp,
          e.maxHp,
          e.slowUntil > nowSec,
          animTime,
          enemySkin,
        );
      }

      for (const p of projectilesRef.current) {
        drawProjectile(ctx, p.x, p.y, p.tx, p.ty, p.color, p.splash, animTime);
      }

      drawParticles(ctx, particlesRef.current);

      if (currentPhase === "combat" && combatStarted.current) {
        drawWaveBanner(ctx, wave, waveBannerTimeRef.current, getGameCopy(gradeLevel).waveBanner(wave));
      }

      if (currentPhase === "combat" && prepTimeLeft.current > 0) {
        const c = getGameCopy(gradeLevel);
        drawPrepOverlay(
          ctx,
          prepTimeLeft.current,
          animTime,
          c.prepTitle,
          c.prepOverlaySub,
        );
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [gradeLevel, wave, enterQuestionPhase, selectedTowerId, getEngineerList]);

  function canvasCoords(e: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function placeTowerAt(x: number, y: number) {
    if (phaseRef.current !== "combat") return;
    const cost = placementCost(selectedType);
    if (coins < cost) {
      setShopMsg(copy.notEnoughCoins);
      return;
    }

    const err = isValidTowerPosition(x, y, savedTowersRef.current);
    if (err) {
      setShopMsg(err);
      return;
    }

    const localId = newLocalId();
    const optimistic: SavedTower = {
      id: localId,
      typeId: selectedType,
      x: Math.round(x),
      y: Math.round(y),
      level: 1,
    };

    const prevTowers = [...savedTowersRef.current];
    const prevCoins = coins;
    syncTowers([...prevTowers, optimistic]);
    setCoins((c) => c - cost);
    setShopMsg(`${TOWER_TYPES[selectedType].name} placed.`);
    spawnImpact(particlesRef.current, x, y, TOWER_TYPES[selectedType].color, false);

    pendingTowerPlacementsRef.current += 1;
    void (async () => {
      try {
        const res = await fetch(`/api/student/lessons/${lessonId}/buy-tower`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId,
            x: optimistic.x,
            y: optimistic.y,
            typeId: selectedType,
            towerId: localId,
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          coins?: number;
          tower?: SavedTower;
          towers?: SavedTower[];
        };
        if (!res.ok) {
          const phaseEnded =
            data.error?.includes("Cannot build") || data.error?.includes("right now");
          if (phaseEnded) {
            const sessionRes = await fetch(`/api/student/lessons/${lessonId}/sessions`, {
              method: "POST",
              credentials: "include",
            });
            if (sessionRes.ok) {
              const sessionData = (await sessionRes.json()) as { towers?: SavedTower[] };
              if (sessionData.towers) {
                syncTowers(sessionData.towers);
                setShopMsg("Tower saved for this wave.");
                return;
              }
            }
          }
          syncTowers(prevTowers);
          setCoins(prevCoins);
          setShopMsg(data.error ?? "Could not place tower.");
          return;
        }
        if (data.towers) syncTowers(data.towers);
        else if (data.tower) {
          syncTowers(prevTowers.filter((t) => t.id !== localId).concat(data.tower));
        }
        if (data.coins != null) setCoins(data.coins);
      } catch {
        syncTowers(prevTowers);
        setCoins(prevCoins);
        setShopMsg("Network error — tower removed.");
      } finally {
        pendingTowerPlacementsRef.current = Math.max(0, pendingTowerPlacementsRef.current - 1);
      }
    })();
  }

  function upgradeTowerAt(towerId: string) {
    const tower = savedTowersRef.current.find((t) => t.id === towerId);
    if (!tower || phaseRef.current !== "combat") return;
    if (tower.level >= MAX_TOWER_LEVEL) {
      setShopMsg("Already max level.");
      return;
    }
    const cost = upgradeCost(tower.typeId, tower.level);
    if (coins < cost) {
      setShopMsg("Not enough coins to upgrade.");
      return;
    }

    const prevTowers = [...savedTowersRef.current];
    const prevCoins = coins;
    const upgraded: SavedTower = { ...tower, level: tower.level + 1 };
    syncTowers(prevTowers.map((t) => (t.id === towerId ? upgraded : t)));
    setCoins((c) => c - cost);
    setShopMsg(`${getTowerStats(upgraded.typeId, upgraded.level).name} → Lv${upgraded.level}`);

    void (async () => {
      try {
        const res = await fetch(`/api/student/lessons/${lessonId}/upgrade-tower`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, towerId }),
        });
        const data = (await res.json()) as {
          error?: string;
          coins?: number;
          towers?: SavedTower[];
        };
        if (!res.ok) {
          syncTowers(prevTowers);
          setCoins(prevCoins);
          setShopMsg(data.error ?? "Upgrade failed.");
          return;
        }
        if (data.towers) syncTowers(data.towers);
        if (data.coins != null) setCoins(data.coins);
      } catch {
        syncTowers(prevTowers);
        setCoins(prevCoins);
        setShopMsg("Network error — upgrade reverted.");
      }
    })();
  }

  function handleCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    if (phaseRef.current !== "combat") return;
    const { x, y } = canvasCoords(e);
    const hit = findTowerAt(x, y, savedTowersRef.current);

    if (shopMode === "upgrade") {
      if (hit) {
        setSelectedTowerId(hit.id);
        upgradeTowerAt(hit.id);
      } else {
        setShopMsg(copy.upgradeHint);
      }
      return;
    }

    if (hit) {
      setSelectedTowerId(hit.id);
      const s = getTowerStats(hit.typeId, hit.level);
      if (isEngineerTower(hit.typeId)) {
        setShopMsg(
          `${s.name} ${copy.levelShort}${s.level} — ${formatEngineerStatsLine(hit.level)}`,
        );
      } else {
        setShopMsg(
          `${s.name} ${copy.levelShort}${s.level} — ${formatTowerStatsLine(gradeLevel, {
            damage: s.damage,
            range: s.range,
            fireCooldown: s.fireCooldown,
            splashRadius: s.splashRadius,
            slowMultiplier: s.slowMultiplier,
          })}`,
        );
      }
      return;
    }

    placeTowerAt(x, y);
  }

  async function submitAnswer() {
    if (selectedIndex == null || !currentQuestion || submitting) return;

    setSubmitting(true);
    setShopMsg(null);

    try {
      if (!questionsReady) {
        const sync = await syncQuestionPhaseOnServer();
        if (!sync.ok) {
          setShopMsg(sync.error ?? `Questions are not ready yet. ${copy.clearChallenges}`);
          return;
        }
        setQuestionsReady(true);
      }

      const res = await fetch(`/api/student/lessons/${lessonId}/answer`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          questionId: currentQuestion.id,
          selectedIndex,
        }),
      });

      const text = await res.text();
      let data: {
        error?: string;
        correct?: boolean;
        correctChoice?: string;
        selectedChoice?: string;
        wave?: number;
        questionsAnsweredInWave?: number;
        coins?: number;
        coinsEarned?: number;
        completed?: boolean;
        questionsComplete?: boolean;
        lessonComplete?: boolean;
        skillPointGranted?: boolean;
        skillPointsTotal?: number;
        studyPointsEarned?: number;
        studyPointsTotal?: number;
      } = {};

      try {
        data = text ? (JSON.parse(text) as typeof data) : {};
      } catch {
        setShopMsg(`Server error (${res.status}). Try Submit again.`);
        return;
      }

      if (!res.ok) {
        const errMsg = data.error ?? `Submit failed (${res.status}).`;
        setShopMsg(errMsg);
        setFeedback({ correct: false, correctChoice: errMsg, selectedChoice: "" });
        setPhaseBoth("feedback");
        return;
      }

      setQuestionsAnswered(data.questionsAnsweredInWave ?? questionsAnswered);
      if (data.coins != null) setCoins(data.coins);
      if (data.studyPointsEarned != null) {
        setLastPointsEarned(data.studyPointsEarned);
        if (data.studyPointsTotal != null) setStudyPoints(data.studyPointsTotal);
      }

      setFeedback({
        correct: !!data.correct,
        correctChoice: data.correctChoice ?? "",
        selectedChoice: data.selectedChoice ?? "",
      });

      if (data.lessonComplete) {
        if (data.skillPointsTotal != null) setSkillPoints(data.skillPointsTotal);
        setLastSkillPointGranted(!!data.skillPointGranted);
        setWaveRewardCoins(data.coinsEarned ?? 0);
        setPhaseBoth("lessonComplete");
        return;
      }

      if (data.questionsComplete && (data.coinsEarned ?? 0) > 0) {
        setWaveRewardCoins(data.coinsEarned ?? 0);
        setWave(data.wave ?? wave);
        setPhaseBoth("waveReward");
        return;
      }

      setPhaseBoth("feedback");
    } catch {
      setShopMsg("Network error — check your connection and try Submit again.");
    } finally {
      setSubmitting(false);
    }
  }

  function continueAfterFeedback() {
    setFeedback(null);
    setSelectedIndex(null);
    pickNextQuestion();
    setPhaseBoth("question");
  }

  function startNextWave() {
    setQuestionsAnswered(0);
    setWaveRewardCoins(0);
    setPendingQuestions(false);
    setQuestionsReady(false);
    advancingToQuestions.current = false;
    questionsEnteredForCycleRef.current = -1;
    startWaveCombat(wave);
  }

  const copy = getGameCopy(gradeLevel);
  const inCombat = phase === "combat" && !pendingQuestions;
  const showQuestionsPanel =
    pendingQuestions || phase === "question" || phase === "feedback";
  const showShopPanel = phase === "combat" && !pendingQuestions;
  const placeCost = placementCost(selectedType);
  const selectedTower = savedTowersRef.current.find((t) => t.id === selectedTowerId);

  if (baseHp <= 0) {
    return (
      <div className="rounded-2xl border border-red-500/50 bg-red-950/40 p-8 text-center">
        <h2 className="text-xl font-semibold text-red-100">Out of {copy.hpLabel.toLowerCase()}!</h2>
        <p className="mt-2 text-sm text-muted">Too many {copy.challengesLabel} got through. Head back and try again.</p>
        <button type="button" onClick={() => void goToDashboard()} className={`mt-6 ${dashBtnClass}`}>
          Back to dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span>{groupName} · {gradeLevel}</span>
        <span>
          {copy.roundLabel} {wave} · {coins} {copy.coinsLabel} · {savedTowersRef.current.length}{" "}
          helpers · {copy.hpLabel} {baseHp}
          · <span className="text-[var(--accent-2)]">{studyPoints} study pts</span>
        </span>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div
          className={`relative shrink-0 overflow-hidden rounded-xl border border-[var(--border)] shadow-[0_0_40px_rgba(79,209,197,0.12)] ${
            inCombat ? "ring-1 ring-[var(--accent-2)]/30" : ""
          }`}
          style={{ width: CANVAS_WIDTH, height: CANVAS_HEIGHT, maxWidth: "100%" }}
        >
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            onClick={handleCanvasClick}
            className={`block h-full w-full bg-[#0a1020] ${
              inCombat ? "cursor-crosshair" : "cursor-default"
            } ${!inCombat ? "pointer-events-none opacity-80" : ""}`}
          />
          {inCombat && (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0a1020]/40 via-transparent to-transparent"
            />
          )}
          {showSkipPrep && inCombat && (
            <button
              type="button"
              onClick={skipPrep}
              className="absolute bottom-5 left-1/2 z-20 -translate-x-1/2 rounded-xl border-2 border-[var(--accent-2)] bg-[var(--accent-2)] px-5 py-2.5 text-sm font-semibold text-[#0b1020] shadow-lg hover:brightness-110"
            >
              {copy.prepSkip}
            </button>
          )}
        </div>

        <aside className="relative z-10 flex w-full min-h-[320px] flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)]/90 lg:w-80">
          <div className="border-b border-[var(--border)] px-4 py-3">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-[var(--accent-2)]">
              {showQuestionsPanel
                ? "Questions"
                : phase === "waveReward"
                  ? copy.roundLabel
                  : phase === "lessonComplete"
                    ? "Complete"
                    : copy.shopTitle}
            </h3>
          </div>

          <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
            {shopMsg && (
              <p className="rounded-lg bg-[var(--bg)] px-3 py-2 text-xs text-[var(--accent-2)]">{shopMsg}</p>
            )}

            {showShopPanel && (
              <>
                {showSkipPrep && (
                  <button
                    type="button"
                    onClick={skipPrep}
                    className="w-full rounded-xl border border-[var(--accent-2)]/60 bg-[var(--accent-2)]/15 px-4 py-3 text-sm font-semibold text-[var(--accent-2)] hover:bg-[var(--accent-2)]/25"
                  >
                    {copy.prepSkip} ({prepSecondsDisplay}s)
                  </button>
                )}
                <p className="text-2xl font-semibold">{coins} <span className="text-sm font-normal text-muted">{copy.coinsLabel}</span></p>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => { setShopMode("place"); setShopMsg(copy.buildHint); }}
                    className={`flex-1 rounded-lg px-2 py-2 text-xs font-semibold ${shopMode === "place" ? "bg-[var(--accent)] text-[#0b1020]" : "border border-[var(--border)] text-muted"}`}
                  >
                    {copy.placeMode}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setShopMode("upgrade"); setShopMsg(copy.upgradeHint); }}
                    className={`flex-1 rounded-lg px-2 py-2 text-xs font-semibold ${shopMode === "upgrade" ? "bg-[var(--accent-2)] text-[#0b1020]" : "border border-[var(--border)] text-muted"}`}
                  >
                    {copy.upgradeMode}
                  </button>
                </div>

                {shopMode === "place" && (
                  <ul className="flex flex-col gap-2">
                    {TOWER_TYPE_LIST.map((def) => {
                      const s = getTowerStats(def.id, 1);
                      const selected = selectedType === def.id;
                      return (
                        <li key={def.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedType(def.id)}
                            className={`w-full rounded-lg border p-3 text-left text-xs transition ${selected ? "border-[var(--accent)] bg-[var(--accent)]/15" : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)]/40"}`}
                          >
                            <span className="inline-flex items-center gap-2 font-semibold" style={{ color: def.color }}>
                              <span
                                className="inline-block h-3 w-3 rounded-full shadow-[0_0_8px_currentColor]"
                                style={{ backgroundColor: def.color }}
                              />
                              {def.name}
                            </span>
                            <span className="ml-2 text-muted">{def.baseCost}g</span>
                            <p className="mt-1 text-muted">{def.description}</p>
                            <p className="mt-1 text-[10px] text-muted">
                              {isEngineerTower(def.id)
                                ? formatEngineerStatsLine(1)
                                : formatTowerStatsLine(gradeLevel, {
                                    damage: s.damage,
                                    range: s.range,
                                    fireCooldown: s.fireCooldown,
                                    splashRadius: def.splashRadius,
                                    slowMultiplier: def.slowMultiplier,
                                  })}
                            </p>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {shopMode === "place" && (
                  <p className="text-xs text-muted">
                    Selected: <strong className="text-[var(--text)]">{TOWER_TYPES[selectedType].name}</strong> ({placeCost} {copy.coinsLabel}) — {copy.buildHint.toLowerCase()}
                  </p>
                )}

                {shopMode === "upgrade" && selectedTower && (
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-xs">
                    <p className="font-semibold" style={{ color: TOWER_TYPES[selectedTower.typeId].color }}>
                      {getTowerStats(selectedTower.typeId, selectedTower.level).name} Lv{selectedTower.level}
                    </p>
                    {selectedTower.level < MAX_TOWER_LEVEL ? (
                      <button
                        type="button"
                        onClick={() => upgradeTowerAt(selectedTower.id)}
                        className="mt-2 w-full rounded-lg bg-[var(--accent-2)] py-2 font-semibold text-[#0b1020]"
                      >
                        Upgrade ({upgradeCost(selectedTower.typeId, selectedTower.level)}g) → Lv{selectedTower.level + 1}
                      </button>
                    ) : (
                      <p className="mt-1 text-[var(--accent-2)]">Max level</p>
                    )}
                  </div>
                )}

                <p className="text-xs text-muted border-t border-[var(--border)] pt-2">
                  Helpers stay between {copy.roundLabel.toLowerCase()}s. After questions: +{coinRewardForWave(wave)} {copy.coinsLabel}.
                  {loadout.perks.length > 0 && (
                    <span className="mt-1 block text-[var(--accent-2)]">
                      {loadout.perks.length} school perk{loadout.perks.length > 1 ? "s" : ""} active
                    </span>
                  )}
                </p>
                <a
                  href="/student/rewards"
                  className="text-xs font-medium text-[var(--accent-2)] hover:underline"
                >
                  Open rewards shop →
                </a>
              </>
            )}

            {showQuestionsPanel && (
              <>
                {!pendingQuestions && (
                  <p className="text-xs font-medium text-[var(--accent-2)]">
                    Question {questionsAnswered + 1} of {QUESTIONS_PER_WAVE}
                  </p>
                )}
                {pendingQuestions && (
                  <p className="text-sm text-muted">Preparing your question round…</p>
                )}
                {phase === "feedback" && feedback ? (
                  <>
                    <p className={`font-semibold ${feedback.correct ? "text-[var(--accent-2)]" : "text-amber-200"}`}>
                      {feedback.correct ? "Correct" : "Not quite"}
                    </p>
                    {lastPointsEarned != null && lastPointsEarned > 0 && (
                      <p className="text-xs font-medium text-[var(--accent-2)]">
                        +{lastPointsEarned} study points
                      </p>
                    )}
                    {!feedback.correct && feedback.selectedChoice && (
                      <p className="text-xs text-muted">You chose: {feedback.selectedChoice}</p>
                    )}
                    {!feedback.correct && (
                      <p className="text-xs">
                        Correct:{" "}
                        <span className="font-medium text-[var(--accent-2)]">{feedback.correctChoice}</span>
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={continueAfterFeedback}
                      className="min-h-11 w-full rounded-xl bg-[var(--accent)] px-4 font-semibold text-[#0b1020]"
                    >
                      Next question
                    </button>
                  </>
                ) : !pendingQuestions && currentQuestion ? (
                  <>
                    <p className="text-sm font-medium">{currentQuestion.prompt}</p>
                    <ul className="flex flex-col gap-2">
                      {currentQuestion.choices.map((choice, i) => (
                        <li key={i}>
                          <button
                            type="button"
                            disabled={submitting || !questionsReady}
                            onClick={() => setSelectedIndex(i)}
                            className={`w-full rounded-lg border px-3 py-2 text-left text-xs ${selectedIndex === i ? "border-[var(--accent)] bg-[var(--accent)]/20" : "border-[var(--border)] bg-[var(--bg)]"}`}
                          >
                            {String.fromCharCode(65 + i)}. {choice}
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      disabled={selectedIndex == null || submitting || !questionsReady}
                      onClick={() => void submitAnswer()}
                      className="min-h-11 w-full rounded-xl bg-[var(--accent)] px-4 font-semibold text-[#0b1020] disabled:opacity-50"
                    >
                      {submitting ? "Submitting…" : "Submit answer"}
                    </button>
                  </>
                ) : !pendingQuestions ? (
                  <p className="text-sm text-muted">No question loaded. Refresh the page if this persists.</p>
                ) : null}
                {pendingQuestions && !questionsReady && (
                  <button
                    type="button"
                    onClick={retryQuestionPhaseSync}
                    className="min-h-11 w-full rounded-xl border border-[var(--accent)] px-4 font-semibold text-[var(--accent)]"
                  >
                    Retry
                  </button>
                )}
              </>
            )}

            {phase === "lessonComplete" && (
              <div className="text-center">
                <p className="text-lg font-semibold text-[var(--accent-2)]">Lesson complete!</p>
                <p className="mt-2 text-sm text-muted">
                  You finished all waves in this lesson.
                </p>
                {lastSkillPointGranted ? (
                  <p className="mt-3 text-sm font-semibold text-[var(--accent)]">
                    +1 skill point! You now have {skillPoints} to spend on tower skill trees.
                  </p>
                ) : (
                  <p className="mt-3 text-xs text-muted">
                    You already earned the skill point for this lesson. Skill points: {skillPoints}
                  </p>
                )}
                {waveRewardCoins > 0 && (
                  <p className="mt-2 text-sm text-muted">
                    Last reward: {waveRewardCoins} {copy.coinsLabel}
                  </p>
                )}
                <a
                  href="/student/skills"
                  className="mt-4 flex min-h-11 w-full items-center justify-center rounded-xl bg-[var(--accent)] px-4 font-semibold text-[#0b1020]"
                >
                  Open skill trees
                </a>
                <button
                  type="button"
                  onClick={() => void goToDashboard()}
                  className={`mt-3 ${dashBtnClass}`}
                >
                  Back to dashboard
                </button>
              </div>
            )}

            {phase === "waveReward" && (
              <div className="text-center">
                <p className="text-lg font-semibold text-[var(--accent-2)]">{copy.roundLabel} complete!</p>
                <p className="mt-2 text-sm text-muted">
                  Reward: {waveRewardCoins} {copy.coinsLabel} · {savedTowersRef.current.length} helpers kept
                </p>
                <p className="mt-2 text-xs text-muted">
                  Keep playing for harder waves, or return home when you are done.
                </p>
                <button
                  type="button"
                  onClick={startNextWave}
                  className="mt-4 min-h-11 w-full rounded-xl bg-[var(--accent)] px-4 font-semibold text-[#0b1020]"
                >
                  Continue — start {copy.roundLabel.toLowerCase()} {wave}
                </button>
                <button
                  type="button"
                  onClick={() => void goToDashboard()}
                  className={`mt-3 ${dashBtnClass}`}
                >
                  Back to dashboard
                </button>
              </div>
            )}

            {showQuestionsPanel && phase !== "feedback" && (
              <button type="button" onClick={() => void goToDashboard()} className={`mt-2 ${dashBtnClass}`}>
                Back to dashboard
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
