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
// Dinamik katalog boshqaruvi (Admin panel: narx, rasm, holat, o'chirish)
// Ma'lumot bazada (AppSetting 'catalog') saqlanadi; xotirada qisqa muddat keshlanadi.
// -------------------------------------------------------------
type ItemOverride = Partial<CatalogItem> & { isDeleted?: boolean };
interface GameMeta {
  coverUrl?: string;
  deleted?: boolean;
}
interface CatalogData {
  items: Record<string, ItemOverride>;
  games: Record<string, GameMeta>;
}

let data: CatalogData = { items: {}, games: {} };
let store: { load: () => Promise<any>; save: (v: any) => Promise<void> } | null = null;
let loadedAt = 0;
let loading: Promise<void> | null = null;
const TTL_MS = 8000;

export function bindCatalogStore(s: typeof store) {
  store = s;
}

/** Bazadan yangilaydi (serverless'da bir nechta nusxa bo'lgani uchun qisqa muddatli kesh). */
export async function refreshCatalog(force = false): Promise<void> {
  if (!store) return;
  if (!force && Date.now() - loadedAt < TTL_MS) return;
  if (loading) return loading;
  loading = (async () => {
    try {
      const raw = await store!.load();
      if (raw && typeof raw === 'object') {
        data = { items: raw.items || {}, games: raw.games || {} };
      }
      loadedAt = Date.now();
    } catch (e) {
      // Jadval hali yaratilmagan (prisma db push) yoki baza vaqtincha ishlamayapti:
      // sayt sinmasin, standart katalog bilan ishlaydi va keyinroq qayta urinadi.
      loadedAt = Date.now() - TTL_MS + 3000;
    } finally {
      loading = null;
    }
  })();
  return loading;
}

async function persist() {
  if (!store) throw new Error('Catalog store is not ready');
  await store.save(data);
  loadedAt = Date.now();
}

const gameDeleted = (gameId?: string) => !!(gameId && data.games[gameId]?.deleted);

function merged(id: string): CatalogItem | undefined {
  const override = data.items[id];
  if (override?.isDeleted) return undefined;
  const base = CATALOG[id];
  let item: CatalogItem | undefined;
  if (base) item = { ...base, ...(override || {}) } as CatalogItem;
  else if (override && override.name && override.price !== undefined && override.gameId)
    item = override as CatalogItem;
  if (!item || gameDeleted(item.gameId)) return undefined;
  return item;
}

export function getDynamicCatalog(): Record<string, CatalogItem> {
  const result: Record<string, CatalogItem> = {};
  const ids = new Set([...Object.keys(CATALOG), ...Object.keys(data.items)]);
  for (const id of ids) {
    const it = merged(id);
    if (it) result[id] = it;
  }
  return result;
}

export function getCatalogItem(id: string): CatalogItem | undefined {
  return merged(id);
}

/** Katalog (o'yin) ro'yxati: admin panel uchun, o'chirilganlari ham ko'rinadi (tiklash uchun) */
export function getCatalogGames() {
  const map = new Map<string, { gameId: string; gameTitle: string; total: number; active: number }>();
  const ids = new Set([...Object.keys(CATALOG), ...Object.keys(data.items)]);
  for (const id of ids) {
    const override = data.items[id];
    const base = CATALOG[id];
    const src = { ...(base || {}), ...(override || {}) } as Partial<CatalogItem>;
    if (!src.gameId || !src.gameTitle) continue;
    if (!map.has(src.gameId))
      map.set(src.gameId, { gameId: src.gameId, gameTitle: src.gameTitle, total: 0, active: 0 });
    const g = map.get(src.gameId)!;
    g.total += 1;
    if (!override?.isDeleted) g.active += 1;
  }
  return Array.from(map.values()).map((g) => ({
    ...g,
    coverUrl: data.games[g.gameId]?.coverUrl || null,
    deleted: !!data.games[g.gameId]?.deleted,
  }));
}

/** Ommaviy: muqova rasmlari va o'chirilgan (yashirilgan) kataloglar */
export function getGameMeta(): { covers: Record<string, string>; hidden: string[] } {
  const covers: Record<string, string> = {};
  const hidden: string[] = [];
  for (const [gid, meta] of Object.entries(data.games)) {
    if (meta.deleted) hidden.push(gid);
    else if (meta.coverUrl) covers[gid] = meta.coverUrl;
  }
  return { covers, hidden };
}

export async function updateCatalogItem(id: string, updates: Partial<CatalogItem>): Promise<CatalogItem> {
  await refreshCatalog(true);
  data.items[id] = { ...(data.items[id] || {}), ...updates, isDeleted: false };
  await persist();
  const updated = merged(id);
  if (!updated) throw new Error('Package update failed');
  return updated;
}

export async function createCatalogItem(id: string, item: CatalogItem): Promise<CatalogItem> {
  await refreshCatalog(true);
  data.items[id] = { ...item, isDeleted: false };
  // Yangi paket o'chirilgan katalogga qo'shilsa, katalog qayta yoqiladi
  if (data.games[item.gameId]?.deleted) data.games[item.gameId].deleted = false;
  await persist();
  return merged(id)!;
}

export async function deleteCatalogItem(id: string): Promise<boolean> {
  await refreshCatalog(true);
  data.items[id] = { ...(data.items[id] || {}), isDeleted: true };
  await persist();
  return true;
}

export async function setGameMeta(gameId: string, meta: Partial<GameMeta>): Promise<void> {
  await refreshCatalog(true);
  data.games[gameId] = { ...(data.games[gameId] || {}), ...meta };
  if (!data.games[gameId].coverUrl) delete data.games[gameId].coverUrl;
  await persist();
}
