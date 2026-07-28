import { browser } from 'wxt/browser';
import {
  TOGGLE_LIGHTSABER_MESSAGE,
  GET_LIGHTSABER_STATE_MESSAGE,
} from '../src/lightsaber/messages';
import { toggle, isActive } from '../src/lightsaber/controller';

export default defineContentScript({
  matches: ['<all_urls>'],
  main() {
    browser.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
      if (!message || typeof message !== 'object') {
        sendResponse(undefined);
        return false;
      }

      const type = (message as { type?: string }).type;

      if (type === TOGGLE_LIGHTSABER_MESSAGE) {
        toggle();
        sendResponse({ ok: true as const, active: isActive() });
        return false;
      }

      if (type === GET_LIGHTSABER_STATE_MESSAGE) {
        sendResponse({ ok: true as const, active: isActive() });
        return false;
      }

      sendResponse(undefined);
      return false;
    });
  },
});
