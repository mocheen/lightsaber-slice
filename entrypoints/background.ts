import { browser } from 'wxt/browser';
import { TOGGLE_LIGHTSABER_MESSAGE } from '../src/lightsaber/messages';
import { ensureContentScript } from '../src/lightsaber/inject';

export default defineBackground(() => {
  browser.commands.onCommand.addListener(async (command) => {
    if (command !== 'toggle-lightsaber') return;

    const [activeTab] = await browser.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (!activeTab?.id) return;

    try {
      // 先注入 content script（guard 保证幂等），再发送切换消息
      await ensureContentScript(activeTab.id);
      await browser.tabs.sendMessage(activeTab.id, {
        type: TOGGLE_LIGHTSABER_MESSAGE,
      });
    } catch (error) {
      console.warn('Lightsaber Slice: failed to toggle on tab', error);
    }
  });
});
