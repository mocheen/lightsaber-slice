import { browser } from 'wxt/browser';
import {
  TOGGLE_LIGHTSABER_MESSAGE,
  TOGGLE_IDLE_MESSAGE,
  GET_LIGHTSABER_STATE_MESSAGE,
} from '../../src/lightsaber/messages';
import './style.css';

const SLICE_COUNT_STORAGE_KEY = 'lightsaberSliceCount';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Missing popup root');
}

app.innerHTML = `
  <main class="popup" aria-label="Lightsaber Slice">
    <header class="popup-header">
      <div class="logo" aria-hidden="true">⚡</div>
      <div class="brand-copy">
        <h1>Lightsaber Slice</h1>
        <p>划过即切，解压神器</p>
      </div>
    </header>

    <section class="stats-panel" aria-label="斩痕统计">
      <div class="stats-label">斩痕</div>
      <div id="slice-count" class="stats-value" aria-live="polite">0</div>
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

    <p id="status" class="status" role="status" aria-live="polite"></p>
  </main>
`;

const toggleBtn = document.querySelector<HTMLButtonElement>('#toggle-btn');
const idleBtn = document.querySelector<HTMLButtonElement>('#idle-btn');
const statusText = document.querySelector<HTMLParagraphElement>('#status');
const toggleStatus = document.querySelector<HTMLSpanElement>('.toggle-status');
const idleStatus = document.querySelector<HTMLSpanElement>('.idle-status');
const sliceCountEl = document.querySelector<HTMLDivElement>('#slice-count');

if (!toggleBtn || !idleBtn || !statusText || !toggleStatus || !idleStatus || !sliceCountEl) {
  throw new Error('Missing popup controls');
}

const setStatus = (msg: string) => {
  statusText.textContent = msg;
};

const renderSliceCount = (count: number) => {
  sliceCountEl.textContent = String(count);
};

const loadSliceCount = async () => {
  try {
    const data = await browser.storage.local.get(SLICE_COUNT_STORAGE_KEY);
    renderSliceCount((data[SLICE_COUNT_STORAGE_KEY] as number | undefined) ?? 0);
  } catch {
    renderSliceCount(0);
  }
};

const renderActive = (active: boolean) => {
  console.log('[popup] renderActive:', active);
  toggleBtn.classList.toggle('is-active', active);
  toggleBtn.setAttribute('aria-pressed', String(active));
  toggleStatus.textContent = active ? '光剑已激活' : '激活光剑';
};

const renderIdle = (idle: boolean) => {
  idleBtn.classList.toggle('is-active', idle);
  idleBtn.setAttribute('aria-pressed', String(idle));
  idleStatus.textContent = idle ? '挂机中…' : '挂机模式';
};

const isMissingReceiverError = (error: unknown) => {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes('Could not establish connection') ||
    msg.includes('Receiving end does not exist')
  );
};

const syncState = async () => {
  console.log('[popup] syncState start');
  try {
    const [activeTab] = await browser.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (!activeTab?.id) {
      console.log('[popup] syncState: no active tab');
      setStatus('无法访问当前标签页');
      return;
    }

    console.log('[popup] syncState: sending GET_STATE to tab', activeTab.id);
    const res = await browser.tabs.sendMessage(activeTab.id, {
      type: GET_LIGHTSABER_STATE_MESSAGE,
    });

    console.log('[popup] syncState: response', res);
    renderActive(res?.active === true);
    renderIdle(res?.idle === true);
  } catch (error) {
    console.log('[popup] syncState: error', error);
    if (isMissingReceiverError(error)) {
      setStatus('当前页面无法注入光剑');
    } else {
      setStatus('读取状态失败');
    }
  }
};

const handleToggle = async () => {
  console.log('[popup] handleToggle start');
  toggleBtn.disabled = true;

  try {
    const [activeTab] = await browser.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (!activeTab?.id) {
      console.log('[popup] handleToggle: no active tab');
      setStatus('无法访问当前标签页');
      return;
    }

    console.log('[popup] handleToggle: sending TOGGLE to tab', activeTab.id);
    const res = await browser.tabs.sendMessage(activeTab.id, {
      type: TOGGLE_LIGHTSABER_MESSAGE,
    });

    console.log('[popup] handleToggle: response', res);
    renderActive(res?.active === true);
    renderIdle(res?.idle === true);
  } catch (error) {
    console.log('[popup] handleToggle: error', error);
    if (isMissingReceiverError(error)) {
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
    const [activeTab] = await browser.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (!activeTab?.id) {
      setStatus('无法访问当前标签页');
      return;
    }

    const res = await browser.tabs.sendMessage(activeTab.id, {
      type: TOGGLE_IDLE_MESSAGE,
    });

    renderActive(res?.active === true);
    renderIdle(res?.idle === true);
  } catch (error) {
    if (isMissingReceiverError(error)) {
      setStatus('当前页面无法注入光剑（可能是浏览器内置页面）');
    } else {
      setStatus('切换失败');
    }
  } finally {
    idleBtn.disabled = false;
  }
};

toggleBtn.addEventListener('click', () => {
  void handleToggle();
});

idleBtn.addEventListener('click', () => {
  void handleIdleToggle();
});

// storage 变化时实时刷新斩痕数（popup 开着时也能看到累计）
browser.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  const change = changes[SLICE_COUNT_STORAGE_KEY];
  if (change) {
    renderSliceCount((change.newValue as number | undefined) ?? 0);
  }
});

void syncState();
void loadSliceCount();
