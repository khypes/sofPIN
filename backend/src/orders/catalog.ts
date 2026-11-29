// Server tomonidagi yagona narx manbai. Mijoz yuborgan narxga HECH QACHON ishonilmaydi.
// Frontend (GameDetailPage) shu jadval bilan bir xil narxlarni ko'rsatadi.
import { ProductType } from '@prisma/client';

export type SupportedGameId =
  | 'pubg-mobile'
  | 'free-fire'
  | 'mobile-legends'
  | 'standoff-2'
  | 'telegram'
  | 'telegram-premium'
  | 'steam'
  | 'brawl-stars'
  | 'cs2';

export interface CatalogItem {
  gameId: SupportedGameId;
  gameTitle: string;
  name: string;
  price: number; // so'm
  productType: ProductType;
  inStock: boolean;
  imageUrl?: string;
  badge?: 'popular' | 'best_value';
}

const item = (
  id: string,
  gameId: SupportedGameId,
  gameTitle: string,
  name: string,
  price: number,
  productType: ProductType = ProductType.UC,
  inStock = true,
): [string, CatalogItem] => [
  id,
  { gameId, gameTitle, name, price, productType, inStock },
];

export const CATALOG: Record<string, CatalogItem> = Object.fromEntries([
  // 1. PUBG Mobile
  item('pubg-60', 'pubg-mobile', 'PUBG Mobile', '60 UC', 11840),
  item('pubg-325', 'pubg-mobile', 'PUBG Mobile', '325 UC', 59400),
  item('pubg-660', 'pubg-mobile', 'PUBG Mobile', '660 UC', 117700),
  item('pubg-1800', 'pubg-mobile', 'PUBG Mobile', '1800 UC', 294800),
  item('pubg-3850', 'pubg-mobile', 'PUBG Mobile', '3850 UC', 587000),
  item('pubg-8100', 'pubg-mobile', 'PUBG Mobile', '8100 UC', 1135000),
  item('pubg-prime-1', 'pubg-mobile', 'PUBG Mobile', 'Prime (1 oy)', 12300),
  item('pubg-prime-3', 'pubg-mobile', 'PUBG Mobile', 'Prime (3 oy)', 35000, ProductType.UC, false),
  item('pubg-prime-6', 'pubg-mobile', 'PUBG Mobile', 'Prime (6 oy)', 67600),
  item('pubg-prime-12', 'pubg-mobile', 'PUBG Mobile', 'Prime (12 oy)', 129400),
  item('pubg-plus-1', 'pubg-mobile', 'PUBG Mobile', 'Prime Plus (1 oy)', 113200),
  item('pubg-plus-3', 'pubg-mobile', 'PUBG Mobile', 'Prime Plus (3 oy)', 0, ProductType.UC, false),
  item('pubg-plus-6', 'pubg-mobile', 'PUBG Mobile', 'Prime Plus (6 oy)', 651000),
  item('pubg-plus-12', 'pubg-mobile', 'PUBG Mobile', 'Prime Plus (12 oy)', 1215000),

  // 2. Free Fire
  item('ff-100', 'free-fire', 'Free Fire', '100+10 Diamonds', 14000),
  item('ff-310', 'free-fire', 'Free Fire', '310+31 Diamonds', 42000),
  item('ff-520', 'free-fire', 'Free Fire', '520+52 Diamonds', 69000),
  item('ff-1060', 'free-fire', 'Free Fire', '1060+106 Diamonds', 138000),
  item('ff-2180', 'free-fire', 'Free Fire', '2180+218 Diamonds', 276000),
  item('ff-weekly', 'free-fire', 'Free Fire', 'Haftalik Pass (Weekly)', 28000),
  item('ff-monthly', 'free-fire', 'Free Fire', 'Oylik Pass (Monthly)', 135000),

  // 3. Mobile Legends: Bang Bang
  item('mlbb-86', 'mobile-legends', 'Mobile Legends', '86 Diamonds', 19000),
  item('mlbb-172', 'mobile-legends', 'Mobile Legends', '172 Diamonds', 38000),
  item('mlbb-257', 'mobile-legends', 'Mobile Legends', '257 Diamonds', 57000),
  item('mlbb-706', 'mobile-legends', 'Mobile Legends', '706 Diamonds', 152000),
  item('mlbb-2195', 'mobile-legends', 'Mobile Legends', '2195 Diamonds', 460000),
  item('mlbb-pass', 'mobile-legends', 'Mobile Legends', 'Twilight Pass', 130000),

  // 4. Standoff 2
  item('so2-100', 'standoff-2', 'Standoff 2', '100 Gold', 18000),
  item('so2-500', 'standoff-2', 'Standoff 2', '500 Gold', 85000),
  item('so2-1000', 'standoff-2', 'Standoff 2', '1000 Gold', 165000),
  item('so2-3000', 'standoff-2', 'Standoff 2', '3000 Gold', 475000),
  item('so2-pass', 'standoff-2', 'Standoff 2', 'Gold Pass', 115000),

  // 5. Telegram Stars & Gifts
  item('tg-50', 'telegram', 'Telegram', '50 Stars', 10250, ProductType.STARS),
  item('tg-75', 'telegram', 'Telegram', '75 Stars', 15375, ProductType.STARS),
  item('tg-100', 'telegram', 'Telegram', '100 Stars', 20500, ProductType.STARS),
  item('tg-150', 'telegram', 'Telegram', '150 Stars', 30750, ProductType.STARS),
  item('tg-250', 'telegram', 'Telegram', '250 Stars', 51250, ProductType.STARS),
  item('tg-350', 'telegram', 'Telegram', '350 Stars', 71750, ProductType.STARS),
  item('tg-500', 'telegram', 'Telegram', '500 Stars', 102500, ProductType.STARS),
  item('tg-750', 'telegram', 'Telegram', '750 Stars', 153750, ProductType.STARS),
  item('tg-1000', 'telegram', 'Telegram', '1000 Stars', 205000, ProductType.STARS),
  item('tg-prem-3', 'telegram', 'Telegram', 'Premium (3 oy)', 135000, ProductType.STARS),
  item('tg-prem-6', 'telegram', 'Telegram', 'Premium (6 oy)', 245000, ProductType.STARS),
  item('tg-prem-12', 'telegram', 'Telegram', 'Premium (12 oy)', 430000, ProductType.STARS),
  item('tg-gift-bear', 'telegram', 'Telegram', 'Ayiq', 3575, ProductType.STARS),
  item('tg-gift-heart', 'telegram', 'Telegram', 'Yurak', 3575, ProductType.STARS),
  item('tg-gift-rose', 'telegram', 'Telegram', 'AtirGul', 6975, ProductType.STARS),
  item('tg-gift-box', 'telegram', 'Telegram', "Sovg'a", 6975, ProductType.STARS),
  item('tg-gift-champagne', 'telegram', 'Telegram', 'Shampan', 13250, ProductType.STARS),
  item('tg-gift-rocket', 'telegram', 'Telegram', 'Raketa', 13250, ProductType.STARS),
  item('tg-gift-flower', 'telegram', 'Telegram', 'Gul', 13250, ProductType.STARS),
  item('tg-gift-cake', 'telegram', 'Telegram', 'Tort', 13250, ProductType.STARS),
  item('tg-gift-diamond', 'telegram', 'Telegram', 'Olmos', 24500, ProductType.STARS),
  item('tg-gift-ring', 'telegram', 'Telegram', 'Uzuk', 24500, ProductType.STARS),

  // 6. Telegram Premium (Alohida bo'lim uchun)
  item('tgp-3', 'telegram-premium', 'Telegram Premium', '3 oylik obuna', 135000, ProductType.STARS),
  item('tgp-6', 'telegram-premium', 'Telegram Premium', '6 oylik obuna', 245000, ProductType.STARS),
  item('tgp-12', 'telegram-premium', 'Telegram Premium', '12 oylik obuna', 430000, ProductType.STARS),

  // 7. Steam Wallet
  item('steam-5', 'steam', 'Steam', '5$ Steam Wallet', 68000),
  item('steam-10', 'steam', 'Steam', '10$ Steam Wallet', 135000),
  item('steam-20', 'steam', 'Steam', '20$ Steam Wallet', 270000),
  item('steam-50', 'steam', 'Steam', '50$ Steam Wallet', 675000),
  item('steam-100', 'steam', 'Steam', '100$ Steam Wallet', 1340000),

  // 8. Brawl Stars
  item('bs-30', 'brawl-stars', 'Brawl Stars', '30 Gems', 26000),
  item('bs-80', 'brawl-stars', 'Brawl Stars', '80 Gems', 65000),
  item('bs-170', 'brawl-stars', 'Brawl Stars', '170 Gems', 129000),
  item('bs-360', 'brawl-stars', 'Brawl Stars', '360 Gems', 255000),
  item('bs-pass', 'brawl-stars', 'Brawl Stars', 'Brawl Pass Plus', 135000),

  // 9. CS2 (Counter-Strike 2)
  item('cs2-prime', 'cs2', 'Counter-Strike 2', 'CS2 Prime Status', 195000),
  item('cs2-revo', 'cs2', 'Counter-Strike 2', 'Revolution Case', 12000),
  item('cs2-dreams', 'cs2', 'Counter-Strike 2', 'Dreams & Nightmares Case', 15000),
  item('cs2-kilo', 'cs2', 'Counter-Strike 2', 'Kilowatt Case', 22000),
  item('cs2-ak47-redline', 'cs2', 'Counter-Strike 2', 'AK-47 | Redline (FT)', 210000),
]);

/** Stars ixtiyoriy miqdor: 50–1000 Stars, 1 Star = 205 so'm */
export const STARS_UNIT_PRICE = 205;
export const STARS_MIN = 50;
export const STARS_MAX = 1000;

/** PROMO_CODES="FASTPAY10=10,YOZ20=20" (foiz). Berilmasa promokodlar o'chiq. */
export function getPromoPercent(code?: string): number {
  if (!code) return 0;
  const raw = process.env.PROMO_CODES || '';
  for (const part of raw.split(',')) {
    const [c, p] = part.split('=').map((s) => s.trim());
    if (c && c.toUpperCase() === code.trim().toUpperCase()) {
      const n = Number(p);
      if (Number.isFinite(n) && n > 0 && n < 100) return n;
    }
  }
  return 0;
}

// -------------------------------------------------------------
// Dinamik Paket Boshqaruvi (Admin Panel orqali narx, rasm, holat)
// -------------------------------------------------------------
import * as fs from 'fs';
import * as path from 'path';

const OVERRIDES_FILE = path.resolve(process.cwd(), 'catalog_overrides.json');

let dynamicOverrides: Record<string, Partial<CatalogItem> & { isDeleted?: boolean }> = {};

function initOverrides() {
  try {
    if (fs.existsSync(OVERRIDES_FILE)) {
      const raw = fs.readFileSync(OVERRIDES_FILE, 'utf-8');
      dynamicOverrides = JSON.parse(raw);
    }
  } catch (e) {
    console.warn('[Catalog] Failed to load catalog_overrides.json', e);
  }
}
initOverrides();

function persistOverrides() {
  try {
    fs.writeFileSync(OVERRIDES_FILE, JSON.stringify(dynamicOverrides, null, 2), 'utf-8');
  } catch (e) {
    console.error('[Catalog] Failed to save catalog_overrides.json', e);
  }
}

export function getDynamicCatalog(): Record<string, CatalogItem> {
  const result: Record<string, CatalogItem> = {};
  for (const [id, base] of Object.entries(CATALOG)) {
    const override = dynamicOverrides[id];
    if (override?.isDeleted) continue;
    result[id] = {
      ...base,
      ...(override || {}),
    };
  }
  // Maxsus yangi qo'shilgan paketlar
  for (const [id, override] of Object.entries(dynamicOverrides)) {
    if (!CATALOG[id] && !override.isDeleted && override.name && override.price !== undefined) {
      result[id] = override as CatalogItem;
    }
  }
  return result;
}

export function getCatalogItem(id: string): CatalogItem | undefined {
  const override = dynamicOverrides[id];
  if (override?.isDeleted) return undefined;
  const base = CATALOG[id];
  if (!base) {
    if (override && override.name && override.price !== undefined) {
      return override as CatalogItem;
    }
    return undefined;
  }
  return {
    ...base,
    ...(override || {}),
  };
}

export function updateCatalogItem(id: string, updates: Partial<CatalogItem>): CatalogItem {
  dynamicOverrides[id] = {
    ...(dynamicOverrides[id] || {}),
    ...updates,
    isDeleted: false,
  };
  persistOverrides();
  const updated = getCatalogItem(id);
  if (!updated) throw new Error('Package update failed');
  return updated;
}

export function createCatalogItem(id: string, data: CatalogItem): CatalogItem {
  dynamicOverrides[id] = {
    ...data,
    isDeleted: false,
  };
  persistOverrides();
  return getCatalogItem(id)!;
}

export function deleteCatalogItem(id: string): boolean {
  dynamicOverrides[id] = {
    ...(dynamicOverrides[id] || {}),
    isDeleted: true,
  };
  persistOverrides();
  return true;
}

