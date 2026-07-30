// 挂机模式：光剑自动在页面滑动，轨迹类似老式 DVD 待机动画。
// 碰到视口边缘反弹，初始方向随机。手动移动鼠标或按 Esc 停止。
// 直接复用 trail 与 slicer，每帧喂入合成点位。

import {
  createTrail,
  addPoint,
  fadeOutTrail,
  getRecentPoint,
} from './trail';
import { sliceElementsAtPoint, clearAllSlices } from './slicer';

// 每帧移动速度（px/frame），约 300px/s @60fps
const SPEED = 5;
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

function handleUserPointerMove(e: PointerEvent): void {
  // 只响应真实用户输入，忽略合成事件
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

function tick(): void {
  if (!idleActive) return;

  posX += vx;
  posY += vy;

  const w = window.innerWidth;
  const h = window.innerHeight;

  // 碰边反弹
  if (posX <= 0) {
    posX = 0;
    vx = Math.abs(vx);
  } else if (posX >= w) {
    posX = w;
    vx = -Math.abs(vx);
  }
  if (posY <= 0) {
    posY = 0;
    vy = Math.abs(vy);
  } else if (posY >= h) {
    posY = h;
    vy = -Math.abs(vy);
  }

  // 剑迹始终更新
  addPoint(posX, posY);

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

export function startIdle(onStop?: () => void): boolean {
  if (idleActive) return false;
  idleActive = true;
  onStopCallback = onStop ?? null;

  // 从视口中心出发
  posX = window.innerWidth / 2;
  posY = window.innerHeight / 2;

  // 随机初始方向
  const angle = Math.random() * Math.PI * 2;
  vx = Math.cos(angle) * SPEED;
  vy = Math.sin(angle) * SPEED;

  lastSliceX = posX;
  lastSliceY = posY;

  createTrail();
  addPoint(posX, posY);

  // 监听用户干预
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
