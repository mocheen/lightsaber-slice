import { browser } from 'wxt/browser';
import {
  TOGGLE_LIGHTSABER_MESSAGE,
  GET_LIGHTSABER_STATE_MESSAGE,
} from '../../src/lightsaber/messages';
import './style.css';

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
    </section>

    <button id="toggle-btn" class="toggle-btn" type="button" aria-pressed="false">
      <span class="toggle-status">激活光剑</span>
    </button>

    <p id="status" class="status" role="status" aria-live="polite"></p>
  </main>
`;

const toggleBtn = document.querySelector<HTMLButtonElement>('#toggle-btn');
const statusText = document.querySelector<HTMLParagraphElement>('#status');
const toggleStatus = document.querySelector<HTMLSpanElement>('.toggle-status');

if (!toggleBtn || !statusText || !toggleStatus) {
  throw new Error('Missing popup controls');
}

const setStatus = (msg: string) => {
  statusText.textContent = msg;
};

const renderActive = (active: boolean) => {
  toggleBtn.classList.toggle('is-active', active);
  toggleBtn.setAttribute('aria-pressed', String(active));
  toggleStatus.textContent = active ? '已激活 · 点击关闭' : '激活光剑';
};

const isMissingReceiverError = (error: unknown) => {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes('Could not establish connection') ||
    msg.includes('Receiving end does not exist')
  );
};

const syncState = async () => {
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
      type: GET_LIGHTSABER_STATE_MESSAGE,
    });

    renderActive(res?.active === true);
  } catch (error) {
    if (isMissingReceiverError(error)) {
      setStatus('当前页面无法注入光剑');
    } else {
      setStatus('读取状态失败');
    }
  }
};

const handleToggle = async () => {
  toggleBtn.disabled = true;
  setStatus('正在切换...');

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
      type: TOGGLE_LIGHTSABER_MESSAGE,
    });

    const active = res?.active === true;
    renderActive(active);
    setStatus(active ? '光剑已激活，鼠标拖动挥剑' : '光剑已关闭');

    if (active) {
      // 激活后关闭 popup，让用户直接操作页面
      window.close();
    }
  } catch (error) {
    if (isMissingReceiverError(error)) {
      setStatus('当前页面无法注入光剑（可能是浏览器内置页面）');
    } else {
      setStatus('切换失败');
    }
  } finally {
    toggleBtn.disabled = false;
  }
};

toggleBtn.addEventListener('click', () => {
  void handleToggle();
});

void syncState();
