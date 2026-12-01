/** Har bir katalogning "manzil" maydoni. Qoidalar backend/src/orders/targets.ts bilan bir xil. */
export interface TargetSpec {
  label: string;
  placeholder: string;
  hint: string;
  guide: string[];
  zone?: { label: string; placeholder: string };
  /** Xato matni yoki null (to'g'ri) */
  check: (id: string, zone?: string) => string | null;
  normalize?: (id: string) => string;
}

const digits = (min: number, max: number, name: string) => (id: string) =>
  new RegExp(`^\\d{${min},${max}}$`).test(id) ? null : `${name} ${min}–${max} xonali raqam bo'lishi kerak`;

export const TARGETS: Record<string, TargetSpec> = {
  'pubg-mobile': {
    label: 'PUBG Mobile ID',
    placeholder: 'Masalan: 5123456789',
    hint: "O'yin ichidagi raqamli ID",
    guide: ["PUBG Mobile'ni oching va profil rasmingizni bosing.", "Ismingiz ostidagi raqamli ID ni nusxalang.", 'Shu yerga qo\'ying.'],
    check: digits(8, 12, 'PUBG ID'),
  },
  'standoff-2': {
    label: 'Standoff 2 ID',
    placeholder: 'Masalan: 12345678',
    hint: "O'yin profilidagi raqamli ID",
    guide: ["Standoff 2'da profilingizni oching.", "Ismingiz yonidagi ID ni nusxalang."],
    check: (id) => (/^\d{5,12}$/.test(id) ? null : "ID faqat raqamlardan iborat bo'lishi kerak"),
  },
  'mobile-legends': {
    label: 'User ID',
    placeholder: 'Masalan: 123456789',
    hint: 'User ID va Zone ID ikkalasi ham kerak',
    guide: ["Mobile Legends'da profilingizni oching.", 'User ID va qavs ichidagi Zone ID ni alohida kiriting.'],
    zone: { label: 'Zone ID', placeholder: '1234' },
    check: (id, zone) =>
      !/^\d{5,12}$/.test(id) ? "User ID raqam bo'lishi kerak" : !/^\d{3,5}$/.test(zone || '') ? "Zone ID 3–5 xonali raqam bo'lishi kerak" : null,
  },
  'brawl-stars': {
    label: 'Player Tag',
    placeholder: '#9VPU802',
    hint: "# bilan boshlanadigan o'yinchi tegi",
    guide: ["Brawl Stars'da profilingizni oching.", 'Ismingiz ostidagi # bilan boshlanuvchi tegni nusxalang.'],
    normalize: (id) => id.trim().toUpperCase().replace(/^#?/, '#'),
    check: (id) =>
      /^#[0289PYLQGRJCUV]{3,12}$/.test(id.trim().toUpperCase().replace(/^#?/, '#')) ? null : "Teg noto'g'ri (masalan: #9VPU802)",
  },
  telegram: {
    label: 'Telegram @username',
    placeholder: '@username',
    hint: 'Stars yoki sovg\'a qabul qiladigan akkaunt',
    guide: ['Telegram → Sozlamalar → Foydalanuvchi nomi (username).', "@ bilan birga yoki @ siz yozing."],
    normalize: (id) => `@${id.trim().replace(/^@/, '')}`,
    check: (id) => (/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(id.trim().replace(/^@/, '')) ? null : "Username noto'g'ri (5–32 belgi, harf bilan boshlansin)"),
  },
  steam: {
    label: 'Steam login yoki profil havolasi',
    placeholder: 'login yoki steamcommunity.com/id/...',
    hint: 'Hamyon to\'ldiriladigan Steam akkaunt',
    guide: ['Steam → profilingiz → "Profilni tahrirlash" → Maxsus URL.', 'Yoki akkaunt loginini yozing.'],
    check: (id) =>
      /^[A-Za-z0-9_.-]{3,64}$/.test(id) || /^https:\/\/steamcommunity\.com\/(id|profiles)\/[^\s/]+\/?$/.test(id)
        ? null
        : 'Steam login yoki profil havolasini kiriting',
  },
  cs2: {
    label: 'Steam Trade URL',
    placeholder: 'https://steamcommunity.com/tradeoffer/new/?partner=...',
    hint: 'Skin yuboriladigan Trade havolasi',
    guide: ['Steam → Inventar → Trade Offers → "Who can send me Trade Offers?"', 'Pastdagi Trade URL ni nusxalang.'],
    check: (id) =>
      /^https:\/\/steamcommunity\.com\/tradeoffer\/new\/\?partner=\d+&token=[A-Za-z0-9_-]+$/.test(id) ? null : "Trade URL noto'g'ri",
  },
};
TARGETS['telegram-premium'] = {
  ...TARGETS.telegram,
  hint: 'Premium faollashtiriladigan akkaunt',
};

const FALLBACK: TargetSpec = {
  label: "O'yinchi ID",
  placeholder: 'ID',
  hint: '',
  guide: ["O'yin profilingizdagi ID ni nusxalang."],
  check: (id) => (id.length >= 3 ? null : "ID kamida 3 belgidan iborat bo'lishi kerak"),
};
export const getTarget = (gameId: string): TargetSpec => TARGETS[gameId] || FALLBACK;
