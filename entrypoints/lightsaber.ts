import { browser } from 'wxt/browser';
import {
  TOGGLE_LIGHTSABER_MESSAGE,
  TOGGLE_IDLE_MESSAGE,
  GET_LIGHTSABER_STATE_MESSAGE,
  PREVIEW_SWIPE_MESSAGE,
  APPLY_EQUIPPED_MESSAGE,
} from '../src/lightsaber/messages';
import { toggle, isActive, toggleIdle, idleActive, previewSwipe, updateCachedEquipped, loadCachedEquipped } from '../src/lightsaber/controller';
import { migrateBalance } from '../src/shop/storage';

// 使用 defineUnlistedScript：文件会被构建为 lightsaber.js，但不自动注入到任何页面。
// 改由 background / popup 在用户触发时通过 scripting.executeScript 按需注入，
// 避免 <all_urls> 带来的主机权限。
export default defineUnlistedScript(() => {
  // Guard：scripting.executeScript 可能被多次调用，防止重复注册监听器
  const g = globalThis as Record<string, unknown>;
  if (g.__lightsaberSliceInjected) return;
  g.__lightsaberSliceInjected = true;

  // 首次注入时迁移余额
  migrateBalance();

  // 首次注入时加载装备配置到缓存
  loadCachedEquipped();

  browser.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
    if (!message || typeof message !== 'object') {
      sendResponse(undefined);
      return false;
    }

    const type = (message as { type?: string }).type;

    if (type === TOGGLE_LIGHTSABER_MESSAGE) {
      toggle();
      sendResponse({ ok: true as const, active: isActive(), idle: idleActive() });
      return false;
    }

    if (type === TOGGLE_IDLE_MESSAGE) {
      toggleIdle();
      sendResponse({ ok: true as const, active: isActive(), idle: idleActive() });
      return false;
    }

    if (type === GET_LIGHTSABER_STATE_MESSAGE) {
      sendResponse({ ok: true as const, active: isActive(), idle: idleActive() });
      return false;
    }

    if (type === PREVIEW_SWIPE_MESSAGE) {
      const config = (message as { config?: Record<string, string> }).config ?? {};
      previewSwipe(config);
      sendResponse({ ok: true as const });
      return false;
    }

    if (type === APPLY_EQUIPPED_MESSAGE) {
      const config = (message as { config?: Record<string, string> }).config ?? {};
      updateCachedEquipped(config);
      sendResponse({ ok: true as const });
      return false;
    }

    sendResponse(undefined);
    return false;
  });
});