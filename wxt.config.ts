import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  manifest: {
    name: 'Lightsaber Slice',
    short_name: 'Slice',
    description: '在任意页面挥剑解压 — 划过即切',
    permissions: ['activeTab', 'storage'],
    commands: {
      'toggle-lightsaber': {
        suggested_key: {
          default: 'Ctrl+Shift+L',
          mac: 'Command+Shift+L',
        },
        description: 'Toggle Lightsaber Slice on the current page',
      },
    },
  },
});
