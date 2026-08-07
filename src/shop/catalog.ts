// 商城道具目录：所有品类、道具定义集中在此
// 后续加新品类只需在此文件添加，其余代码自动适配

export type ItemCategory = 'trail-color' | 'trail-skin' | 'slash-effect' | 'idle-path';

export const ITEM_CATEGORIES: { key: ItemCategory; label: string }[] = [
  { key: 'trail-color', label: '轨迹改色' },
  { key: 'trail-skin', label: '轨迹皮肤' },
  { key: 'slash-effect', label: '斩击特效' },
  { key: 'idle-path', label: '挂机路径' },
];

export interface ShopItem {
  id: string;
  category: ItemCategory;
  name: string;
  description: string;
  price: number;
  /** 色值（仅轨迹改色品类使用） */
  color?: string;
}

export const SHOP_ITEMS: ShopItem[] = [
  // ── 轨迹改色 ──────────────────────────────────────────
  {
    id: 'trail-color-default',
    category: 'trail-color',
    name: '赛博青',
    description: '经典青色轨迹',
    price: 0,
    color: '#22D3EE',
  },
  {
    id: 'trail-color-red',
    category: 'trail-color',
    name: '烈焰红',
    description: '炙热红色轨迹',
    price: 100,
    color: '#FF4444',
  },
  {
    id: 'trail-color-purple',
    category: 'trail-color',
    name: '星云紫',
    description: '神秘紫色轨迹',
    price: 100,
    color: '#A855F7',
  },
  {
    id: 'trail-color-green',
    category: 'trail-color',
    name: '荧光绿',
    description: '霓虹绿色轨迹',
    price: 100,
    color: '#22C55E',
  },
  {
    id: 'trail-color-gold',
    category: 'trail-color',
    name: '太阳金',
    description: '耀目金色轨迹',
    price: 300,
    color: '#FBBF24',
  },

  // ── 轨迹皮肤 ──────────────────────────────────────────
  {
    id: 'trail-skin-solid',
    category: 'trail-skin',
    name: '实线',
    description: '经典实线拖尾',
    price: 0,
  },
  {
    id: 'trail-skin-dashed',
    category: 'trail-skin',
    name: '虚线',
    description: '断续虚线轨迹',
    price: 100,
  },
  {
    id: 'trail-skin-glow',
    category: 'trail-skin',
    name: '发光',
    description: '强烈光晕效果',
    price: 200,
  },
  {
    id: 'trail-skin-gradient',
    category: 'trail-skin',
    name: '渐变',
    description: '颜色渐变的轨迹',
    price: 200,
  },
  {
    id: 'trail-skin-ghost',
    category: 'trail-skin',
    name: '重影',
    description: '多重残影拖尾',
    price: 300,
  },
  {
    id: 'trail-skin-invisible',
    category: 'trail-skin',
    name: '透明',
    description: '隐藏轨迹，无痕切割',
    price: 100,
  },

  // ── 斩击特效 ──────────────────────────────────────────
  {
    id: 'slash-effect-none',
    category: 'slash-effect',
    name: '无特效',
    description: '无额外视觉特效',
    price: 0,
  },
  {
    id: 'slash-effect-particles',
    category: 'slash-effect',
    name: '粒子',
    description: '彩色粒子飞溅，跟随拖尾颜色',
    price: 100,
  },
  {
    id: 'slash-effect-stars',
    category: 'slash-effect',
    name: '星星',
    description: '金色星形飞散',
    price: 200,
  },
  {
    id: 'slash-effect-hearts',
    category: 'slash-effect',
    name: '爱心',
    description: '粉色爱心飘浮',
    price: 200,
  },
  {
    id: 'slash-effect-lightning',
    category: 'slash-effect',
    name: '闪电',
    description: '金色闪电迸发',
    price: 300,
  },

  // ── 挂机路径 ──────────────────────────────────────────
  {
    id: 'idle-path-bounce',
    category: 'idle-path',
    name: '边界反弹',
    description: '碰到视口边缘反弹，经典老式 DVD 待机',
    price: 0,
  },
  {
    id: 'idle-path-spiral',
    category: 'idle-path',
    name: '螺旋',
    description: '向外盘旋扩散，轨迹优雅',
    price: 200,
  },
  {
    id: 'idle-path-random',
    category: 'idle-path',
    name: '随机转向',
    description: '不定时随机改变方向，不受边界约束',
    price: 200,
  },
  {
    id: 'idle-path-rain',
    category: 'idle-path',
    name: '猫跳',
    description: '随机选点移动，抵达后停留片刻，再跳往下一个目标',
    price: 200,
  },
  {
    id: 'idle-path-sine',
    category: 'idle-path',
    name: '正弦',
    description: '水平往返，正弦波形上下摆动',
    price: 200,
  },
];

/** 根据品类 key 获取道具列表 */
export function getItemsByCategory(category: ItemCategory): ShopItem[] {
  return SHOP_ITEMS.filter((item) => item.category === category);
}

/** 查找单个道具 */
export function getItemById(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((item) => item.id === id);
}