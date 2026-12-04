/** Yangi yil mavsumi: 25-noyabrdan 20-yanvargacha avtomatik yoqiladi.
 *  Tekshirish uchun: ?ny=1 (yoqish) yoki ?ny=0 (o'chirish). */
export function isNewYearSeason(now: Date = new Date()): boolean {
  try {
    const q = new URLSearchParams(window.location.search).get('ny');
    if (q === '1') return true;
    if (q === '0') return false;
  } catch {
    /* ignore */
  }
  const m = now.getMonth(); // 0 = yanvar
  const d = now.getDate();
  return (m === 10 && d >= 25) || m === 11 || (m === 0 && d <= 20);
}
