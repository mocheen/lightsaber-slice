// 斩击特效系统：Canvas 粒子系统，每次挥动时触发。
// 独立于 trail 的 Canvas 覆盖层，各特效不依赖任何图片资源。

export type SlashEffect = 'none' | 'particles' | 'stars' | 'hearts' | 'lightning';

const OVERLAY_ID = 'lightsaber-effect-overlay';
const MAX_PARTICLES = 300;
const SPAWN_DISTANCE = 15; // 每移动多少像素触发一次新粒子

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;  // 1 = 刚出生, 0 = 死亡
  decay: number; // 每帧衰减量
  size: number;
  type: 'circle' | 'star' | 'heart' | 'lightning';
  color: string;
  rotation: number;
  rotSpeed: number;
  /** lightning 专用：预计算的锯齿折线点（相对坐标） */
  points?: { x: number; y: number }[];
}

let currentEffect: SlashEffect = 'none';
let particles: Particle[] = [];
let overlay: HTMLDivElement | null = null;
let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let rafId: number | null = null;
let lastSpawnX = 0;
let lastSpawnY = 0;

/** 设置当前特效类型 */
export function setSlashEffect(effect: SlashEffect): void {
  currentEffect = effect;
}

/** 重置 spawn 距离追踪（pointerdown 时调用，传入初始位置以确保第一次移动方向正确） */
export function resetEffectSpawn(x?: number, y?: number): void {
  lastSpawnX = x ?? 0;
  lastSpawnY = y ?? 0;
}

function ensureOverlay(): void {
  if (overlay) return;
  overlay = document.createElement('div');
  overlay.id = OVERLAY_ID;
  overlay.style.cssText = [
    'position: fixed',
    'inset: 0',
    'width: 100vw',
    'height: 100vh',
    'pointer-events: none',
    'z-index: 2147483648',
  ].join('; ');

  canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%;';
  ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas = null;
    return;
  }

  overlay.append(canvas);
  document.documentElement.append(overlay);
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas, { passive: true });
}

function resizeCanvas(): void {
  if (!canvas || !ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// ── 各特效粒子生成 ────────────────────────────────────────

function spawnParticles(x: number, y: number, color: string): void {
  const count = 4;
  for (let i = 0; i < count; i++) {
    if (particles.length >= MAX_PARTICLES) break;
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.5 + Math.random() * 2.5;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.5,
      life: 1,
      decay: 0.02 + Math.random() * 0.02,
      size: 3 + Math.random() * 4,
      type: 'circle',
      color,
      rotation: 0,
      rotSpeed: 0,
    });
  }
}

function spawnStars(x: number, y: number): void {
  const count = 3;
  for (let i = 0; i < count; i++) {
    if (particles.length >= MAX_PARTICLES) break;
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 2;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1,
      life: 1,
      decay: 0.015 + Math.random() * 0.015,
      size: 5 + Math.random() * 5,
      type: 'star',
      color: '#FFD700',
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.1,
    });
  }
}

function spawnHearts(x: number, y: number): void {
  const count = 1;
  for (let i = 0; i < count; i++) {
    if (particles.length >= MAX_PARTICLES) break;
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 1.5,
      vy: -1.5 - Math.random() * 1.5,
      life: 1,
      decay: 0.01 + Math.random() * 0.008,
      size: 8 + Math.random() * 6,
      type: 'heart',
      color: '#FF69B4',
      rotation: 0,
      rotSpeed: 0,
    });
  }
}

function spawnLightning(x: number, y: number, dirX: number, dirY: number): void {
  if (particles.length >= MAX_PARTICLES) return;

  // 归一化方向
  const len = Math.hypot(dirX, dirY);
  let nx: number, ny: number;
  if (len < 1) {
    nx = 0; ny = -1; // 无方向时向上（fallback）
  } else {
    nx = dirX / len; ny = dirY / len;
  }
  // 垂直方向（用于随机分支）
  const perpX = -ny;
  const perpY = nx;

  const segmentLen = 8 + Math.random() * 12;
  const segments = 5 + Math.floor(Math.random() * 4);
  const pts: { x: number; y: number }[] = [{ x: 0, y: 0 }];
  let cx = 0, cy = 0;
  for (let i = 0; i < segments; i++) {
    // 沿切线方向向后（特效不应比斩击更快）
    cx -= nx * segmentLen;
    cy -= ny * segmentLen;
    // 垂直方向大幅随机偏移，形成夸张锯齿
    cx += perpX * (Math.random() - 0.5) * 25;
    cy += perpY * (Math.random() - 0.5) * 25;
    pts.push({ x: cx, y: cy });
  }
  particles.push({
    x, y,
    vx: 0, vy: 0,
    life: 1,
    decay: 0.04 + Math.random() * 0.025,
    size: 2,
    type: 'lightning',
    color: '#FFD700',
    rotation: 0,
    rotSpeed: 0,
    points: pts,
  });
}

// ── 外部触发入口 ──────────────────────────────────────────

/**
 * 在指针移动时调用，会在内部按距离节流。
 * @param trailColor 当前拖尾颜色（粒子特效使用）
 */
export function triggerEffect(x: number, y: number, trailColor: string): void {
  if (currentEffect === 'none') return;

  // 记录上一次 spawn 位置，用于计算闪电方向
  const prevX = lastSpawnX;
  const prevY = lastSpawnY;

  // 距离节流
  let shouldSpawn = false;
  if (lastSpawnX === 0 && lastSpawnY === 0) {
    shouldSpawn = true;
  } else {
    const dx = x - lastSpawnX;
    const dy = y - lastSpawnY;
    shouldSpawn = (dx * dx + dy * dy >= SPAWN_DISTANCE * SPAWN_DISTANCE);
  }
  if (!shouldSpawn) return;

  lastSpawnX = x;
  lastSpawnY = y;

  ensureOverlay();
  startFrame();

  const dirX = x - prevX;
  const dirY = y - prevY;

  switch (currentEffect) {
    case 'particles':
      spawnParticles(x, y, trailColor);
      break;
    case 'stars':
      spawnStars(x, y);
      break;
    case 'hearts':
      spawnHearts(x, y);
      break;
    case 'lightning':
      spawnLightning(x, y, dirX, dirY);
      break;
  }
}

// ── 渲染循环 ──────────────────────────────────────────────

function startFrame(): void {
  if (rafId !== null) return;
  rafId = requestAnimationFrame(frame);
}

function frame(): void {
  if (!ctx || !canvas) {
    rafId = null;
    return;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  let alive = false;
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= p.decay;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    alive = true;

    p.x += p.vx;
    p.y += p.vy;
    p.rotation += p.rotSpeed;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.globalAlpha = p.life;

    switch (p.type) {
      case 'circle':
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
        break;
      case 'star':
        drawStar(ctx, 0, 0, p.size, p.size * 0.4, 5);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0;
        break;
      case 'heart':
        drawHeart(ctx, 0, 0, p.size);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 6;
        ctx.fill();
        ctx.shadowBlur = 0;
        break;
      case 'lightning':
        if (p.points) {
          ctx.beginPath();
          ctx.moveTo(p.points[0].x, p.points[0].y);
          for (let j = 1; j < p.points.length; j++) {
            ctx.lineTo(p.points[j].x, p.points[j].y);
          }
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 12;
          ctx.stroke();
          ctx.shadowBlur = 0;
        }
        break;
    }

    ctx.restore();
  }

  if (alive) {
    rafId = requestAnimationFrame(frame);
  } else {
    rafId = null;
  }
}

// ── 绘图工具 ──────────────────────────────────────────────

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number,
  outerR: number, innerR: number, points: number,
): void {
  const step = Math.PI / points;
  ctx.beginPath();
  for (let i = 0; i < 2 * points; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = i * step - Math.PI / 2;
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawHeart(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, size: number,
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.3);
  ctx.bezierCurveTo(
    cx - size * 0.5, cy - size * 0.3,
    cx - size, cy + size * 0.2,
    cx, cy + size,
  );
  ctx.bezierCurveTo(
    cx + size, cy + size * 0.2,
    cx + size * 0.5, cy - size * 0.3,
    cx, cy + size * 0.3,
  );
  ctx.closePath();
}

// ── 清理 ──────────────────────────────────────────────────

/** 清空所有粒子（pointerup 时调用，让旧粒子自然淡出即可） */
export function clearEffects(): void {
  particles = [];
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  if (ctx && canvas) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}

/** 完全移除效果 overlay（deactivate 时调用） */
export function removeEffectOverlay(): void {
  clearEffects();
  window.removeEventListener('resize', resizeCanvas);
  overlay?.remove();
  overlay = null;
  canvas = null;
  ctx = null;
}