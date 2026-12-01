import { BadRequestException } from '@nestjs/common';

/**
 * Har bir katalog o'z "manzil" ma'lumotini so'raydi (o'yin ID, @username, Trade URL va h.k.).
 * Bu yerda faqat FORMAT tekshiriladi; akkaunt haqiqatan borligi provayder ulanganda tekshiriladi.
 * Frontend bilan bir xil qoidalar: frontend/src/data/targets.ts
 */
export function validateTarget(
  gameId: string,
  rawId: string,
  rawServer?: string,
): { playerId: string; serverId?: string } {
  const id = String(rawId || '').trim();
  const bad = (m: string) => {
    throw new BadRequestException(m);
  };
  switch (gameId) {
    case 'pubg-mobile':
      if (!/^\d{8,12}$/.test(id)) bad("PUBG ID 8–12 xonali raqam bo'lishi kerak");
      return { playerId: id };
    case 'standoff-2':
      if (!/^\d{5,12}$/.test(id)) bad("Standoff 2 ID faqat raqamlardan iborat bo'lishi kerak");
      return { playerId: id };
    case 'free-fire':
      if (!/^\d{6,14}$/.test(id)) bad("Free Fire ID faqat raqamlardan iborat bo'lishi kerak");
      return { playerId: id };
    case 'mobile-legends': {
      const zone = String(rawServer || '').trim();
      if (!/^\d{5,12}$/.test(id)) bad("Mobile Legends User ID raqam bo'lishi kerak");
      if (!/^\d{3,5}$/.test(zone)) bad("Zone ID 3–5 xonali raqam bo'lishi kerak");
      return { playerId: id, serverId: zone };
    }
    case 'brawl-stars': {
      const tag = id.toUpperCase().replace(/^#?/, '#');
      if (!/^#[0289PYLQGRJCUV]{3,12}$/.test(tag)) bad("Player Tag noto'g'ri (masalan: #9VPU802)");
      return { playerId: tag };
    }
    case 'telegram':
    case 'telegram-premium': {
      const u = id.replace(/^@/, '');
      if (!/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(u)) bad("Telegram @username noto'g'ri (5–32 belgi)");
      return { playerId: `@${u}` };
    }
    case 'steam':
      if (!/^[A-Za-z0-9_.-]{3,64}$/.test(id) && !/^https:\/\/steamcommunity\.com\/(id|profiles)\/[^\s/]+\/?$/.test(id))
        bad("Steam login yoki profil havolasini kiriting");
      return { playerId: id };
    case 'cs2':
      if (!/^https:\/\/steamcommunity\.com\/tradeoffer\/new\/\?partner=\d+&token=[A-Za-z0-9_-]+$/.test(id))
        bad("Steam Trade URL noto'g'ri");
      return { playerId: id };
    default:
      if (id.length < 3 || id.length > 64) bad("ID noto'g'ri");
      return { playerId: id };
  }
}
