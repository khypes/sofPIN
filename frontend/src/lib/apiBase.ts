/**
 * VITE_API_URL ni xatolarga chidamli qiladi:
 *  "sofpin.up.railway.app"            -> "https://sofpin.up.railway.app/api"
 *  "https://sofpin.up.railway.app/"   -> "https://sofpin.up.railway.app/api"
 *  "https://sofpin.up.railway.app/api" o'zgarmaydi
 */
export function resolveApiBase(): string {
  const raw = String(import.meta.env.VITE_API_URL || '').trim();
  if (!raw) return import.meta.env.PROD ? '/api' : 'http://localhost:3000/api';
  let url = raw.replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(url) && !url.startsWith('/')) url = `https://${url}`;
  if (!/\/api$/i.test(url)) url = `${url}/api`;
  return url;
}

/**
 * Admin yuklagan rasmlar backend'da saqlanadi ("/api/media/<id>"). Frontend boshqa domenda
 * (Vercel) turgani uchun nisbiy yo'lni backend manziliga aylantiramiz.
 */
export function mediaUrl(u?: string | null): string {
  if (!u) return '';
  if (!u.startsWith('/api/media/')) return u;
  const base = resolveApiBase();
  if (!/^https?:\/\//i.test(base)) return u;
  try {
    return new URL(base).origin + u;
  } catch {
    return u;
  }
}
