"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { RewardCategory, RewardDef } from "@/lib/reward-catalog";

type RewardsState = {
  studyPoints: number;
  unlockedIds: string[];
  equippedTowerSkinId: string;
  equippedEnemySkinId: string;
  equippedPerkIds: string[];
  catalog: RewardDef[];
  maxEquippedPerks: number;
};

const TABS: { id: RewardCategory; label: string }[] = [
  { id: "tower_skin", label: "Helper colors" },
  { id: "enemy_skin", label: "Card styles" },
  { id: "perk", label: "School perks" },
];

export function StudentRewardsPanel({ initialStudyPoints }: { initialStudyPoints: number }) {
  const [tab, setTab] = useState<RewardCategory>("tower_skin");
  const [data, setData] = useState<RewardsState | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/student/rewards", { credentials: "include" });
    const json = (await res.json()) as RewardsState & { error?: string };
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

  async function purchase(rewardId: string) {
    setBusy(rewardId);
    setMsg(null);
    try {
      const res = await fetch("/api/student/rewards/purchase", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rewardId }),
      });
      const json = (await res.json()) as RewardsState & { error?: string; message?: string };
      if (!res.ok) {
        setMsg(json.error ?? "Purchase failed.");
        return;
      }
      setData(json);
      setMsg(json.message ?? "Unlocked!");
    } catch {
      setMsg("Network error.");
    } finally {
      setBusy(null);
    }
  }

  async function equip(rewardId: string) {
    setBusy(rewardId);
    setMsg(null);
    try {
      const res = await fetch("/api/student/rewards/equip", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rewardId }),
      });
      const json = (await res.json()) as RewardsState & { error?: string };
      if (!res.ok) {
        setMsg(json.error ?? "Could not equip.");
        return;
      }
      setData(json);
      setMsg("Loadout updated.");
    } catch {
      setMsg("Network error.");
    } finally {
      setBusy(null);
    }
  }

  function isEquipped(reward: RewardDef): boolean {
    if (!data) return false;
    if (reward.category === "tower_skin") return data.equippedTowerSkinId === reward.id;
    if (reward.category === "enemy_skin") return data.equippedEnemySkinId === reward.id;
    return data.equippedPerkIds.includes(reward.id);
  }

  const points = data?.studyPoints ?? initialStudyPoints;
  const items = data?.catalog.filter((r) => r.category === tab) ?? [];

  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Rewards shop</h2>
          <p className="mt-1 max-w-xl text-sm text-muted">
            Earn study points by answering lesson questions. Spend them on helper colors, review
            card styles, and school perks that stay with you in every lesson game.
          </p>
        </div>
        <div className="rounded-xl border border-[var(--accent-2)]/40 bg-[var(--accent-2)]/10 px-5 py-3 text-center">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--accent-2)]">
            Study points
          </p>
          <p className="text-3xl font-bold text-[var(--accent-2)]">{points}</p>
        </div>
      </div>

      <p className="mt-4 text-xs text-muted">
        +10 per correct answer · +3 if wrong · bonus when you finish a question wave
      </p>

      {msg && (
        <p className="mt-3 rounded-lg bg-[var(--bg)] px-3 py-2 text-sm text-[var(--accent-2)]">
          {msg}
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === t.id
                ? "bg-[var(--accent)] text-[#0b1020]"
                : "border border-[var(--border)] text-muted hover:border-[var(--accent)]/50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="mt-8 text-center text-sm text-muted">Loading rewards…</p>
      ) : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {items.map((reward) => {
            const unlocked = data?.unlockedIds.includes(reward.id) ?? false;
            const equipped = isEquipped(reward);
            const isPerk = reward.category === "perk";
            return (
              <li
                key={reward.id}
                className={`rounded-xl border p-4 ${
                  equipped
                    ? "border-[var(--accent-2)] bg-[var(--accent-2)]/10"
                    : "border-[var(--border)] bg-[var(--bg)]"
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className="text-2xl" aria-hidden>
                    {reward.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{reward.name}</p>
                    <p className="mt-1 text-xs text-muted">{reward.description}</p>
                    {reward.cost > 0 && !unlocked && (
                      <p className="mt-2 text-sm font-medium text-[var(--accent-2)]">
                        {reward.cost} pts
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {!unlocked && reward.cost > 0 && (
                    <button
                      type="button"
                      disabled={busy === reward.id || points < reward.cost}
                      onClick={() => void purchase(reward.id)}
                      className="rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[#0b1020] disabled:opacity-50"
                    >
                      {busy === reward.id ? "…" : "Unlock"}
                    </button>
                  )}
                  {unlocked && !isPerk && (
                    <button
                      type="button"
                      disabled={busy === reward.id || equipped}
                      onClick={() => void equip(reward.id)}
                      className="rounded-lg border border-[var(--accent-2)] px-3 py-2 text-xs font-semibold text-[var(--accent-2)] disabled:opacity-50"
                    >
                      {equipped ? "Equipped" : "Equip"}
                    </button>
                  )}
                  {unlocked && isPerk && (
                    <button
                      type="button"
                      disabled={busy === reward.id}
                      onClick={() => void equip(reward.id)}
                      className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                        equipped
                          ? "bg-[var(--accent-2)] text-[#0b1020]"
                          : "border border-[var(--border)] text-muted"
                      }`}
                    >
                      {equipped ? "Equipped (tap to remove)" : "Equip perk"}
                    </button>
                  )}
                  {unlocked && reward.cost === 0 && !isPerk && equipped && (
                    <span className="self-center text-xs text-[var(--accent-2)]">Default</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {data && tab === "perk" && (
        <p className="mt-4 text-xs text-muted">
          Equipped perks: {data.equippedPerkIds.length} / {data.maxEquippedPerks}
        </p>
      )}

      <Link
        href="/student"
        className="mt-8 inline-block text-sm font-medium text-[var(--accent-2)] hover:underline"
      >
        ← Back to dashboard
      </Link>
    </section>
  );
}
