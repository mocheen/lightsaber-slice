// 切割元素逻辑：克隆原元素为两半，分别飞散后淡出，定时恢复原元素。
// 不修改原 DOM 结构，仅切换 visibility 与注入临时克隆节点。
// 分割线方向由入射向量决定，两半沿分割线法线方向飞散。

import { browser } from 'wxt/browser';

const SLICE_COUNT_STORAGE_KEY = 'lightsaberSliceCount';
const BALANCE_STORAGE_KEY = 'lightsaberSliceBalance';
const WRAPPER_CLASS = 'lightsaber-slice-wrapper';

// 元素尺寸上下限：太小看不见，太大克隆+动画太重
const MIN_SLICE_SIZE = 16;
const MAX_SLICE_SIZE = 600;
// 单次激活同时存在的切割上限，超过即拒绝新切割
const MAX_CONCURRENT_SLICES = 30;
// 同一元素的最短重复切割间隔（ms），避免鼠标停留时反复切
const RE_SLICE_COOLDOWN_MS = 1200;

// 记录每个元素最近一次被切的时间，用于冷却判定
const sliceTimestamps = new WeakMap<Element, number>();

async function incrementSliceCount(): Promise<void> {
  try {
    const data = await browser.storage.local.get([SLICE_COUNT_STORAGE_KEY, BALANCE_STORAGE_KEY]);
    const current = (data[SLICE_COUNT_STORAGE_KEY] as number | undefined) ?? 0;
    const balance = (data[BALANCE_STORAGE_KEY] as number | undefined) ?? 0;
    await browser.storage.local.set({
      [SLICE_COUNT_STORAGE_KEY]: current + 1,
      [BALANCE_STORAGE_KEY]: balance + 1,
    });
  } catch {
    // 静默失败，不影响切割功能
  }
}

export interface SliceOptions {
  /** 飞散动画时长（ms） */
  duration?: number;
  /** 多久后恢复原元素可见（ms） */
  restoreDelay?: number;
  /**
   * 是否计入斩痕计数（预览模式设为 false，默认 true）
   */
  countable?: boolean;
  /**
   * 入射方向向量（从 P2 指向 P1，即"刚划过的方向"）。
   * 若未提供则退化为水平左→右切。
   */
  direction?: { dx: number; dy: number };
}

/**
 * 计算元素本地坐标系下，沿指定方向过中心的分割线产生的两半 clip-path。
 *
 * 元素本地坐标系：左上为原点 (0,0)，宽 w 高 h。
 * 分割线过中心 (w/2, h/2)，方向 (dx, dy)。
 *
 * 返回 [半 A, 半 B] 的 clip-path polygon 字符串。
 * 半 A = 分割线左侧（沿方向看），半 B = 分割线右侧。
 */
function computeClipPath(
  w: number,
  h: number,
  dx: number,
  dy: number,
): [string, string] {
  const cx = w / 2;
  const cy = h / 2;

  // 处理退化情况
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) {
    // 无方向信息，退化为水平切
    return [
      `polygon(0 0, ${w}px 0, ${w}px ${cy}px, 0 ${cy}px)`,
      `polygon(0 ${cy}px, ${w}px ${cy}px, ${w}px ${h}px, 0 ${h}px)`,
    ];
  }

  // 分割线参数方程： = (cx, cy) + t * (dx, dy)
  // 求与矩形四条边的交点（t > 0 一端，t < 0 一端）
  // 顶/底边 y = 0 / y = h：
  //   cy + t*dy = 0  =>  t = -cy/dy
  //   cy + t*dy = h  =>  t = (h - cy)/dy
  // 左/右边 x = 0 / x = w：
  //   cx + t*dx = 0  =>  t = -cx/dx
  //   cx + t*dx = w  =>  t = (w - cx)/dx
  let tPos = Infinity; // t > 0 方向上的最近交点
  let tNeg = -Infinity; // t < 0 方向上的最近交点

  if (Math.abs(dx) > 1e-9) {
    const tRight = (w - cx) / dx;
    const tLeft = -cx / dx;
    if (tRight > 0) tPos = Math.min(tPos, tRight);
    else tNeg = Math.max(tNeg, tRight);
    if (tLeft > 0) tPos = Math.min(tPos, tLeft);
    else tNeg = Math.max(tNeg, tLeft);
  }
  if (Math.abs(dy) > 1e-9) {
    const tBottom = (h - cy) / dy;
    const tTop = -cy / dy;
    if (tBottom > 0) tPos = Math.min(tPos, tBottom);
    else tNeg = Math.max(tNeg, tBottom);
    if (tTop > 0) tPos = Math.min(tPos, tTop);
    else tNeg = Math.max(tNeg, tTop);
  }

  // 理论上一定有交点（除非方向退化）
  if (!isFinite(tPos) || !isFinite(tNeg)) {
    return [
      `polygon(0 0, ${w}px 0, ${w}px ${cy}px, 0 ${cy}px)`,
      `polygon(0 ${cy}px, ${w}px ${cy}px, ${w}px ${h}px, 0 ${h}px)`,
    ];
  }

  const x1 = cx + tNeg * dx;
  const y1 = cy + tNeg * dy;
  const x2 = cx + tPos * dx;
  const y2 = cy + tPos * dy;

  // 判定分割线把矩形分成哪两组角点。
  // 法线 n = (-dy, dx)：指向"半 A"一侧。
  // 对每个角点，计算 (点 - 中心) · n 的符号。
  // 正 → 半 A，负 → 半 B。
  const corners = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];

  // 顺序需要是凸多边形顶点顺序。简单起见，按角度排序。
  const sortByAngle = (pts: { x: number; y: number }[]): string[] => {
    return pts
      .map((p) => ({ ...p, ang: Math.atan2(p.y - cy, p.x - cx) }))
      .sort((a, b) => a.ang - b.ang)
      .map((p) => `${p.x}px ${p.y}px`);
  };

  const aPts = sortByAngle([
    { x: x1, y: y1 },
    { x: x2, y: y2 },
    ...corners.filter((c) => (c.x - cx) * -dy + (c.y - cy) * dx >= 0),
  ]);
  const bPts = sortByAngle([
    { x: x1, y: y1 },
    { x: x2, y: y2 },
    ...corners.filter((c) => (c.x - cx) * -dy + (c.y - cy) * dx < 0),
  ]);

  return [`polygon(${aPts.join(', ')})`, `polygon(${bPts.join(', ')})`];
}

/**
 * 将一个元素"切"成两半：
 * 1. 记录原元素 rect，设为 visibility:hidden
 * 2. 创建 fixed 定位的 wrapper，内含两个克隆节点
 * 3. 根据 opts.direction 计算斜切 clip-path（默认水平）
 * 4. 用 Web Animations API 触发飞散：两半沿分割线法线方向飞散
 * 5. restoreDelay 后移除 wrapper 并恢复原元素
 */
export function sliceElement(el: Element, opts: SliceOptions = {}): void {
  const htmlEl = el as HTMLElement;
  const doc = htmlEl.ownerDocument;
  if (!doc || doc !== document) return;

  // 并发上限：太多同时动画会卡死页面
  const activeCount = doc.querySelectorAll(`.${WRAPPER_CLASS}`).length;
  if (activeCount >= MAX_CONCURRENT_SLICES) return;

  // 同元素冷却：避免鼠标停留时反复切同一个
  const now = Date.now();
  const lastSliceAt = sliceTimestamps.get(htmlEl) ?? 0;
  if (now - lastSliceAt < RE_SLICE_COOLDOWN_MS) return;

  const rect = htmlEl.getBoundingClientRect();
  // 尺寸下限：太小看不见飞散效果
  if (rect.width < MIN_SLICE_SIZE || rect.height < MIN_SLICE_SIZE) return;
  // 尺寸上限：太大克隆+动画太重，直接跳过让上层去找更小的子元素
  if (rect.width > MAX_SLICE_SIZE || rect.height > MAX_SLICE_SIZE) return;

  sliceTimestamps.set(htmlEl, now);

  // 累加斩痕计数（预览模式不计入）
  if (opts.countable !== false) {
    incrementSliceCount();
  }

  const { duration = 600, restoreDelay = 1500 } = opts;
  const dx = opts.direction?.dx ?? 1;
  const dy = opts.direction?.dy ?? 0;

  // 隐藏原元素（不改变布局）
  const originalVisibility = htmlEl.style.visibility;
  htmlEl.style.visibility = 'hidden';

  // 包装容器：fixed 定位到原元素位置
  const wrapper = doc.createElement('div');
  wrapper.className = WRAPPER_CLASS;
  wrapper.style.cssText = [
    'position: fixed',
    `left: ${rect.left}px`,
    `top: ${rect.top}px`,
    `width: ${rect.width}px`,
    `height: ${rect.height}px`,
    'margin: 0',
    'padding: 0',
    'pointer-events: none',
    // 必须高于 trail overlay (2147483647)，否则飞散动画会被 Canvas 拖尾挡住
    'z-index: 2147483648',
  ].join('; ');

  // 计算两半的 clip-path
  const [clipA, clipB] = computeClipPath(rect.width, rect.height, dx, dy);

  // 构造一个半边克隆
  const makeHalf = (clipPath: string) => {
    const half = htmlEl.cloneNode(true) as HTMLElement;
    half.removeAttribute('id');
    half.style.cssText = [
      'position: absolute',
      'left: 0',
      'top: 0',
      'width: 100%',
      'height: 100%',
      'margin: 0',
      'pointer-events: none',
      'will-change: transform, opacity',
      `clip-path: ${clipPath}`,
      // 兼容 webkit
      `-webkit-clip-path: ${clipPath}`,
    ].join('; ');
    return half;
  };

  const halfA = makeHalf(clipA);
  const halfB = makeHalf(clipB);
  wrapper.append(halfA, halfB);
  doc.documentElement.append(wrapper);

  // 飞散方向：法线 n = (-dy, dx) 归一化
  // 半 A 沿 +n 飞，半 B 沿 -n 飞
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  const fly = Math.max(40, Math.max(rect.width, rect.height) * 0.35);

  // 旋转角度：让两半在飞散时带一点沿分割线方向的旋转
  // 用分割线与水平方向的夹角作为基准
  const angle = Math.atan2(dy, dx); // 分割线方向角
  const rotateA = (angle * 180) / Math.PI / 6; // 取 1/6 让旋转克制
  const rotateB = -rotateA;

  const easing = 'cubic-bezier(0.22, 0.61, 0.36, 1)';
  const animOpts: KeyframeAnimationOptions = {
    duration,
    easing,
    fill: 'forwards',
  };

  halfA.animate(
    [
      { transform: 'none', opacity: 1 },
      {
        transform: `translate(${nx * fly}px, ${ny * fly}px) rotate(${rotateA}deg)`,
        opacity: 0,
      },
    ],
    animOpts,
  );
  halfB.animate(
    [
      { transform: 'none', opacity: 1 },
      {
        transform: `translate(${-nx * fly}px, ${-ny * fly}px) rotate(${rotateB}deg)`,
        opacity: 0,
      },
    ],
    animOpts,
  );

  // 恢复
  setTimeout(() => {
    wrapper.remove();
    htmlEl.style.visibility = originalVisibility;
  }, restoreDelay);
}

/**
 * 在视口坐标 (x, y) 处切割最上层可切元素。
 * prevX/prevY 为上一采样点，与 (x,y) 共同确定入射方向。
 * 跳过：自己注入的 wrapper、html/body、太小或太大的元素。
 * 若最上层元素太大，会继续向下找尺寸合适的内层元素。
 */
export function sliceElementsAtPoint(
  x: number,
  y: number,
  prevX?: number,
  prevY?: number,
  countable?: boolean,
): void {
  const elements = document.elementsFromPoint(x, y);

  for (const el of elements) {
    // 跳过自己注入的元素（切片 wrapper、拖尾 Canvas 等）
    if (el instanceof HTMLElement && el.closest(`.${WRAPPER_CLASS}`)) continue;
    if (el instanceof HTMLElement && el.closest('[data-lightsaber-trail]')) continue;

    const id = (el as HTMLElement).id;
    if (id && id.startsWith('lightsaber-')) continue;

    if (el === document.documentElement || el === document.body) continue;

    const rect = (el as HTMLElement).getBoundingClientRect();
    // 太小：跳过但继续找下一个（可能是兄弟/子元素）
    if (rect.width < MIN_SLICE_SIZE || rect.height < MIN_SLICE_SIZE) continue;
    // 太大：跳过并继续找更小的内层元素
    if (rect.width > MAX_SLICE_SIZE || rect.height > MAX_SLICE_SIZE) continue;

    // 入射方向：默认水平
    let dx = 1;
    let dy = 0;
    if (prevX !== undefined && prevY !== undefined) {
      const vx = x - prevX;
      const vy = y - prevY;
      if (Math.hypot(vx, vy) > 1e-3) {
        dx = vx;
        dy = vy;
      }
    }

    sliceElement(el, { direction: { dx, dy }, countable });
    // 每个采样点只切一个，避免一次划过切太多
    return;
  }
}

/** 清理所有正在进行的切割（激活关闭时调用） */
export function clearAllSlices(): void {
  document
    .querySelectorAll(`.${WRAPPER_CLASS}`)
    .forEach((wrapper) => wrapper.remove());
}
