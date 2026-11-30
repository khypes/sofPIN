export interface GameItem {
  id: string;
  name: string;
  type: 'game' | 'service';
  minPrice: number;
  letter: string;
  iconGradient: string;
  imageUrl?: string;
  badge?: 'hot' | 'new';
  description?: string;
}

export const MOCK_GAMES: GameItem[] = [
  {
    id: 'pubg-mobile',
    name: 'PUBG MOBILE',
    type: 'game',
    minPrice: 12300,
    letter: 'P',
    iconGradient: 'from-amber-600 via-orange-600 to-amber-700',
    imageUrl: '/games/pubg-mobile.png',
    badge: 'hot',
    description: 'UC va Royal Pass to\'g\'ridan-to\'g\'ri hisobga',
  },
  {
    id: 'mobile-legends',
    name: 'MOBILE LEGENDS',
    type: 'game',
    minPrice: 15000,
    letter: 'M',
    iconGradient: 'from-blue-600 via-indigo-600 to-violet-700',
    imageUrl: '/games/mobile-legends.png',
    description: 'Olmos va Twilight Pass xaridi',
  },
  {
    id: 'standoff-2',
    name: 'STANDOFF 2',
    type: 'game',
    minPrice: 10000,
    letter: 'S2',
    iconGradient: 'from-yellow-600 via-amber-600 to-red-600',
    imageUrl: '/games/standoff-2.png',
    description: 'Gold va Promokodlar tezkor yetkazish',
  },
  {
    id: 'brawl-stars',
    name: 'BRAWL STARS',
    type: 'game',
    minPrice: 20000,
    letter: 'BS',
    iconGradient: 'from-purple-600 via-pink-600 to-red-600',
    imageUrl: '/games/brawl-stars.png',
    badge: 'hot',
    description: 'Gems va Brawl Pass',
  },
  {
    id: 'cs2',
    name: 'CS2 SKINS',
    type: 'game',
    minPrice: 20000,
    letter: 'CS',
    iconGradient: 'from-amber-600 via-orange-700 to-zinc-900',
    imageUrl: '/games/cs2.png',
    badge: 'new',
    description: 'CS2 skinlar va kalitlar',
  },
  {
    id: 'telegram',
    name: 'TELEGRAM STARS',
    type: 'service',
    minPrice: 3575,
    letter: 'T',
    iconGradient: 'from-sky-500 via-blue-600 to-indigo-600',
    imageUrl: '/games/telegram.png',
    badge: 'hot',
    description: 'Stars va sovg\'alar',
  },
  {
    id: 'telegram-premium',
    name: 'TELEGRAM PREMIUM',
    type: 'service',
    minPrice: 38000,
    letter: 'TP',
    iconGradient: 'from-purple-600 via-indigo-600 to-blue-600',
    imageUrl: '/games/telegram-premium.png',
    badge: 'new',
    description: '3/6/12 oylik Premium obuna',
  },
  {
    id: 'steam',
    name: 'STEAM',
    type: 'service',
    minPrice: 25000,
    letter: 'S',
    iconGradient: 'from-slate-700 via-indigo-900 to-slate-900',
    imageUrl: '/games/steam.png',
    description: 'Steam hisobini so\'mda to\'ldirish',
  },
  {
    id: 'clash-royale',
    name: 'CLASH ROYALE',
    type: 'game',
    minPrice: 17000,
    letter: 'CR',
    iconGradient: 'from-blue-600 to-yellow-600',
    imageUrl: '/games/clash-royale.png',
    description: 'Pass Royale va Gems',
  },
];

export const MOCK_BANNERS = [
  {
    id: 'b1',
    title: 'BENTLEY O\'YINDA TAKLIF QILISH!',
    subtitle: 'PUBG Mobile yangi avtomobil skinlari',
    badge: 'YANGI',
    imageUrl: '/banners/banner1.png',
    bgGradient: 'from-blue-900 via-indigo-950 to-slate-950',
  },
  {
    id: 'b2',
    title: 'PRO PASS YANGILANDI PROPUSKNI OLISH!',
    subtitle: 'Brawl Stars yangi mavsumi boshlandi',
    badge: 'AKSIYA',
    imageUrl: '/banners/banner2.png',
    bgGradient: 'from-indigo-900 via-purple-950 to-slate-950',
  },
];
