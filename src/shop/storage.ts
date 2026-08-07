// 商城存储层：封装所有 browser.storage.local 读写
// 包括：斩痕余额/生涯、已拥有道具、已装备配置

import { browser } from 'wxt/browser';

const LIFETIME_KEY = 'lightsaberSliceCount';
const BALANCE_KEY = 'lightsaberSliceBalance';
const OWNED_KEY = 'lightsaberOwnedItems';
const EQUIPPED_KEY = 'lightsaberEquippedItems';

// ── 斩痕 ────────────────────────────────────────────────

export async function getLifetime(): Promise<number> {
  const data = await browser.storage.local.get(LIFETIME_KEY);
  return (data[LIFETIME_KEY] as number | undefined) ?? 0;
}

export async function getBalance(): Promise<number> {
  const data = await browser.storage.local.get(BALANCE_KEY);
  return (data[BALANCE_KEY] as number | undefined) ?? 0;
}

export async function deductBalance(amount: number): Promise<boolean> {
  const data = await browser.storage.local.get(BALANCE_KEY);
  const balance = (data[BALANCE_KEY] as number | undefined) ?? 0;
  if (balance < amount) return false;
  await browser.storage.local.set({ [BALANCE_KEY]: balance - amount });
  return true;
}

// ── 已拥有道具 ───────────────────────────────────────────

export async function getOwned(): Promise<string[]> {
  const data = await browser.storage.local.get(OWNED_KEY);
  return (data[OWNED_KEY] as string[] | undefined) ?? [];
}

export async function addOwned(itemId: string): Promise<void> {
  const owned = await getOwned();
  if (!owned.includes(itemId)) {
    owned.push(itemId);
    await browser.storage.local.set({ [OWNED_KEY]: owned });
  }
}

export async function isOwned(itemId: string): Promise<boolean> {
  const owned = await getOwned();
  return owned.includes(itemId);
}

// ── 已装备配置 ───────────────────────────────────────────

export async function getEquipped(): Promise<Record<string, string>> {
  const data = await browser.storage.local.get(EQUIPPED_KEY);
  return (data[EQUIPPED_KEY] as Record<string, string> | undefined) ?? {};
}

export async function setEquipped(eq: Record<string, string>): Promise<void> {
  await browser.storage.local.set({ [EQUIPPED_KEY]: eq });
}

// ── 首次迁移：老用户切换到新货币体系，并初始化默认道具 ─────

const DEFAULT_TRAIL_COLOR = 'trail-color-default';
const DEFAULT_TRAIL_SKIN = 'trail-skin-solid';
const DEFAULT_SLASH_EFFECT = 'slash-effect-none';
const DEFAULT_IDLE_PATH = 'idle-path-bounce';

/**
 * 老用户首次升级时：
 * 1. lifetime 已有值但 balance 为 undefined → balance = lifetime
 * 2. 默认道具加入 owned（如果 owned 为空或未初始化）
 * 3. 装备配置为空时，设置默认装备
 */
export async function migrateBalance(): Promise<void> {
  const data = await browser.storage.local.get([
    LIFETIME_KEY,
    BALANCE_KEY,
    OWNED_KEY,
    EQUIPPED_KEY,
  ]);
  const lifetime = (data[LIFETIME_KEY] as number | undefined) ?? 0;

  // 迁移余额
  if (data[BALANCE_KEY] === undefined) {
    await browser.storage.local.set({ [BALANCE_KEY]: lifetime });
  }

  // 初始化 owned：加入默认道具
  const owned = (data[OWNED_KEY] as string[] | undefined) ?? [];
  const defaults = [DEFAULT_TRAIL_COLOR, DEFAULT_TRAIL_SKIN, DEFAULT_SLASH_EFFECT, DEFAULT_IDLE_PATH];
  let ownedChanged = false;
  for (const id of defaults) {
    if (!owned.includes(id)) {
      owned.push(id);
      ownedChanged = true;
    }
  }
  if (ownedChanged) {
    await browser.storage.local.set({ [OWNED_KEY]: owned });
  }

  // 初始化装备配置
  const equipped = (data[EQUIPPED_KEY] as Record<string, string> | undefined) ?? {};
  if (Object.keys(equipped).length === 0) {
    await browser.storage.local.set({
      [EQUIPPED_KEY]: {
        'trail-color': DEFAULT_TRAIL_COLOR,
        'trail-skin': DEFAULT_TRAIL_SKIN,
        'slash-effect': DEFAULT_SLASH_EFFECT,
        'idle-path': DEFAULT_IDLE_PATH,
      },
    });
  }
}