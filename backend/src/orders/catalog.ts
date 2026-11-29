// Server tomonidagi yagona narx manbai. Mijoz yuborgan narxga HECH QACHON ishonilmaydi.
// Frontend (GameDetailPage) shu jadval bilan bir xil narxlarni ko'rsatadi.
import { ProductType } from '@prisma/client';

export interface CatalogItem {
  gameId: 'pubg-mobile' | 'telegram';
  gameTitle: string;
  name: string;
  price: number; // so'm
  productType: ProductType;
  inStock: boolean;
}

const pubg = (
  id: string,
  name: string,
  price: number,
  inStock = true,
): [string, CatalogItem] => [
  id,
  { gameId: 'pubg-mobile', gameTitle: 'PUBG Mobile', name, price, productType: ProductType.UC, inStock },
];
const tg = (id: string, name: string, price: number): [string, CatalogItem] => [
  id,
  { gameId: 'telegram', gameTitle: 'Telegram', name, price, productType: ProductType.STARS, inStock: true },
];

export const CATALOG: Record<string, CatalogItem> = Object.fromEntries([
  pubg('pubg-60', '60 UC', 11840),
  pubg('pubg-325', '325 UC', 59400),
  pubg('pubg-660', '660 UC', 117700),
  pubg('pubg-1800', '1800 UC', 294800),
  pubg('pubg-3850', '3850 UC', 587000),
  pubg('pubg-8100', '8100 UC', 1135000),
  pubg('pubg-prime-1', 'Prime (1 oy)', 12300),
  pubg('pubg-prime-3', 'Prime (3 oy)', 35000, false),
  pubg('pubg-prime-6', 'Prime (6 oy)', 67600),
  pubg('pubg-prime-12', 'Prime (12 oy)', 129400),
  pubg('pubg-plus-1', 'Prime Plus (1 oy)', 113200),
  pubg('pubg-plus-3', 'Prime Plus (3 oy)', 0, false),
  pubg('pubg-plus-6', 'Prime Plus (6 oy)', 651000),
  pubg('pubg-plus-12', 'Prime Plus (12 oy)', 1215000),
  tg('tg-50', '50 Stars', 10250),
  tg('tg-75', '75 Stars', 15375),
  tg('tg-100', '100 Stars', 20500),
  tg('tg-150', '150 Stars', 30750),
  tg('tg-250', '250 Stars', 51250),
  tg('tg-350', '350 Stars', 71750),
  tg('tg-500', '500 Stars', 102500),
  tg('tg-750', '750 Stars', 153750),
  tg('tg-1000', '1000 Stars', 205000),
  tg('tg-prem-3', 'Premium (3 oy)', 135000),
  tg('tg-prem-6', 'Premium (6 oy)', 245000),
  tg('tg-prem-12', 'Premium (12 oy)', 430000),
  tg('tg-gift-bear', 'Ayiq', 3575),
  tg('tg-gift-heart', 'Yurak', 3575),
  tg('tg-gift-rose', 'AtirGul', 6975),
  tg('tg-gift-box', "Sovg'a", 6975),
  tg('tg-gift-champagne', 'Shampan', 13250),
  tg('tg-gift-rocket', 'Raketa', 13250),
  tg('tg-gift-flower', 'Gul', 13250),
  tg('tg-gift-cake', 'Tort', 13250),
  tg('tg-gift-diamond', 'Olmos', 24500),
  tg('tg-gift-ring', 'Uzuk', 24500),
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
