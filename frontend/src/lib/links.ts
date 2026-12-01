/** Tashqi havolalar. Vercel env orqali o'zgartiriladi; berilmasa botning o'ziga yo'naltiriladi. */
const env = (import.meta as any).env || {};
export const BOT_URL: string = env.VITE_BOT_URL || 'https://t.me/sofpinbot';
export const SUPPORT_URL: string = env.VITE_SUPPORT_URL || BOT_URL;
export const NEWS_URL: string = env.VITE_NEWS_URL || BOT_URL;
export const REVIEWS_URL: string = env.VITE_REVIEWS_URL || BOT_URL;
