import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  manifest: {
    name: 'Lightsaber Slice',
    short_name: 'Slice',
    version: '0.2.0',
    description: '在任意页面挥剑解压 — 划过即切',
    author: 'lightsaber-slice',
    homepage_url: 'https://github.com/mocheen/lightsaber-slice',
    permissions: ['activeTab', 'storage', 'scripting'],
    icons: {
      16: '/icon-16.png',
      48: '/icon-48.png',
      128: '/icon-128.png',
    },
    commands: {
      'toggle-lightsaber': {
        suggested_key: {
          default: 'Ctrl+Shift+L',
          mac: 'Command+Shift+L',
        },
        description: '激活/关闭光剑 (Toggle Lightsaber Slice)',
      },
    },
    action: {
      default_title: 'Lightsaber Slice',
      default_popup: 'popup.html',
    },
    content_security_policy: {
      extension_pages: "script-src 'self'; object-src 'self'",
    },
  },
});
