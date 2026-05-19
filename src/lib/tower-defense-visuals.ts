import { CANVAS_HEIGHT, CANVAS_WIDTH, GAME_PATH } from "@/lib/tower-placement";
import type { EnemySkinTheme, TowerSkinTheme } from "@/lib/reward-catalog";
import { blendColor } from "@/lib/reward-catalog";
import { getEngineerConfig } from "@/lib/engineer-tower";
import type { TowerStats, TowerTypeId } from "@/lib/tower-types";

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: "spark" | "smoke" | "ring" | "float";
  text?: string;
};

export type MuzzleFlash = {
  x: number;
  y: number;
  angle: number;
  life: number;
  color: string;
};

export function spawnParticles(
  list: Particle[],
  x: number,
  y: number,
  color: string,
  count: number,
  opts?: { speed?: number; size?: number; kind?: Particle["kind"]; upward?: boolean },
) {
  const speed = opts?.speed ?? 120;
  const size = opts?.size ?? 3;
  const kind = opts?.kind ?? "spark";
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    list.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v + (opts?.upward ? -40 - Math.random() * 60 : 0),
      life: 0.25 + Math.random() * 0.35,
      maxLife: 0.6,
      size: size * (0.6 + Math.random() * 0.8),
      color,
      kind,
    });
  }
}

export function spawnImpact(list: Particle[], x: number, y: number, color: string, big = false) {
  spawnParticles(list, x, y, color, big ? 14 : 8, { speed: big ? 160 : 100, size: big ? 4 : 2.5 });
  spawnParticles(list, x, y, "#ffffff", big ? 4 : 2, { speed: 60, size: 2 });
}

export function spawnDeathBurst(list: Particle[], x: number, y: number) {
  spawnParticles(list, x, y, "#fbbf24", 12, { speed: 140, size: 3.5 });
  spawnParticles(list, x, y, "#f87171", 6, { speed: 90, size: 2, kind: "smoke" });
}

export function spawnFloatDamage(list: Particle[], x: number, y: number, damage: number) {
  list.push({
    x,
    y: y - 8,
    vx: (Math.random() - 0.5) * 20,
    vy: -55,
    life: 0.85,
    maxLife: 0.85,
    size: 11,
    color: "#fef08a",
    kind: "float",
    text: String(Math.round(damage)),
  });
}

export function updateParticles(list: Particle[], dt: number) {
  for (const p of list) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === "spark") p.vy += 180 * dt;
    if (p.kind === "smoke") {
      p.vx *= 0.96;
      p.vy *= 0.96;
    }
    if (p.kind === "float") p.vy *= 0.98;
  }
  list.splice(0, list.length, ...list.filter((p) => p.life > 0));
}

export function updateMuzzleFlashes(list: MuzzleFlash[], dt: number) {
  for (const f of list) f.life -= dt;
  list.splice(0, list.length, ...list.filter((f) => f.life > 0));
}

export function drawBackground(ctx: CanvasRenderingContext2D, time: number) {
  const g = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  g.addColorStop(0, "#0a1020");
  g.addColorStop(0.45, "#0f1a35");
  g.addColorStop(1, "#0c1428");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.fillStyle = "rgba(79, 209, 197, 0.04)";
  for (let i = 0; i < 28; i++) {
    const sx = ((i * 97) % CANVAS_WIDTH) + Math.sin(time * 0.4 + i) * 6;
    const sy = ((i * 53) % CANVAS_HEIGHT) + Math.cos(time * 0.35 + i * 1.3) * 5;
    const r = 1 + (i % 3);
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = "rgba(42, 58, 102, 0.35)";
  ctx.lineWidth = 1;
  const grid = 26;
  for (let x = 0; x <= CANVAS_WIDTH; x += grid) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CANVAS_HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y <= CANVAS_HEIGHT; y += grid) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CANVAS_WIDTH, y);
    ctx.stroke();
  }

  const baseGlow = ctx.createRadialGradient(492, 300, 4, 492, 300, 48);
  baseGlow.addColorStop(0, "rgba(248, 113, 113, 0.35)");
  baseGlow.addColorStop(1, "rgba(248, 113, 113, 0)");
  ctx.fillStyle = baseGlow;
  ctx.beginPath();
  ctx.arc(492, 300, 48, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = "#f87171";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(492, 300, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fecaca";
  ctx.font = "bold 9px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("BASE", 492, 304);
  ctx.textAlign = "left";
}

export function drawPath(ctx: CanvasRenderingContext2D, time: number) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.2);

  ctx.save();
  ctx.shadowColor = "rgba(79, 209, 197, 0.25)";
  ctx.shadowBlur = 12 + pulse * 6;
  ctx.strokeStyle = "#1a2748";
  ctx.lineWidth = 28;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(GAME_PATH[0]!.x, GAME_PATH[0]!.y);
  for (let i = 1; i < GAME_PATH.length; i++) ctx.lineTo(GAME_PATH[i]!.x, GAME_PATH[i]!.y);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = "#2d4a7c";
  ctx.lineWidth = 20;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(GAME_PATH[0]!.x, GAME_PATH[0]!.y);
  for (let i = 1; i < GAME_PATH.length; i++) ctx.lineTo(GAME_PATH[i]!.x, GAME_PATH[i]!.y);
  ctx.stroke();

  ctx.strokeStyle = "rgba(147, 180, 255, 0.35)";
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 14]);
  ctx.lineDashOffset = -time * 42;
  ctx.beginPath();
  ctx.moveTo(GAME_PATH[0]!.x, GAME_PATH[0]!.y);
  for (let i = 1; i < GAME_PATH.length; i++) ctx.lineTo(GAME_PATH[i]!.x, GAME_PATH[i]!.y);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < GAME_PATH.length; i++) {
    const pt = GAME_PATH[i]!;
    const glow = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, 10);
    glow.addColorStop(0, "rgba(79, 209, 197, 0.5)");
    glow.addColorStop(1, "rgba(79, 209, 197, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 10, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawTraps(
  ctx: CanvasRenderingContext2D,
  traps: { x: number; y: number }[],
  time: number,
) {
  const pulse = 0.65 + 0.35 * Math.sin(time * 4);
  for (const trap of traps) {
    const { x, y } = trap;
    ctx.save();
    ctx.translate(x, y);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 18 * pulse);
    glow.addColorStop(0, "rgba(249, 115, 22, 0.55)");
    glow.addColorStop(1, "rgba(249, 115, 22, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 18 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#78350f";
    ctx.strokeStyle = "#fdba74";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + time * 0.5;
      const px = Math.cos(a) * 10;
      const py = Math.sin(a) * 7;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawTower(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  typeId: TowerTypeId,
  stats: TowerStats,
  selected: boolean,
  time: number,
  skin?: TowerSkinTheme,
) {
  const pulse = 0.85 + 0.15 * Math.sin(time * 4 + x * 0.02);
  const r = stats.radius;
  const towerColor = skin ? blendColor(stats.color, skin, 0.5) : stats.color;
  const accent = skin?.accent ?? "#c7d2fe";
  const glowColor = skin?.glow ?? stats.color;
  const displayStats = skin
    ? { ...stats, color: towerColor, projectileColor: skin.glow }
    : stats;

  const ringRadius =
    typeId === "engineer" ? getEngineerConfig(stats.level).buffRadius : stats.range;

  if (selected && ringRadius > 0) {
    ctx.strokeStyle =
      typeId === "engineer" ? "rgba(249, 115, 22, 0.2)" : "rgba(147, 180, 255, 0.22)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, ringRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle =
      typeId === "engineer" ? "rgba(253, 186, 116, 0.55)" : "rgba(232, 236, 255, 0.55)";
    ctx.setLineDash([6, 8]);
    ctx.lineDashOffset = time * 24;
    ctx.beginPath();
    ctx.arc(x, y, ringRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
  glow.addColorStop(0, glowColor + "66");
  glow.addColorStop(1, glowColor + "00");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.2 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y);
  const turretAngle = time * 1.8 + x * 0.01;

  if (typeId === "blaster") {
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = displayStats.color;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.rotate(turretAngle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r + 8, 0);
    ctx.stroke();
  } else if (typeId === "cannon") {
    ctx.fillStyle = "#334155";
    ctx.fillRect(-r - 2, -r - 2, (r + 2) * 2, (r + 2) * 2);
    ctx.fillStyle = displayStats.color;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.rotate(turretAngle * 0.5);
    ctx.fillStyle = "#78350f";
    ctx.fillRect(0, -4, r + 10, 8);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(r + 4, -3, 6, 6);
  } else if (typeId === "engineer") {
    ctx.fillStyle = "#431407";
    ctx.fillRect(-r - 3, -r - 2, (r + 3) * 2, r * 2 + 4);
    ctx.fillStyle = displayStats.color;
    ctx.beginPath();
    ctx.arc(0, 2, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fed7aa";
    ctx.fillRect(-r + 2, -r - 4, r - 2, 5);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r + 4, 0);
    ctx.lineTo(r + 6, 0);
    ctx.stroke();
    ctx.fillStyle = "#fdba74";
    ctx.fillRect(r + 2, -2, 4, 4);
  } else if (typeId === "sniper") {
    ctx.fillStyle = "#1e1b4b";
    ctx.beginPath();
    ctx.moveTo(0, -r - 2);
    ctx.lineTo(r + 2, 0);
    ctx.lineTo(0, r + 2);
    ctx.lineTo(-r - 2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = displayStats.color;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.rotate(turretAngle * 0.3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r + 14, 0);
    ctx.stroke();
  } else {
    const sides = 6;
    ctx.fillStyle = "#0f766e";
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + time * 0.5;
      const px = Math.cos(a) * (r + 1);
      const py = Math.sin(a) * (r + 1);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = displayStats.color;
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + time * 0.5;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();

  ctx.fillStyle = "#e8ecff";
  ctx.font = "bold 9px system-ui";
  ctx.textAlign = "center";
  ctx.fillText(`Lv${stats.level}`, x, y + r + 11);
  ctx.textAlign = "left";
}

export function drawEnemy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  id: number,
  hp: number,
  maxHp: number,
  frozen: boolean,
  time: number,
  skin: EnemySkinTheme,
) {
  const bob = Math.sin(time * 10 + id) * 2;
  const py = y + bob;
  const wobble = Math.sin(time * 6 + id * 0.7) * 0.08;

  const body = frozen ? "#67e8f9" : skin.body;
  const rim = frozen ? "#a5f3fc" : skin.rim;
  const eyes = frozen ? "#ecfeff" : skin.eyes;

  ctx.save();
  ctx.translate(x, py);
  ctx.rotate(wobble);

  ctx.shadowColor = body;
  ctx.shadowBlur = frozen ? 10 : skin.shape === "shadow" ? 14 : 6;
  ctx.fillStyle = "#1a2544";

  if (skin.shape === "slime") {
    ctx.beginPath();
    ctx.ellipse(0, 3, 12, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 1, 10, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (skin.shape === "robot") {
    ctx.fillRect(-11, -2, 22, 14);
    ctx.shadowBlur = 0;
    ctx.fillStyle = body;
    ctx.fillRect(-9, -4, 18, 12);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2;
    ctx.strokeRect(-9, -4, 18, 12);
    ctx.fillStyle = eyes;
    ctx.fillRect(-5, -1, 4, 4);
    ctx.fillRect(2, -1, 4, 4);
  } else if (skin.shape === "shadow") {
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.ellipse(0, 4, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(0, 2, 11, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  if (skin.shape !== "robot") {
    ctx.fillStyle = eyes;
    ctx.beginPath();
    ctx.arc(-3, -2, 2, 0, Math.PI * 2);
    ctx.arc(3, -2, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  const barW = 24;
  const ratio = Math.max(0, hp / maxHp);
  ctx.fillStyle = "rgba(11, 16, 32, 0.85)";
  ctx.fillRect(x - barW / 2 - 1, py - 18, barW + 2, 5);
  ctx.fillStyle = "#1a2544";
  ctx.fillRect(x - barW / 2, py - 17, barW, 3);
  ctx.fillStyle = ratio > 0.35 ? "#4fd1c5" : "#f87171";
  ctx.fillRect(x - barW / 2, py - 17, barW * ratio, 3);
}

export function drawProjectile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tx: number,
  ty: number,
  color: string,
  splash?: number,
  time?: number,
) {
  const dx = tx - x;
  const dy = ty - y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = dx / len;
  const ny = dy / len;

  const grad = ctx.createLinearGradient(x - nx * 18, y - ny * 18, x, y);
  grad.addColorStop(0, color + "00");
  grad.addColorStop(1, color);
  ctx.strokeStyle = grad;
  ctx.lineWidth = splash ? 4 : 2.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - nx * (splash ? 22 : 14), y - ny * (splash ? 22 : 14));
  ctx.lineTo(x, y);
  ctx.stroke();

  const radius = splash ? 7 : 5;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  if (splash) {
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, radius + 2 + (time ? Math.sin(time * 20) : 0), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
}

export function drawMuzzleFlash(ctx: CanvasRenderingContext2D, flashes: MuzzleFlash[]) {
  for (const f of flashes) {
    const alpha = Math.min(1, f.life / 0.08);
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.angle);
    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 14);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.4, f.color);
    g.addColorStop(1, f.color + "00");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(8, 0, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  for (const p of particles) {
    const t = p.life / p.maxLife;
    ctx.globalAlpha = Math.min(1, t * 1.4);

    if (p.kind === "float" && p.text) {
      ctx.font = `bold ${p.size}px system-ui`;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = "rgba(11, 16, 32, 0.7)";
      ctx.lineWidth = 3;
      ctx.textAlign = "center";
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillText(p.text, p.x, p.y);
      ctx.textAlign = "left";
      continue;
    }

    if (p.kind === "ring") {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - t), 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }

    ctx.fillStyle = p.kind === "smoke" ? p.color + "aa" : p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * t, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawPrepOverlay(
  ctx: CanvasRenderingContext2D,
  prepLeft: number,
  time: number,
  prepTitle = "Prep time",
  prepHint = "Place or upgrade helpers →",
) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 5);
  ctx.fillStyle = `rgba(11, 16, 32, ${0.55 + pulse * 0.08})`;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const ringR = 36 + pulse * 8;
  ctx.strokeStyle = `rgba(79, 209, 197, ${0.35 + pulse * 0.25})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 10, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#4fd1c5";
  ctx.font = "bold 26px system-ui";
  ctx.textAlign = "center";
  ctx.fillText(`${Math.ceil(prepLeft)}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 2);
  ctx.font = "600 14px system-ui";
  ctx.fillStyle = "#9aa8d4";
  ctx.fillText(prepTitle, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 22);
  ctx.font = "12px system-ui";
  ctx.fillText(prepHint, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 42);
  ctx.textAlign = "left";
}

export function drawWaveBanner(
  ctx: CanvasRenderingContext2D,
  wave: number,
  time: number,
  roundLabel?: string,
) {
  if (time > 2.5) return;
  const alpha = time < 0.3 ? time / 0.3 : time > 2 ? (2.5 - time) / 0.5 : 1;
  ctx.globalAlpha = alpha * 0.9;
  ctx.fillStyle = "rgba(79, 209, 197, 0.15)";
  ctx.fillRect(0, 12, CANVAS_WIDTH, 36);
  ctx.fillStyle = "#4fd1c5";
  ctx.font = "bold 16px system-ui";
  ctx.textAlign = "center";
  ctx.fillText(roundLabel ?? `Round ${wave}`, CANVAS_WIDTH / 2, 36);
  ctx.textAlign = "left";
  ctx.globalAlpha = 1;
}
