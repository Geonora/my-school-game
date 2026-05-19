"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getSkillNodesForTower,
  getTowerDisplayName,
  TOWER_SKILL_TREE_ORDER,
  type TowerSkillNodeDef,
} from "@/lib/tower-skill-trees";
import type { TowerTypeId } from "@/lib/tower-types";
import { TOWER_TYPES } from "@/lib/tower-types";
import { canUnlockSkillNode } from "@/lib/tower-skill-trees";

type SkillsState = {
  skillPoints: number;
  unlockedSkillIds: string[];
  nodes: TowerSkillNodeDef[];
};

function SkillNodeButton({
  node,
  unlocked,
  canBuy,
  busy,
  onUnlock,
}: {
  node: TowerSkillNodeDef;
  unlocked: boolean;
  canBuy: boolean;
  busy: boolean;
  onUnlock: (id: string) => void;
}) {
  const towerColor = TOWER_TYPES[node.towerId].color;
  let stateClass =
    "border-[var(--border)] bg-[var(--bg)]/60 text-muted cursor-not-allowed";
  if (unlocked) {
    stateClass = "border-[var(--accent-2)]/60 bg-[var(--accent-2)]/15 text-[var(--text)]";
  } else if (canBuy) {
    stateClass =
      "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--text)] hover:bg-[var(--accent)]/20 cursor-pointer";
  }

  return (
    <button
      type="button"
      disabled={unlocked || !canBuy || busy}
      onClick={() => onUnlock(node.id)}
      className={`flex w-full flex-col gap-1 rounded-xl border px-3 py-3 text-left text-sm transition ${stateClass}`}
      style={unlocked ? { borderColor: `${towerColor}88` } : undefined}
    >
      <span className="font-semibold">{node.name}</span>
      <span className="text-xs opacity-90">{node.description}</span>
      {!unlocked && (
        <span className="mt-1 text-xs font-medium">
          {canBuy ? `${node.cost} skill point` : "Requires prior skill"}
        </span>
      )}
    </button>
  );
}

function TowerSkillTree({
  towerId,
  nodes,
  unlockedSkillIds,
  skillPoints,
  busy,
  onUnlock,
}: {
  towerId: TowerTypeId;
  nodes: TowerSkillNodeDef[];
  unlockedSkillIds: string[];
  skillPoints: number;
  busy: boolean;
  onUnlock: (id: string) => void;
}) {
  const branchA = nodes.filter((n) => n.branch === "a").sort((a, b) => a.tier - b.tier);
  const branchB = nodes.filter((n) => n.branch === "b").sort((a, b) => a.tier - b.tier);

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-5">
      <div className="mb-5 flex items-center gap-3">
        <span
          className="h-3 w-3 rounded-full"
          style={{ backgroundColor: TOWER_TYPES[towerId].color }}
        />
        <div>
          <h3 className="text-lg font-semibold">{getTowerDisplayName(towerId)}</h3>
          <p className="text-xs text-muted">{TOWER_TYPES[towerId].description}</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {[
          { label: "Path A", branch: branchA },
          { label: "Path B", branch: branchB },
        ].map(({ label, branch }) => (
          <div key={label}>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">
              {label}
            </p>
            <div className="flex flex-col gap-3">
              {branch.map((node) => {
                const unlocked = unlockedSkillIds.includes(node.id);
                const check = canUnlockSkillNode(node, unlockedSkillIds, skillPoints);
                return (
                  <SkillNodeButton
                    key={node.id}
                    node={node}
                    unlocked={unlocked}
                    canBuy={check.ok}
                    busy={busy}
                    onUnlock={onUnlock}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkillTreesPanel({ initialSkillPoints }: { initialSkillPoints: number }) {
  const [towerTab, setTowerTab] = useState<TowerTypeId>("blaster");
  const [data, setData] = useState<SkillsState | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/student/skills", { credentials: "include" });
    const json = (await res.json()) as SkillsState & { error?: string };
    if (res.ok) setData(json);
    return json;
  }, []);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      await refresh();
      setLoading(false);
    })();
  }, [refresh]);

  async function unlock(skillId: string) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/student/skills/unlock", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skillId }),
      });
      const json = (await res.json()) as SkillsState & { error?: string; message?: string };
      if (!res.ok) {
        setMsg(json.error ?? "Could not unlock skill.");
        return;
      }
      setData(json);
      setMsg(json.message ?? "Unlocked!");
    } catch {
      setMsg("Network error.");
    } finally {
      setBusy(false);
    }
  }

  const skillPoints = data?.skillPoints ?? initialSkillPoints;
  const unlocked = data?.unlockedSkillIds ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)]/60 px-5 py-4">
        <p className="text-sm text-muted">
          Available skill points:{" "}
          <span className="text-lg font-bold text-[var(--accent-2)]">{skillPoints}</span>
        </p>
        {msg && <p className="mt-2 text-sm text-[var(--accent)]">{msg}</p>}
      </div>

      <div className="flex flex-wrap gap-2">
        {TOWER_SKILL_TREE_ORDER.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setTowerTab(id)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              towerTab === id
                ? "bg-[var(--accent-2)] text-[#0b1020]"
                : "border border-[var(--border)] text-muted hover:border-[var(--accent-2)]"
            }`}
          >
            {getTowerDisplayName(id)}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-muted">Loading skill trees…</p>
      ) : (
        <TowerSkillTree
          towerId={towerTab}
          nodes={getSkillNodesForTower(towerTab)}
          unlockedSkillIds={unlocked}
          skillPoints={skillPoints}
          busy={busy}
          onUnlock={(id) => void unlock(id)}
        />
      )}
    </div>
  );
}
