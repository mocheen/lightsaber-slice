// 主控制器：管理光剑激活状态、指针事件、切割与轨迹协调。

import { sliceElementsAtPoint, clearAllSlices } from './slicer';
import {
  createTrail,
  addPoint,
  fadeOutTrail,
  removeTrail,
  getRecentPoint,
} from './trail';
import { startIdle, stopIdle, isIdleActive } from './idle';

let active = false;
let slashing = false;

// 两次切割采样的最小指针距离（px），低于此距离不触发新切割
const MIN_SLICE_DISTANCE_PX = 18;
let lastSliceX = 0;
let lastSliceY = 0;

const CURSOR_STYLE_ID = 'lightsaber-cursor-style';
const BODY_ACTIVE_CLASS = 'lightsaber-active';

// 激活时阻止页面默认交互的事件列表
const BLOCKED_EVENTS = [
  'click',
  'dblclick',
  'contextmenu',
  'dragstart',
  'mousedown',
] as const;

function injectCursorStyle(): void {
  if (document.getElementById(CURSOR_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = CURSOR_STYLE_ID;
  style.textContent = `
    body.${BODY_ACTIVE_CLASS},
    body.${BODY_ACTIVE_CLASS} * {
      cursor: crosshair !important;
    }
  `;
  document.head.append(style);
}

function removeCursorStyle(): void {
  document.getElementById(CURSOR_STYLE_ID)?.remove();
}

function isOurOwnElement(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return Boolean(el.closest('.lightsaber-slice-wrapper')) ||
    Boolean(el.id && el.id.startsWith('lightsaber-'));
}

function handlePointerDown(e: PointerEvent): void {
  if (!active) return;
  if (e.button !== 0) return; // 只响应左键
  if (isOurOwnElement(e.target)) return;

  e.preventDefault();
  e.stopImmediatePropagation();

  slashing = true;
  lastSliceX = e.clientX;
  lastSliceY = e.clientY;
  createTrail();
  addPoint(e.clientX, e.clientY);
  // 起步阶段无历史方向，sliceElementsAtPoint 会用默认水平方向
  sliceElementsAtPoint(e.clientX, e.clientY);
}

function handlePointerMove(e: PointerEvent): void {
  if (!active || !slashing) return;

  e.preventDefault();
  e.stopImmediatePropagation();

  // 取合并的密集点位：浏览器在两次 pointermove 之间可能采样了多个点，
  // 用 getCoalescedEvents 拿到全部，避免快速划动时跳过元素。
  const events = e.getCoalescedEvents();
  if (events.length === 0) {
    events.push(e);
  }

  for (const ev of events) {
    const x = ev.clientX;
    const y = ev.clientY;

    // 剑迹始终更新，保证视觉跟手
    addPoint(x, y);

    // 切割采样：距离上次切割至少 MIN_SLICE_DISTANCE_PX，避免高频重复切
    const dx = x - lastSliceX;
    const dy = y - lastSliceY;
    if (dx * dx + dy * dy < MIN_SLICE_DISTANCE_PX * MIN_SLICE_DISTANCE_PX) continue;

    // 取拖尾历史中稍早的点作为 P2，与当前点 共同确定入射方向
    const prev = getRecentPoint(1);

    lastSliceX = x;
    lastSliceY = y;
    sliceElementsAtPoint(x, y, prev?.x, prev?.y);
  }
}

function handlePointerUp(e: PointerEvent): void {
  if (!active || !slashing) return;

  e.preventDefault();
  e.stopImmediatePropagation();

  slashing = false;
  fadeOutTrail();
}

function handleKeyDown(e: KeyboardEvent): void {
  if (!active) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopImmediatePropagation();
    deactivate();
  }
}

function blockEvent(e: Event): void {
  if (!active || !slashing) return;
  e.preventDefault();
  e.stopImmediatePropagation();
}

export function activate(): boolean {
  if (active) return false;
  // 挂机模式与手动模式互斥：先停挂机
  if (isIdleActive()) stopIdle();
  active = true;

  injectCursorStyle();
  document.body?.classList.add(BODY_ACTIVE_CLASS);

  window.addEventListener('pointerdown', handlePointerDown, true);
  window.addEventListener('pointermove', handlePointerMove, true);
  window.addEventListener('pointerup', handlePointerUp, true);
  window.addEventListener('keydown', handleKeyDown, true);
  BLOCKED_EVENTS.forEach((evt) => {
    window.addEventListener(evt, blockEvent, true);
  });

  return true;
}

export function deactivate(): boolean {
  if (!active) return false;
  active = false;
  slashing = false;

  document.body?.classList.remove(BODY_ACTIVE_CLASS);
  removeCursorStyle();
  removeTrail();
  clearAllSlices();

  window.removeEventListener('pointerdown', handlePointerDown, true);
  window.removeEventListener('pointermove', handlePointerMove, true);
  window.removeEventListener('pointerup', handlePointerUp, true);
  window.removeEventListener('keydown', handleKeyDown, true);
  BLOCKED_EVENTS.forEach((evt) => {
    window.removeEventListener(evt, blockEvent, true);
  });

  return true;
}

export function toggle(): boolean {
  return active ? deactivate() : activate();
}

export function isActive(): boolean {
  return active;
}

// ── 挂机模式 ──────────────────────────────────────────────

export function activateIdle(): boolean {
  if (isIdleActive()) return false;
  // 互斥：先关手动模式
  if (active) deactivate();
  return startIdle();
}

export function deactivateIdle(): boolean {
  return stopIdle();
}

export function toggleIdle(): boolean {
  return isIdleActive() ? stopIdle() : activateIdle();
}

export function idleActive(): boolean {
  return isIdleActive();
}
