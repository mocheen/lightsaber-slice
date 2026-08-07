// 主控制器：管理光剑激活状态、指针事件、切割与轨迹协调。

import { sliceElementsAtPoint, clearAllSlices } from './slicer';
import {
  createTrail,
  addPoint,
  fadeOutTrail,
  removeTrail,
  getRecentPoint,
  setTrailColor,
  setTrailSkin,
  TrailSkin,
  getTrailColor,
} from './trail';
import { startIdle, stopIdle, isIdleActive, type IdlePath } from './idle';
import { getEquipped } from '../shop/storage';
import { getItemById } from '../shop/catalog';
import {
  triggerEffect,
  resetEffectSpawn,
  removeEffectOverlay,
  setSlashEffect,
  SlashEffect,
} from './slash-effect';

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
  resetEffectSpawn(e.clientX, e.clientY);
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

    // 斩击特效（距离节流在内部处理，每次移动都尝试触发）
    triggerEffect(x, y, getTrailColor());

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

  // 如果处于预览模式，手动激活光剑时退出预览模式并恢复装备配置
  if (previewMode) {
    previewMode = false;
    // 从缓存同步恢复，无需等待异步 storage
    const trailColorId = cachedEquipped['trail-color'];
    if (trailColorId) {
      const item = getItemById(trailColorId);
      if (item?.color) setTrailColor(item.color);
    }
    const trailSkinId = cachedEquipped['trail-skin'];
    if (trailSkinId) {
      const skin = trailSkinId.replace('trail-skin-', '') as TrailSkin;
      setTrailSkin(skin);
    }
    const slashEffectId = cachedEquipped['slash-effect'];
    if (slashEffectId) {
      const effect = slashEffectId.replace('slash-effect-', '') as SlashEffect;
      setSlashEffect(effect);
    }
  }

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
  removeEffectOverlay();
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
  const idlePath = (cachedEquipped['idle-path'] ?? 'idle-path-bounce').replace('idle-path-', '') as IdlePath;
  return startIdle(idlePath);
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

// ── 装备缓存（同步读写，避免异步读取 storage 的延迟问题） ──

let cachedEquipped: Record<string, string> = {};

/** 同步更新装备缓存并立即应用到拖尾颜色、皮肤和特效 */
export function updateCachedEquipped(config: Record<string, string>): void {
  cachedEquipped = { ...config };
  const trailColorId = config['trail-color'];
  if (trailColorId) {
    const item = getItemById(trailColorId);
    if (item?.color) setTrailColor(item.color);
  }
  const trailSkinId = config['trail-skin'];
  if (trailSkinId) {
    const skin = trailSkinId.replace('trail-skin-', '') as TrailSkin;
    setTrailSkin(skin);
  }
  const slashEffectId = config['slash-effect'];
  if (slashEffectId) {
    const effect = slashEffectId.replace('slash-effect-', '') as SlashEffect;
    setSlashEffect(effect);
  }
  // idle-path 仅用于挂机模式，无需运行时配置
}

/** 从 storage 异步加载装备到缓存（首次注入时用） */
export async function loadCachedEquipped(): Promise<void> {
  try {
    const equipped = await getEquipped();
    updateCachedEquipped(equipped);
  } catch {
    // 静默
  }
}

// ── 预览模式 ──────────────────────────────────────────────

let previewMode = false;

/**
 * 预览划动：从页面左下到右上划一剑，不计入斩痕。
 * 同时切开沿途 UI 元素，让预览更真实。
 */
export function previewSwipe(config: Record<string, string>): void {
  // 应用预览配置的颜色、皮肤和特效
  const trailColorId = config['trail-color'];
  if (trailColorId) {
    const item = getItemById(trailColorId);
    if (item?.color) setTrailColor(item.color);
  }
  const trailSkinId = config['trail-skin'];
  if (trailSkinId) {
    const skin = trailSkinId.replace('trail-skin-', '') as TrailSkin;
    setTrailSkin(skin);
  }
  const slashEffectId = config['slash-effect'];
  if (slashEffectId) {
    const effect = slashEffectId.replace('slash-effect-', '') as SlashEffect;
    setSlashEffect(effect);
  }

  // 如果光剑已激活，先关掉
  if (active) deactivate();
  if (isIdleActive()) stopIdle();

  previewMode = true;

  // 创建轨迹
  createTrail();

  // 从左下到右上动画，同时切开元素（不计入斩痕）
  const startX = 50;
  const startY = window.innerHeight - 50;
  const endX = window.innerWidth - 50;
  const endY = 50;
  const steps = 30;
  let step = 0;
  let lastPreviewSliceX = startX;
  let lastPreviewSliceY = startY;

  let animRafId: number | null = null;

  function animate(): void {
    if (step > steps) {
      if (animRafId !== null) cancelAnimationFrame(animRafId);
      fadeOutTrail();
      return;
    }
    const t = step / steps;
    const x = startX + (endX - startX) * t;
    const y = startY + (endY - startY) * t;
    addPoint(x, y);

    // 预览划动也触发特效
    triggerEffect(x, y, getTrailColor());

    // 沿途切开元素（不计入斩痕，传递 countable: false）
    const dx = x - lastPreviewSliceX;
    const dy = y - lastPreviewSliceY;
    if (dx * dx + dy * dy >= 18 * 18) {
      sliceElementsAtPoint(x, y, lastPreviewSliceX, lastPreviewSliceY, false);
      lastPreviewSliceX = x;
      lastPreviewSliceY = y;
    }

    step++;
    animRafId = requestAnimationFrame(animate);
  }

  animRafId = requestAnimationFrame(animate);
}

export function isPreviewMode(): boolean {
  return previewMode;
}
