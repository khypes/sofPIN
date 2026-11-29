/**
 * Admin huquqiga ega Telegram ID lar FAQAT muhit o'zgaruvchilaridan olinadi:
 *   ADMIN_TELEGRAM_IDS=111,222   (vergul bilan)
 *   ADMIN_CHAT_ID=111            (eski nom, ham ishlaydi)
 * Kodda hech qanday standart ID yo'q.
 */
export function getAdminTelegramIds(): string[] {
  const ids = (process.env.ADMIN_TELEGRAM_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const chat = (process.env.ADMIN_CHAT_ID || '').trim();
  if (chat) ids.push(chat);
  return Array.from(new Set(ids));
}

export function isAdminTelegramId(telegramId?: string | number | null): boolean {
  if (telegramId === undefined || telegramId === null) return false;
  return getAdminTelegramIds().includes(String(telegramId).trim());
}
