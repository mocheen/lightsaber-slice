import { browser } from 'wxt/browser';
import {
  TOGGLE_LIGHTSABER_MESSAGE,
  TOGGLE_IDLE_MESSAGE,
  GET_LIGHTSABER_STATE_MESSAGE,
  PREVIEW_SWIPE_MESSAGE,
  APPLY_EQUIPPED_MESSAGE,
} from '../../src/lightsaber/messages';
import { ensureContentScript } from '../../src/lightsaber/inject';
import {
  getBalance,
  getLifetime,
  getOwned,
  getEquipped,
  setEquipped,
  addOwned,
  deductBalance,
  migrateBalance,
} from '../../src/shop/storage';
import { ITEM_CATEGORIES, getItemById, getItemsByCategory } from '../../src/shop/catalog';
import './style.css';

// ── 类型 ──────────────────────────────────────────────────

type ItemCategory = 'trail-color' | 'trail-skin' | 'slash-effect' | 'idle-path';

// ── DOM refs ──────────────────────────────────────────────

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('Missing popup root');

// ── 渲染 HTML ─────────────────────────────────────────────

app.innerHTML = `
  <!-- 主页面 -->
  <main class="page page-main" id="page-main">
    <header class="popup-header">
      <div class="logo" aria-hidden="true">⚡</div>
      <div class="brand-copy">
        <h1>Lightsaber Slice</h1>
        <p>划过即切，解压神器</p>
      </div>
    </header>

    <section class="stats-panel" aria-label="斩痕统计">
      <div class="stats-label">斩痕</div>
      <div class="stats-values">
        <div id="slice-count" class="stats-value" aria-live="polite">0</div>
        <div id="lifetime-count" class="stats-lifetime" aria-live="polite">生涯 0</div>
      </div>
    </section>

    <section class="shortcut-panel" aria-label="快捷键">
      <div class="shortcut-row">
        <span>开关光剑</span>
        <span class="key-combo" aria-label="Ctrl Shift L">
          <kbd>Ctrl</kbd>
          <span class="plus">+</span>
          <kbd>Shift</kbd>
          <span class="plus">+</span>
          <kbd>L</kbd>
        </span>
      </div>
      <div class="shortcut-row">
        <span>挥剑</span>
        <span class="key-combo"><kbd>鼠标按住拖动</kbd></span>
      </div>
      <div class="shortcut-row">
        <span>退出</span>
        <span class="key-combo"><kbd>Esc</kbd></span>
      </div>
      <div class="shortcut-row">
        <span>停止挂机</span>
        <span class="key-combo"><kbd>移动鼠标</kbd></span>
      </div>
    </section>

    <button id="idle-btn" class="toggle-btn idle-btn" type="button" aria-pressed="false">
      <span class="idle-status">挂机模式</span>
    </button>

    <button id="toggle-btn" class="toggle-btn" type="button" aria-pressed="false">
      <span class="toggle-status">激活光剑</span>
    </button>

    <button id="shop-btn" class="toggle-btn shop-btn" type="button">
      外观
    </button>

    <p id="status" class="status" role="status" aria-live="polite"></p>
  </main>

  <!-- 商城页面 -->
  <main class="page page-shop" id="page-shop" hidden>
    <header class="shop-header">
      <button id="shop-back-btn" class="shop-back-btn" type="button">← 返回</button>
      <div class="shop-balance">
        <span class="shop-balance-label">斩痕</span>
        <span id="shop-balance-value" class="shop-balance-value">0</span>
      </div>
    </header>

    <div class="shop-tabs" id="shop-tabs"></div>

    <div class="shop-items" id="shop-items"></div>

    <div class="shop-footer">
      <button id="preview-btn" class="toggle-btn" type="button">试用</button>
    </div>
  </main>
`;

// ── 主页面 DOM ────────────────────────────────────────────

const toggleBtn = document.querySelector<HTMLButtonElement>('#toggle-btn');
const idleBtn = document.querySelector<HTMLButtonElement>('#idle-btn');
const shopBtn = document.querySelector<HTMLButtonElement>('#shop-btn');
const statusText = document.querySelector<HTMLParagraphElement>('#status');
const toggleStatus = document.querySelector<HTMLSpanElement>('.toggle-status');
const idleStatus = document.querySelector<HTMLSpanElement>('.idle-status');
const sliceCountEl = document.querySelector<HTMLDivElement>('#slice-count');
const lifetimeCountEl = document.querySelector<HTMLDivElement>('#lifetime-count');

// ── 商城页面 DOM ──────────────────────────────────────────

const pageMain = document.querySelector<HTMLElement>('#page-main')!;
const pageShop = document.querySelector<HTMLElement>('#page-shop')!;
const shopBackBtn = document.querySelector<HTMLButtonElement>('#shop-back-btn')!;
const shopBalanceEl = document.querySelector<HTMLSpanElement>('#shop-balance-value')!;
const shopTabsEl = document.querySelector<HTMLDivElement>('#shop-tabs')!;
const shopItemsEl = document.querySelector<HTMLDivElement>('#shop-items')!;
const previewBtn = document.querySelector<HTMLButtonElement>('#preview-btn')!;

if (!toggleBtn || !idleBtn || !shopBtn || !statusText || !toggleStatus || !idleStatus ||
    !sliceCountEl || !lifetimeCountEl || !shopBackBtn || !shopBalanceEl ||
    !shopTabsEl || !shopItemsEl || !previewBtn) {
  throw new Error('Missing popup elements');
}

// ── 商城状态 ──────────────────────────────────────────────

interface ShopState {
  snapshot: Record<string, string>;
  previewConfig: Record<string, string>;
  sessionPurchases: Record<string, string[]>;
  activeTab: ItemCategory;
  owned: string[];
  balance: number;
}

let shopState: ShopState = {
  snapshot: {},
  previewConfig: {},
  sessionPurchases: {},
  activeTab: 'trail-color',
  owned: [],
  balance: 0,
};

// ── 通用工具 ──────────────────────────────────────────────

const setStatus = (msg: string) => {
  statusText.textContent = msg;
};

// ── 主页面渲染 ────────────────────────────────────────────

const renderSliceCount = (count: number) => {
  sliceCountEl.textContent = String(count);
};

const renderLifetime = (count: number) => {
  lifetimeCountEl.textContent = `生涯 ${count}`;
};

const loadSliceCounts = async () => {
  try {
    const balance = await getBalance();
    const lifetime = await getLifetime();
    renderSliceCount(balance);
    renderLifetime(lifetime);
  } catch {
    renderSliceCount(0);
    renderLifetime(0);
  }
};

const renderActive = (active: boolean) => {
  toggleBtn.classList.toggle('is-active', active);
  toggleBtn.setAttribute('aria-pressed', String(active));
  toggleStatus.textContent = active ? '光剑已激活' : '激活光剑';
};

const renderIdle = (idle: boolean) => {
  idleBtn.classList.toggle('is-active', idle);
  idleBtn.setAttribute('aria-pressed', String(idle));
  idleStatus.textContent = idle ? '挂机中…' : '挂机模式';
};

// ── 页面导航 ──────────────────────────────────────────────

const showMain = () => {
  pageShop.hidden = true;
  pageMain.hidden = false;
  void loadSliceCounts();
};

const showShop = async () => {
  // 记录装备快照
  const equipped = await getEquipped();
  const owned = await getOwned();
  const balance = await getBalance();

  shopState = {
    snapshot: { ...equipped },
    previewConfig: { ...equipped },
    sessionPurchases: {},
    activeTab: 'trail-color',
    owned,
    balance,
  };

  pageMain.hidden = true;
  pageShop.hidden = false;
  renderShop();
};

// ── 商城渲染 ──────────────────────────────────────────────

const renderShop = () => {
  renderShopBalance();
  renderShopTabs();
  renderShopItems();
};

const renderShopBalance = () => {
  shopBalanceEl.textContent = String(shopState.balance);
};

const renderShopTabs = () => {
  shopTabsEl.innerHTML = '';
  for (const cat of ITEM_CATEGORIES) {
    const btn = document.createElement('button');
    btn.className = `shop-tab${cat.key === shopState.activeTab ? ' active' : ''}`;
    btn.textContent = cat.label;
    btn.dataset.category = cat.key;
    btn.addEventListener('click', () => {
      shopState.activeTab = cat.key;
      renderShopTabs();
      renderShopItems();
    });
    shopTabsEl.append(btn);
  }
};

const renderShopItems = () => {
  const items = getItemsByCategory(shopState.activeTab);
  shopItemsEl.innerHTML = '';

  for (const item of items) {
    const card = document.createElement('div');
    card.className = 'shop-item';
    const owned = shopState.owned.includes(item.id);
    if (owned) card.classList.add('owned');

    // 当前是否为预览配置
    const isEquipped = shopState.previewConfig[item.category] === item.id;
    if (isEquipped) card.classList.add('equipped');

    // 色块预览
    let previewHtml = '';
    if (item.color) {
      previewHtml = `<div class="color-swatch" style="background:${item.color}"></div>`;
    }

    // 名称 + 描述
    const infoHtml = `
      <div class="item-info">
        <div class="item-name">${item.name}</div>
        <div class="item-desc">${item.description}</div>
      </div>
    `;

    // 价格 / 状态
    let statusHtml = '';
    if (owned) {
      statusHtml = `<span class="item-badge owned-badge">已拥有</span>`;
    } else if (item.price === 0) {
      statusHtml = `<span class="item-badge free-badge">免费</span>`;
    } else {
      statusHtml = `<span class="item-badge price-badge">${item.price} 斩痕</span>`;
    }

    // 动作按钮
    let actionHtml = '';
    if (owned) {
      if (isEquipped) {
        actionHtml = `<span class="item-action equipped-label">已装备</span>`;
      } else {
        actionHtml = `<button class="item-action-btn equip-btn" data-id="${item.id}">装备</button>`;
      }
    } else {
      if (isEquipped) {
        // 已选择但未购买 → 显示购买按钮
        actionHtml = `<button class="item-action-btn buy-btn" data-id="${item.id}">购买 ${item.price}</button>`;
      } else {
        actionHtml = `<button class="item-action-btn select-btn" data-id="${item.id}">选择</button>`;
      }
    }

    card.innerHTML = `
      <div class="item-top">${previewHtml}${infoHtml}</div>
      <div class="item-bottom">
        <div class="item-status">${statusHtml}</div>
        <div class="item-action">${actionHtml}</div>
      </div>
    `;

    // 事件绑定
    const selectBtn = card.querySelector<HTMLButtonElement>('.select-btn');
    const buyBtn = card.querySelector<HTMLButtonElement>('.buy-btn');
    const equipBtn = card.querySelector<HTMLButtonElement>('.equip-btn');

    selectBtn?.addEventListener('click', () => handleSelect(item.id));
    buyBtn?.addEventListener('click', () => handleBuy(item.id));
    equipBtn?.addEventListener('click', () => handleEquip(item.id));

    shopItemsEl.append(card);
  }
};

// ── 商城交互 ──────────────────────────────────────────────

const handleSelect = async (itemId: string) => {
  // 选择未拥有的道具 → 加入预览配置
  const item = getItemById(itemId);
  if (!item) return;

  shopState.previewConfig[item.category] = itemId;
  renderShopItems();
};

const handleBuy = async (itemId: string) => {
  const item = getItemById(itemId);
  if (!item) return;

  // 检查余额
  if (shopState.balance < item.price) {
    setStatus('斩痕不足');
    return;
  }

  // 扣款 + 拥有
  const ok = await deductBalance(item.price);
  if (!ok) {
    setStatus('斩痕不足');
    return;
  }

  await addOwned(itemId);

  // 更新状态
  shopState.balance -= item.price;
  shopState.owned.push(itemId);
  shopState.previewConfig[item.category] = itemId;

  // 记录本次购买
  if (!shopState.sessionPurchases[item.category]) {
    shopState.sessionPurchases[item.category] = [];
  }
  shopState.sessionPurchases[item.category].push(itemId);

  renderShop();
  setStatus('');

  // 购买后立即保存到 storage + 通知 content script
  const newEquipped = { ...shopState.snapshot };
  newEquipped[item.category] = itemId;
  await setEquipped(newEquipped);
  void sendApplyConfig(newEquipped);
};

const handleEquip = async (itemId: string) => {
  const item = getItemById(itemId);
  if (!item) return;

  shopState.previewConfig[item.category] = itemId;
  renderShopItems();

  // 立即保存到 storage + 通知 content script
  const newEquipped = { ...shopState.snapshot };
  newEquipped[item.category] = itemId;
  await setEquipped(newEquipped);

  void sendApplyConfig(newEquipped);
};

// ── 试用 ──────────────────────────────────────────────────

const handlePreview = async () => {
  previewBtn.disabled = true;
  try {
    const [activeTab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (!activeTab?.id) {
      setStatus('无法访问当前标签页');
      return;
    }

    await ensureContentScript(activeTab.id);
    await browser.tabs.sendMessage(activeTab.id, {
      type: PREVIEW_SWIPE_MESSAGE,
      config: shopState.previewConfig,
    });
  } catch (error) {
    if (isTabAccessError(error)) {
      setStatus('当前页面无法预览');
    } else {
      setStatus('预览失败');
    }
  } finally {
    previewBtn.disabled = false;
  }
};

// ── 发送装备配置到 content script ──────────────────────────

const sendApplyConfig = async (config: Record<string, string>) => {
  try {
    const [activeTab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (activeTab?.id) {
      await ensureContentScript(activeTab.id);
      await browser.tabs.sendMessage(activeTab.id, {
        type: APPLY_EQUIPPED_MESSAGE,
        config,
      });
    }
  } catch {
    // 静默
  }
};

// ── 退出商城 ──────────────────────────────────────────────

const handleExitShop = async () => {
  // 逐个品类处理：使用 previewConfig（用户选中的）作为最终装备
  const finalEquipped = { ...shopState.snapshot };

  for (const cat of ITEM_CATEGORIES) {
    const selectedId = shopState.previewConfig[cat.key];
    if (selectedId && shopState.owned.includes(selectedId)) {
      // 用户选择了已拥有的道具 → 装备它（包括新购买的）
      finalEquipped[cat.key] = selectedId;
    }
    // 否则保持 snapshot
  }

  await setEquipped(finalEquipped);

  // 通知 content script 应用新配置
  try {
    const [activeTab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (activeTab?.id) {
      await ensureContentScript(activeTab.id);
      await browser.tabs.sendMessage(activeTab.id, {
        type: APPLY_EQUIPPED_MESSAGE,
        config: finalEquipped,
      });
    }
  } catch {
    // 静默：下次激活光剑时会自动读取配置
  }

  showMain();
};

// ── 消息发送通用 ──────────────────────────────────────────

const isTabAccessError = (error: unknown) => {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes('Could not establish connection') ||
    msg.includes('Receiving end does not exist') ||
    msg.includes('Cannot access') ||
    msg.includes('cannot be scripted')
  );
};

// ── syncState ─────────────────────────────────────────────

const syncState = async () => {
  try {
    const [activeTab] = await browser.tabs.query({ active: true, currentWindow: true });

    if (!activeTab?.id) {
      setStatus('无法访问当前标签页');
      return;
    }

    await ensureContentScript(activeTab.id);
    const res = await browser.tabs.sendMessage(activeTab.id, {
      type: GET_LIGHTSABER_STATE_MESSAGE,
    });

    renderActive(res?.active === true);
    renderIdle(res?.idle === true);
  } catch (error) {
    if (isTabAccessError(error)) {
      setStatus('当前页面无法注入光剑');
    } else {
      setStatus('读取状态失败');
    }
  }
};

// ── handleToggle ──────────────────────────────────────────

const handleToggle = async () => {
  toggleBtn.disabled = true;

  try {
    const [activeTab] = await browser.tabs.query({ active: true, currentWindow: true });

    if (!activeTab?.id) {
      setStatus('无法访问当前标签页');
      return;
    }

    await ensureContentScript(activeTab.id);
    const res = await browser.tabs.sendMessage(activeTab.id, {
      type: TOGGLE_LIGHTSABER_MESSAGE,
    });

    renderActive(res?.active === true);
    renderIdle(res?.idle === true);
  } catch (error) {
    if (isTabAccessError(error)) {
      setStatus('当前页面无法注入光剑（可能是浏览器内置页面）');
    } else {
      setStatus('切换失败');
    }
  } finally {
    toggleBtn.disabled = false;
  }
};

const handleIdleToggle = async () => {
  idleBtn.disabled = true;

  try {
    const [activeTab] = await browser.tabs.query({ active: true, currentWindow: true });

    if (!activeTab?.id) {
      setStatus('无法访问当前标签页');
      return;
    }

    await ensureContentScript(activeTab.id);
    const res = await browser.tabs.sendMessage(activeTab.id, {
      type: TOGGLE_IDLE_MESSAGE,
    });

    renderActive(res?.active === true);
    renderIdle(res?.idle === true);
  } catch (error) {
    if (isTabAccessError(error)) {
      setStatus('当前页面无法注入光剑（可能是浏览器内置页面）');
    } else {
      setStatus('切换失败');
    }
  } finally {
    idleBtn.disabled = false;
  }
};

// ── 事件绑定 ──────────────────────────────────────────────

toggleBtn.addEventListener('click', () => void handleToggle());
idleBtn.addEventListener('click', () => void handleIdleToggle());
shopBtn.addEventListener('click', () => void showShop());
shopBackBtn.addEventListener('click', () => void handleExitShop());
previewBtn.addEventListener('click', () => void handlePreview());

// storage 变化时实时刷新主页面斩痕数
browser.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes['lightsaberSliceBalance']) {
    renderSliceCount((changes['lightsaberSliceBalance'].newValue as number | undefined) ?? 0);
  }
  if (changes['lightsaberSliceCount']) {
    renderLifetime((changes['lightsaberSliceCount'].newValue as number | undefined) ?? 0);
  }
});

// ── 初始化 ────────────────────────────────────────────────

void migrateBalance();
void syncState();
void loadSliceCounts();

// ── 页面关闭时处理 ─────────────────────────────────────────

// 用户可能在商城页直接关闭 popup，需要保存装备配置
window.addEventListener('pagehide', () => {
  if (pageShop.hidden) return;

  const finalEquipped = { ...shopState.snapshot };

  for (const cat of ITEM_CATEGORIES) {
    const selectedId = shopState.previewConfig[cat.key];
    if (selectedId && shopState.owned.includes(selectedId)) {
      finalEquipped[cat.key] = selectedId;
    }
  }

  // 写入 storage，fire-and-forget
  setEquipped(finalEquipped).catch(() => {});
  sendApplyConfig(finalEquipped);
});