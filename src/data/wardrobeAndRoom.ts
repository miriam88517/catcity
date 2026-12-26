export interface WardrobeItemDef {
  id: string;
  name: string;
  slot: 'hat' | 'glasses' | 'scarf' | 'bowtie' | 'backpack' | 'costume';
  price: number;
  icon: string;
}

export const WARDROBE_ITEMS: WardrobeItemDef[] = [
  { id: 'hat_beret', name: '粉彩貝雷帽', slot: 'hat', price: 30, icon: '👒' },
  { id: 'hat_crown', name: '小城皇冠', slot: 'hat', price: 80, icon: '👑' },
  { id: 'glasses_round', name: '文青圓眼鏡', slot: 'glasses', price: 25, icon: '👓' },
  { id: 'scarf_mint', name: '薄荷暖圍巾', slot: 'scarf', price: 35, icon: '🧣' },
  { id: 'bowtie_coral', name: '珊瑚小領結', slot: 'bowtie', price: 20, icon: '🎀' },
  { id: 'bag_travel', name: '探險小背包', slot: 'backpack', price: 45, icon: '🎒' },
  { id: 'costume_santa', name: '節慶小斗篷', slot: 'costume', price: 60, icon: '🧥' },
];

export const WALLPAPERS = [
  { id: '#FFFDF7', name: '奶油白' },
  { id: '#E8F8F0', name: '薄荷綠' },
  { id: '#FFF0EC', name: '粉櫻橘' },
  { id: '#EAF4FC', name: '晴空藍' },
];

export const FLOORS = [
  { id: '#E6CCB2', name: '原木地板' },
  { id: '#F3E9DC', name: '暖白地磚' },
  { id: '#D8E2DC', name: '莫蘭迪灰綠' },
];

export const FURNITURE_CATALOG = [
  { id: 'bed', name: '貓咪軟床', icon: '🛏️' },
  { id: 'lamp', name: '暖光檯燈', icon: '🛋️' },
  { id: 'plant', name: '龜背芋盆栽', icon: '🪴' },
  { id: 'rug', name: '毛絨地毯', icon: '🧶' },
  { id: 'desk', name: '小書桌', icon: '🪑' },
  { id: 'curtain', name: '蕾絲窗簾', icon: '🪟' },
  { id: 'tower', name: '貓跳台', icon: '🗼' },
];
