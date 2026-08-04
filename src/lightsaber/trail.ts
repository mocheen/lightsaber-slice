// 剑迹绘制：在页面顶层叠加一个 Canvas，用滑动窗口画拖尾。
// 只保留最近 N 个点，每帧 rAF 重绘，越老的点越淡越细，形成自然拖尾。
// 激活时 createTrail，挥剑时 addPoint，松手时 fadeOutTrail。

const OVERLAY_ID = 'lightsaber-trail-overlay';

// 滑动窗口大小：只保留最近 N 个点，约 0.4 秒的轨迹
const MAX_POINTS = 28;
// 当前拖尾颜色（可变，支持商城换色）
let trailColorR = 34;
let trailColorG = 211;
let trailColorB = 238;

/** 设置拖尾颜色（十六进制色值，如 "#FF4444"） */
export function setTrailColor(hex: string): void {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
    trailColorR = r;
    trailColorG = g;
    trailColorB = b;
  }
}

/** 获取当前拖尾颜色（十六进制） */
export function getTrailColor(): string {
  const r = trailColorR.toString(16).padStart(2, '0');
  const g = trailColorG.toString(16).padStart(2, '0');
  const b = trailColorB.toString(16).padStart(2, '0');
  return `#${r}${g}${b}`;
}

// ── 轨迹皮肤 ──────────────────────────────────────────────

export type TrailSkin = 'solid' | 'dashed' | 'glow' | 'gradient' | 'ghost' | 'invisible';

let trailSkin: TrailSkin = 'solid';

/** 设置轨迹皮肤 */
export function setTrailSkin(skin: TrailSkin): void {
  trailSkin = skin;
}

/** 获取当前轨迹皮肤 */
export function getTrailSkin(): TrailSkin {
  return trailSkin;
}

let overlay: HTMLDivElement | null = null;
let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let points: { x: number; y: number }[] = [];
let rafId: number | null = null;
let fadeRafId: number | null = null;

/** 同步 canvas 尺寸到视口，处理 devicePixelRatio 保证清晰 */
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

// ── 各皮肤渲染函数 ────────────────────────────────────────

function drawSolid(ctx: CanvasRenderingContext2D): void {
  if (points.length < 2) return;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const t = i / (points.length - 1);

    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.lineWidth = 1.5 + t * 6.5;
    ctx.strokeStyle = `rgba(${trailColorR}, ${trailColorG}, ${trailColorB}, ${t * 0.95})`;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = `rgb(${trailColorR}, ${trailColorG}, ${trailColorB})`;
    ctx.shadowBlur = 4 + t * 8;
    ctx.stroke();
  }
}

function drawDashed(ctx: CanvasRenderingContext2D): void {
  if (points.length < 2) return;
  // 根据当前段长度动态调整虚线间距，保证视觉一致性
  ctx.setLineDash([6, 8]);
  ctx.lineDashOffset = 0;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const t = i / (points.length - 1);

    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.lineWidth = 1.5 + t * 6.5;
    ctx.strokeStyle = `rgba(${trailColorR}, ${trailColorG}, ${trailColorB}, ${t * 0.95})`;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.shadowColor = `rgb(${trailColorR}, ${trailColorG}, ${trailColorB})`;
    ctx.shadowBlur = 3 + t * 6;
    ctx.stroke();
  }
  ctx.setLineDash([]); // 重置
}

function drawGlow(ctx: CanvasRenderingContext2D): void {
  if (points.length < 2) return;
  // 先画外发光层（大模糊 + 半透明）
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const t = i / (points.length - 1);

    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.lineWidth = 2 + t * 10;
    ctx.strokeStyle = `rgba(${trailColorR}, ${trailColorG}, ${trailColorB}, ${t * 0.25})`;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = `rgb(${trailColorR}, ${trailColorG}, ${trailColorB})`;
    ctx.shadowBlur = 30 + t * 40;
    ctx.stroke();
  }
  // 再画核心层（亮 + 窄）
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const t = i / (points.length - 1);

    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.lineWidth = 1 + t * 4;
    ctx.strokeStyle = `rgba(255, 255, 255, ${t * 0.9})`;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = `rgb(${trailColorR}, ${trailColorG}, ${trailColorB})`;
    ctx.shadowBlur = 8 + t * 12;
    ctx.stroke();
  }
}

function drawGradient(ctx: CanvasRenderingContext2D): void {
  if (points.length < 2) return;
  // 从拖尾颜色渐变到白色
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const t = i / (points.length - 1);

    // 从尾部(原始色)渐变到头部(白色)
    const mix = t;
    const r = Math.round(trailColorR + (255 - trailColorR) * mix);
    const g = Math.round(trailColorG + (255 - trailColorG) * mix);
    const b = Math.round(trailColorB + (255 - trailColorB) * mix);

    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.lineWidth = 1.5 + t * 6.5;
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${t * 0.95})`;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = `rgb(${r}, ${g}, ${b})`;
    ctx.shadowBlur = 4 + t * 8;
    ctx.stroke();
  }
}

function drawGhost(ctx: CanvasRenderingContext2D): void {
  if (points.length < 2) return;
  // 画 3 层残影，偏移量和透明度递减
  const ghostLayers = [
    { offset: -8, alpha: 0.15, width: 0.5 },
    { offset: -4, alpha: 0.3, width: 0.7 },
    { offset: 0, alpha: 1.0, width: 1.0 },
  ];

  for (const layer of ghostLayers) {
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const t = i / (points.length - 1);

      ctx.beginPath();
      ctx.moveTo(prev.x + layer.offset, prev.y + layer.offset);
      ctx.lineTo(curr.x + layer.offset, curr.y + layer.offset);
      ctx.lineWidth = (1.5 + t * 6.5) * layer.width;
      ctx.strokeStyle = `rgba(${trailColorR}, ${trailColorG}, ${trailColorB}, ${t * 0.95 * layer.alpha})`;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = `rgb(${trailColorR}, ${trailColorG}, ${trailColorB})`;
      ctx.shadowBlur = (4 + t * 8) * layer.width;
      ctx.stroke();
    }
  }
}

function drawInvisible(_ctx: CanvasRenderingContext2D): void {
  // 不画任何东西
}

/** 每帧重绘：清空 + 按皮肤选择对应的渲染函数 */
function draw(): void {
  if (!ctx || !canvas) {
    rafId = requestAnimationFrame(draw);
    return;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (points.length < 2) {
    rafId = requestAnimationFrame(draw);
    return;
  }

  switch (trailSkin) {
    case 'dashed':
      drawDashed(ctx);
      break;
    case 'glow':
      drawGlow(ctx);
      break;
    case 'gradient':
      drawGradient(ctx);
      break;
    case 'ghost':
      drawGhost(ctx);
      break;
    case 'invisible':
      drawInvisible(ctx);
      break;
    case 'solid':
    default:
      drawSolid(ctx);
      break;
  }

  rafId = requestAnimationFrame(draw);
}

export function createTrail(): void {
  if (overlay) {
    // 已存在：重置点并恢复 opacity，继续画
    points = [];
    if (canvas) canvas.style.opacity = '1';
    if (rafId === null) {
      rafId = requestAnimationFrame(draw);
    }
    return;
  }

  overlay = document.createElement('div');
  overlay.id = OVERLAY_ID;
  overlay.style.cssText = [
    'position: fixed',
    'inset: 0',
    'width: 100vw',
    'height: 100vh',
    'pointer-events: none',
    'z-index: 2147483647',
  ].join('; ');

  canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%;';
  canvas.setAttribute('data-lightsaber-trail', '');
  ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas = null;
    return;
  }

  overlay.append(canvas);
  document.documentElement.append(overlay);
  resizeCanvas();

  // 监听窗口尺寸变化
  window.addEventListener('resize', resizeCanvas, { passive: true });

  points = [];
  rafId = requestAnimationFrame(draw);
}

/** 添加一个轨迹点，超出窗口则丢弃最老的 */
export function addPoint(x: number, y: number): void {
  if (!ctx) return;
  points.push({ x, y });
  if (points.length > MAX_POINTS) {
    points.shift();
  }
}

/**
 * 获取稍早的轨迹点，用于确定入射方向。
 * offset=1 表示最近添加的点之前一个点，offset=2 再往前一个，以此类推。
 * 若历史不足，返回最早的点；若无历史返回 null。
 */
export function getRecentPoint(offset = 1): { x: number; y: number } | null {
  if (points.length === 0) return null;
  const idx = Math.max(0, points.length - 1 - offset);
  return points[idx];
}

/** 淡出轨迹并在淡出完成后清理点（保留 overlay 供下次使用） */
export function fadeOutTrail(): void {
  if (!canvas) return;

  // 停止绘制循环
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }

  // 用 canvas opacity transition 淡出
  canvas.style.transition = 'opacity 200ms ease-out';
  canvas.style.opacity = '0';

  // 清理动画
  if (fadeRafId !== null) {
    clearTimeout(fadeRafId);
  }
  fadeRafId = window.setTimeout(() => {
    fadeRafId = null;
    clearTrail();
  }, 220) as unknown as number;
}

/** 清空轨迹点并重置 canvas 状态（保留 overlay） */
export function clearTrail(): void {
  points = [];
  if (ctx && canvas) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvas.style.transition = '';
    canvas.style.opacity = '1';
  }
}

/** 完全移除 overlay（关闭光剑时调用） */
export function removeTrail(): void {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  if (fadeRafId !== null) {
    clearTimeout(fadeRafId);
    fadeRafId = null;
  }
  window.removeEventListener('resize', resizeCanvas);
  overlay?.remove();
  overlay = null;
  canvas = null;
  ctx = null;
  points = [];
}