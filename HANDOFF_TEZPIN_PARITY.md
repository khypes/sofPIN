# HANDOFF — tezpin-parity (WIP, build qilib sinalmagan)

## Tayyor
- backend: orders/catalog.ts, checkoutFastPay (server narx, promo, idempotency, atomik balans, ADMIN_REVIEW), promo/validate, getOrderDetails egalik tekshiruvi, wallet (env karta, guest yo'q)
- frontend: AuthContext (soxta user yo'q), GameDetailPage (soxta nick/demo yo'q)

## Qolgan (soxta muvaffaqiyat yo'llari)
1. OrderResultPage.tsx: `ord-demo-1` mock, doim "muvaffaqiyatli", setTimeout timeline. ADMIN_REVIEW -> "qabul qilindi", COMPLETED -> yetkazildi, REFUNDED/CANCELLED -> qaytarildi, xatoda error state.
2. OrdersPage.tsx: catch ichidagi demo buyurtmalar o'chirilsin; ADMIN_REVIEW/ESCROW_HELD filtrlarga qo'shilsin.
3. BalancePage.tsx: /wallet/payment-methods, `method` yuborish, backend karta, session polling, faqat APPROVED da muvaffaqiyat, dev-confirm va local balans o'chirilsin.
4. ProfilePage.tsx: qattiq yozilgan id/nom o'chirilsin, til (uz/ru) i18n + saqlash, tema saqlash.
5. i18n.ts: ru resurslari, App.tsx da saqlangan tilni init qilish, asosiy ekranlardagi qattiq matnlarni t() ga.
6. .env.example / DEPLOY_VERCEL.md ga: PROMO_CODES, TOPUP_CARD_NUMBER, TOPUP_CARD_HOLDER.
7. Ikkala papkada `npm install && npm run build` — hali ishga tushirilmagan.

## Eslatma
Bannerlar, o'yin PNG, to'lov logotiplari tezPIN skrinshotlaridan olingan — ommaviy ishga tushirishdan oldin o'zingizniki bilan almashtiring.
