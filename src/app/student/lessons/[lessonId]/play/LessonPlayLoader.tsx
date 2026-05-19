"use client";

import { useEffect, useState } from "react";
import {
  TowerDefenseGame,
  type PlayQuestion,
} from "@/components/tower-defense/TowerDefenseGame";
import type { SavedTrap } from "@/lib/engineer-tower";
import type { SavedTower } from "@/lib/tower-types";
import type { GameLoadout } from "@/components/tower-defense/TowerDefenseGame";
import type { PerkEffect } from "@/lib/reward-catalog";

export function LessonPlayLoader({ lessonId }: { lessonId: string }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<{
    sessionId: string;
    wave: number;
    questionsAnsweredInWave: number;
    coins: number;
    wavePhase: "combat" | "questions" | "complete";
    towers: SavedTower[];
    traps: SavedTrap[];
    groupName: string;
    gradeLevel: string;
    questions: PlayQuestion[];
    completed: boolean;
    loadout: GameLoadout;
    studyPoints: number;
    skillPoints: number;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/student/lessons/${lessonId}/sessions`, {
          method: "POST",
          credentials: "include",
        });
        const data = (await res.json()) as {
          error?: string;
          sessionId?: string;
          wave?: number;
          questionsAnsweredInWave?: number;
          coins?: number;
          wavePhase?: "combat" | "questions" | "complete";
          towers?: SavedTower[];
          traps?: SavedTrap[];
          groupName?: string;
          gradeLevel?: string;
          questions?: PlayQuestion[];
          completed?: boolean;
          loadout?: GameLoadout;
          studyPoints?: number;
          skillPoints?: number;
          unlockedSkillIds?: string[];
        };
        if (!res.ok || !data.sessionId) {
          if (!cancelled) setError(data.error ?? "Could not start lesson.");
          return;
        }
        if (!cancelled) {
          setPayload({
            sessionId: data.sessionId,
            wave: data.wave ?? 1,
            questionsAnsweredInWave: data.questionsAnsweredInWave ?? 0,
            coins: data.coins ?? 60,
            wavePhase:
              data.wavePhase === "complete"
                ? "complete"
                : data.wavePhase === "questions"
                  ? "questions"
                  : "combat",
            towers: data.towers ?? [],
            traps: data.traps ?? [],
            groupName: data.groupName ?? "",
            gradeLevel: data.gradeLevel ?? "",
            questions: data.questions ?? [],
            completed: !!data.completed,
            loadout: {
              towerSkinId: data.loadout?.towerSkinId ?? "tower_skin_default",
              enemySkinId: data.loadout?.enemySkinId ?? "enemy_skin_default",
              perks: data.loadout?.perks ?? [],
              unlockedSkillIds:
                data.unlockedSkillIds ?? data.loadout?.unlockedSkillIds ?? [],
            },
            studyPoints: data.studyPoints ?? 0,
            skillPoints: data.skillPoints ?? 0,
          });
        }
      } catch {
        if (!cancelled) setError("Network error. Check your connection and try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lessonId]);

  if (loading) {
    return (
      <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)]/60 px-4 py-8 text-center text-sm text-muted">
        Loading lesson…
      </p>
    );
  }

  if (error) {
    return (
      <p className="rounded-lg border border-red-500/50 bg-red-950/50 px-4 py-3 text-sm text-red-100">
        {error}
      </p>
    );
  }

  if (!payload || payload.questions.length === 0) {
    return (
      <p className="text-sm text-muted">This lesson has no questions available.</p>
    );
  }

  return (
    <TowerDefenseGame
      lessonId={lessonId}
      groupName={payload.groupName}
      gradeLevel={payload.gradeLevel}
      questions={payload.questions}
      sessionId={payload.sessionId}
      initialWave={payload.wave}
      initialQuestionsAnswered={payload.questionsAnsweredInWave}
      initialCoins={payload.coins}
      initialWavePhase={payload.wavePhase}
      initialTowers={payload.towers}
      initialTraps={payload.traps}
      loadout={payload.loadout}
      initialStudyPoints={payload.studyPoints}
      initialSkillPoints={payload.skillPoints}
    />
  );
}
