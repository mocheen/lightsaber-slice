// 商城道具目录：所有品类、道具定义集中在此
// 后续加新品类只需在此文件添加，其余代码自动适配

export type ItemCategory = 'trail-color';

export const ITEM_CATEGORIES: { key: ItemCategory; label: string }[] = [
  { key: 'trail-color', label: '轨迹改色' },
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
];

/** 根据品类 key 获取道具列表 */
export function getItemsByCategory(category: ItemCategory): ShopItem[] {
  return SHOP_ITEMS.filter((item) => item.category === category);
}

/** 查找单个道具 */
export function getItemById(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((item) => item.id === id);
}