// 挂机模式：光剑自动在页面滑动，轨迹类似老式 DVD 待机动画。
// 碰到视口边缘反弹，初始方向随机。手动移动鼠标或按 Esc 停止。
// 直接复用 trail 与 slicer，每帧喂入合成点位。
// 支持多种运动路径策略，通过 equip 配置切换。

import {
  createTrail,
  addPoint,
  fadeOutTrail,
  getRecentPoint,
  getTrailColor,
} from './trail';
import { sliceElementsAtPoint, clearAllSlices } from './slicer';
import { triggerEffect, resetEffectSpawn } from './slash-effect';

// 每帧移动速度基数（px/frame），约 300px/s @60fps
const BASE_SPEED = 5;
// 两次切割采样的最小距离（px），与 controller 保持一致
const MIN_SLICE_DISTANCE_PX = 18;

let idleActive = false;
let rafId: number | null = null;
let posX = 0;
let posY = 0;
let vx = 0;
let vy = 0;
let lastSliceX = 0;
let lastSliceY = 0;
let onStopCallback: (() => void) | null = null;

// ── 路径策略 ──────────────────────────────────────────────

export type IdlePath = 'bounce' | 'spiral' | 'random' | 'rain' | 'sine';

let currentPath: IdlePath = 'bounce';

// 策略运行状态
let pathFrame = 0;
let spiralCenterX = 0;
let spiralCenterY = 0;
let spiralAngle = 0;
let spiralRadius = 0;
let randomChangeTimer = 0;
let rainTargetX = 0;
let rainTargetY = 0;
let rainPauseTimer = 0;
let isRainPaused = false;
let sineDir = 1;
let sineBaseY = 0;
let sineAmp = 60;
let sinePhase = 0;

// ── 策略初始化 ────────────────────────────────────────────

function initRain(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  // 选一个较远的目标点（至少距离当前位置 200px）
  for (let attempt = 0; attempt < 10; attempt++) {
    rainTargetX = 50 + Math.random() * Math.max(w - 100, 50);
    rainTargetY = 50 + Math.random() * Math.max(h - 100, 50);
    const dx = rainTargetX - posX;
    const dy = rainTargetY - posY;
    if (dx * dx + dy * dy >= 200 * 200) break;
  }
  // 随机起点
  posX = 50 + Math.random() * Math.max(w - 100, 50);
  posY = 50 + Math.random() * Math.max(h - 100, 50);
  // 朝向目标移动
  const dx = rainTargetX - posX;
  const dy = rainTargetY - posY;
  const dist = Math.hypot(dx, dy);
  if (dist > 0) {
    vx = (dx / dist) * BASE_SPEED * 0.9;
    vy = (dy / dist) * BASE_SPEED * 0.9;
  } else {
    vx = 0; vy = 0;
  }
  isRainPaused = false;
  rainPauseTimer = 0;
}

function initStrategy(path: IdlePath): void {
  currentPath = path;
  pathFrame = 0;

  const w = window.innerWidth;
  const h = window.innerHeight;

  switch (path) {
    case 'bounce': {
      const angle = Math.random() * Math.PI * 2;
      vx = Math.cos(angle) * BASE_SPEED;
      vy = Math.sin(angle) * BASE_SPEED;
      posX = w / 2;
      posY = h / 2;
      break;
    }
    case 'spiral': {
      spiralCenterX = w / 2;
      spiralCenterY = h / 2;
      spiralAngle = 0;
      spiralRadius = 0;
      posX = spiralCenterX;
      posY = spiralCenterY;
      vx = 0;
      vy = 0;
      break;
    }
    case 'random': {
      const a = Math.random() * Math.PI * 2;
      vx = Math.cos(a) * BASE_SPEED * 0.8;
      vy = Math.sin(a) * BASE_SPEED * 0.8;
      posX = w / 2;
      posY = h / 2;
      randomChangeTimer = 30 + Math.floor(Math.random() * 60);
      break;
    }
    case 'rain': {
      initRain();
      break;
    }
    case 'sine': {
      posX = 50;
      sineBaseY = h / 2;
      sineAmp = 40 + Math.random() * 60;
      sineDir = 1;
      sinePhase = 0;
      vx = BASE_SPEED * 1.2;
      vy = 0;
      posY = sineBaseY;
      break;
    }
  }

  lastSliceX = posX;
  lastSliceY = posY;
}

// ── 策略每帧更新 ──────────────────────────────────────────

function tickStrategy(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  pathFrame++;

  switch (currentPath) {
    case 'bounce': {
      posX += vx;
      posY += vy;
      if (posX <= 0) { posX = 0; vx = Math.abs(vx); }
      else if (posX >= w) { posX = w; vx = -Math.abs(vx); }
      if (posY <= 0) { posY = 0; vy = Math.abs(vy); }
      else if (posY >= h) { posY = h; vy = -Math.abs(vy); }
      break;
    }
    case 'spiral': {
      // 固定线速度：角速度随半径增大而减小
      const minRadius = 20;
      const effectiveR = Math.max(spiralRadius, minRadius);
      const tangentialSpeed = Math.sqrt(BASE_SPEED * BASE_SPEED - 0.25);
      spiralAngle += tangentialSpeed / effectiveR;
      spiralRadius += 0.5;
      // 螺旋中心缓慢漂移，轨迹更自然
      const cx = spiralCenterX + Math.sin(pathFrame * 0.002) * 100;
      const cy = spiralCenterY + Math.cos(pathFrame * 0.003) * 80;
      posX = cx + Math.cos(spiralAngle) * spiralRadius;
      posY = cy + Math.sin(spiralAngle) * spiralRadius;
      // 超出边界时重置到视口内随机中心
      if (posX < -50 || posX > w + 50 || posY < -50 || posY > h + 50) {
        spiralCenterX = 100 + Math.random() * Math.max(w - 200, 50);
        spiralCenterY = 100 + Math.random() * Math.max(h - 200, 50);
        spiralRadius = 0;
        spiralAngle = Math.random() * Math.PI * 2;
      }
      break;
    }
    case 'random': {
      posX += vx;
      posY += vy;
      randomChangeTimer--;
      if (randomChangeTimer <= 0) {
        const a = Math.random() * Math.PI * 2;
        vx = Math.cos(a) * BASE_SPEED * 0.8;
        vy = Math.sin(a) * BASE_SPEED * 0.8;
        randomChangeTimer = 30 + Math.floor(Math.random() * 60);
      }
      // 软边界：靠近边界时慢慢转向
      const margin = 80;
      if (posX < margin) vx += 0.3;
      else if (posX > w - margin) vx -= 0.3;
      if (posY < margin) vy += 0.3;
      else if (posY > h - margin) vy -= 0.3;
      // 限制速度
      const spd = Math.hypot(vx, vy);
      if (spd > BASE_SPEED) {
        vx = (vx / spd) * BASE_SPEED;
        vy = (vy / spd) * BASE_SPEED;
      }
      // 硬边界
      posX = Math.max(0, Math.min(w, posX));
      posY = Math.max(0, Math.min(h, posY));
      break;
    }
    case 'rain': {
      if (isRainPaused) {
        rainPauseTimer--;
        if (rainPauseTimer <= 0) {
          // 暂停结束，选新目标
          isRainPaused = false;
          const w = window.innerWidth;
          const h = window.innerHeight;
          // 选较远的目标点
          for (let attempt = 0; attempt < 10; attempt++) {
            rainTargetX = 50 + Math.random() * Math.max(w - 100, 50);
            rainTargetY = 50 + Math.random() * Math.max(h - 100, 50);
            const dx = rainTargetX - posX;
            const dy = rainTargetY - posY;
            if (dx * dx + dy * dy >= 200 * 200) break;
          }
          const dx = rainTargetX - posX;
          const dy = rainTargetY - posY;
          const dist = Math.hypot(dx, dy);
          if (dist > 0) {
            vx = (dx / dist) * BASE_SPEED * 0.9;
            vy = (dy / dist) * BASE_SPEED * 0.9;
          }
        }
      } else {
        posX += vx;
        posY += vy;
        const dx = rainTargetX - posX;
        const dy = rainTargetY - posY;
        if (dx * dx + dy * dy < 20 * 20) {
          // 到达目标，暂停 0.5-1.5 秒
          isRainPaused = true;
          vx = 0;
          vy = 0;
          rainPauseTimer = 30 + Math.floor(Math.random() * 60);
        }
      }
      break;
    }
    case 'sine': {
      posX += vx * sineDir;
      sinePhase += 0.08;
      posY = sineBaseY + Math.sin(sinePhase) * sineAmp;
      // 左右边界反弹
      if (posX <= 0) { posX = 0; sineDir = 1; }
      else if (posX >= w) { posX = w; sineDir = -1; }
      // 垂直边界修正
      posY = Math.max(0, Math.min(h, posY));
      break;
    }
  }
}

// ── 事件处理 ──────────────────────────────────────────────

function handleUserPointerMove(e: PointerEvent): void {
  if (!e.isTrusted) return;
  void stopIdle();
}

function handleUserKeyDown(e: KeyboardEvent): void {
  if (!e.isTrusted) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopImmediatePropagation();
    void stopIdle();
  }
}

// ── 主循环 ────────────────────────────────────────────────

function tick(): void {
  if (!idleActive) return;

  tickStrategy();

  // 剑迹始终更新
  addPoint(posX, posY);

  // 斩击特效
  triggerEffect(posX, posY, getTrailColor());

  // 切割采样：距离上次切割至少 MIN_SLICE_DISTANCE_PX
  const ddx = posX - lastSliceX;
  const ddy = posY - lastSliceY;
  if (ddx * ddx + ddy * ddy >= MIN_SLICE_DISTANCE_PX * MIN_SLICE_DISTANCE_PX) {
    const prev = getRecentPoint(1);
    lastSliceX = posX;
    lastSliceY = posY;
    sliceElementsAtPoint(posX, posY, prev?.x, prev?.y);
  }

  rafId = requestAnimationFrame(tick);
}

/**
 * 启动挂机模式，可指定路径策略。
 * @param path 路径策略，默认 'bounce'
 * @param onStop 停止时的回调
 */
export function startIdle(path: IdlePath = 'bounce', onStop?: () => void): boolean {
  if (idleActive) return false;
  idleActive = true;
  onStopCallback = onStop ?? null;

  initStrategy(path);

  createTrail();
  addPoint(posX, posY);
  resetEffectSpawn(posX, posY);

  window.addEventListener('pointermove', handleUserPointerMove, true);
  window.addEventListener('keydown', handleUserKeyDown, true);

  rafId = requestAnimationFrame(tick);

  return true;
}

export function stopIdle(): boolean {
  if (!idleActive) return false;
  idleActive = false;

  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }

  window.removeEventListener('pointermove', handleUserPointerMove, true);
  window.removeEventListener('keydown', handleUserKeyDown, true);

  fadeOutTrail();
  clearAllSlices();

  const cb = onStopCallback;
  onStopCallback = null;
  cb?.();

  return true;
}

export function isIdleActive(): boolean {
  return idleActive;
}