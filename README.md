<div align="center">

# Lightsaber Slice

[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge\&logo=typescript\&logoColor=white)](https://www.typescriptlang.org/)
[![WXT](https://img.shields.io/badge/WXT-000000?style=for-the-badge\&logo=wxt\&logoColor=white)](https://wxt.dev)
[![Chrome Extension MV3](https://img.shields.io/badge/Chrome%20Extension-MV3-4285F4?style=for-the-badge\&logo=google-chrome\&logoColor=white)](https://developer.chrome.com/docs/extensions/)
[![License](https://img.shields.io/badge/License-MIT-3DA639?style=for-the-badge)](LICENSE)
[![Chrome Web Store](https://img.shields.io/chrome-web-store/v/hfngbmpjpafdejohpdiilkcaaobadmci?style=for-the-badge\&label=Store)](https://chromewebstore.google.com/detail/lightsaber-slice/hfngbmpjpafdejohpdiilkcaaobadmci)

**在任意页面挥剑解压 — 划过即切**

</div>

Lightsaber Slice 是一款轻量级浏览器扩展，激活后可在任意网页上挥动光剑，切碎页面元素。每划过一处，元素就像被光剑斩断一样飞散消失，爽感十足。

![demo](demo.gif)

## ✨ 特色

- **实时光剑拖尾** — 青蓝色剑芒，挥动时留下炫酷轨迹
- **精准切割** — 根据鼠标方向自动判断劈砍角度，切得越准越爽
- **零侵入** — 不修改网页原始内容，切完自动恢复，安全无害
- **极轻量** — 不到 30KB，装完即用，不拖慢浏览器

## 🚀 快速开始

### 安装正式版

**Chrome** — 在 Chrome 应用商店搜索 "Lightsaber Slice" 即可安装，或在[插件商店页面](https://chromewebstore.google.com/detail/lightsaber-slice/hfngbmpjpafdejohpdiilkcaaobadmci)直接获取。

**Edge** — 访问 Chrome 应用商店链接安装（Edge 支持无缝安装 Chrome 扩展）：

```
https://chromewebstore.google.com/detail/lightsaber-slice/hfngbmpjpafdejohpdiilkcaaobadmci
```

### 本地运行尝鲜

Chrome 应用商店审核需要时间，如果想第一时间体验最新功能，可以本地运行：

```bash
# 1. 克隆仓库
git clone https://github.com/mocheen/lightsaber-slice.git
cd lightsaber-slice

# 2. 安装依赖
npm install
```

安装完成后，有两种运行方式：

**开发模式**

```bash
npm run dev
```

直接在弹出的浏览器试用

**构建**

```bash
npm run build
```

然后在 `chrome://extensions` 开启「开发者模式」，点击「加载已解压的扩展」，选择 `.output/chrome-mv3` 目录。

## 🎮 使用方法

| 操作        | 快捷键                    |
| --------- | ---------------------- |
| 激活 / 关闭光剑 | `Ctrl` + `Shift` + `L` |
| 挥剑        | 鼠标按住拖动                 |
| 退出光剑模式    | `Esc`                  |

1. 点击工具栏图标，按下 **激活** 按钮（或按 `Ctrl+Shift+L`）
2. 在页面上按住鼠标拖动，光剑随之挥舞
3. 划过的文字、图片、按钮都会碎成两半飞走
4. 切完后元素会自动复原，不会真正破坏网页
5. 随时按 `Esc` 退出光剑模式

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！无论是新功能建议、Bug 反馈，还是代码贡献，都欢迎参与。

## 📄 License

[MIT](LICENSE)

***

<div align="center">

Made with ❤️ by [mocheen](https://github.com/mocheen)

</div>
