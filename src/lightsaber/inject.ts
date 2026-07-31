import { browser } from 'wxt/browser';

// defineUnlistedScript 产出的文件名，由 WXT 根据 entrypoint 名称生成
const CONTENT_SCRIPT_FILE = '/lightsaber.js';

/**
 * 确保目标标签页已注入 content script。
 * 幂等：content.js 内部有 guard，重复调用不会注册多个监听器。
 * 需要调用方已通过 activeTab 获得对目标标签页的临时访问权限。
 */
export async function ensureContentScript(tabId: number): Promise<void> {
  await browser.scripting.executeScript({
    target: { tabId },
    files: [CONTENT_SCRIPT_FILE],
  });
}
