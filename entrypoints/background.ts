import { browser } from 'wxt/browser';
import { TOGGLE_LIGHTSABER_MESSAGE } from '../src/lightsaber/messages';

export default defineBackground(() => {
  browser.commands.onCommand.addListener(async (command) => {
    if (command !== 'toggle-lightsaber') return;

    const [activeTab] = await browser.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (!activeTab?.id) return;

    try {
      await browser.tabs.sendMessage(activeTab.id, {
        type: TOGGLE_LIGHTSABER_MESSAGE,
      });
    } catch (error) {
      console.warn('Lightsaber Slice: failed to toggle on tab', error);
    }
  });
});
