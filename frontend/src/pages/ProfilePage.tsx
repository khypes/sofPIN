import { NEWS_URL, SUPPORT_URL } from '../lib/links';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Tag,
  Phone,
  Headphones,
  Moon,
  Sun,
  Megaphone,
  FileText,
  Copy,
  Check,
  ChevronRight,
  Shield,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { tg } from '../lib/telegram';
import { BottomSheet, Button } from '../ui';

const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, authDiag } = useAuth();
  const { t, i18n } = useTranslation();
  const [copied, setCopied] = useState(false);

  const initialLang = (i18n.language?.startsWith('ru') ? 'ru' : 'uz') as 'uz' | 'ru';
  const [lang, setLang] = useState<'uz' | 'ru'>(initialLang);

  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('fastpin_theme');
    if (saved) return saved === 'dark';
    return !document.documentElement.classList.contains('light');
  });

  const [activeSheet, setActiveSheet] = useState<string | null>(null);

  const userName = user?.firstName || (user?.username ? `@${user.username}` : t('profile.guest'));
  const telegramId = user?.telegramId
    ? user.telegramId.toString()
    : (user?.id ? user.id.slice(0, 8) : t('profile.notLoggedIn'));

  const handleCopyId = () => {
    if (!user?.telegramId && !user?.id) return;
    navigator.clipboard.writeText(telegramId).catch(() => {});
    setCopied(true);
    tg.haptic.notification('success');
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleDarkMode = () => {
    const nextMode = !isDarkMode;
    setIsDarkMode(nextMode);
    localStorage.setItem('fastpin_theme', nextMode ? 'dark' : 'light');
    if (nextMode) {
      document.documentElement.classList.remove('light');
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.classList.add('light');
      document.documentElement.setAttribute('data-theme', 'light');
    }
    tg.haptic.impact('light');
  };

  const handleLangChange = (selected: 'uz' | 'ru') => {
    setLang(selected);
    localStorage.setItem('fastpin_lang', selected);
    i18n.changeLanguage(selected);
    tg.haptic.impact('light');
  };

  const openTelegramLink = (url: string) => {
    tg.haptic.impact('light');
    if (window.Telegram?.WebApp?.openTelegramLink) {
      window.Telegram.WebApp.openTelegramLink(url);
    } else {
      window.open(url, '_blank');
    }
  };

  return (
    <div className="flex flex-col gap-4 px-3.5 pt-4 pb-24 font-sans select-none">
      {/* ─── 1. User Info Card (TezPIN 1:1) ─── */}
      <div className="w-full bg-surface-1 border border-line rounded-2xl p-4 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-600 via-green-600 to-teal-700 flex items-center justify-center font-black text-white text-xl shadow-md">
            {userName.charAt(0).toUpperCase()}
          </div>
          <div className="flex flex-col">
            <h2 className="text-base font-extrabold text-main leading-tight">
              {userName}
            </h2>
            <span className="text-xs text-sec font-medium mt-0.5 tabular-nums">
              ID {telegramId}
            </span>
          </div>
        </div>

        {/* Copy ID Button */}
        {(user?.telegramId || user?.id) && (
          <button
            type="button"
            onClick={handleCopyId}
            className="w-10 h-10 rounded-xl bg-surface-2 border border-line flex items-center justify-center text-sec hover:text-main active:scale-95 transition-all cursor-pointer shadow-xs"
            aria-label="ID nusxalash"
          >
            {copied ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {authDiag && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-300 break-words select-text">
          <b>Kirish diagnostikasi:</b> {authDiag}
        </div>
      )}

      {/* ─── 2. TIL (Language Segmented - TezPIN 1:1) ─── */}
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold text-sec uppercase tracking-wider px-1">
          {t('profile.language')}
        </span>
        <div className="grid grid-cols-2 p-1 bg-surface-1 border border-line rounded-2xl">
          <button
            type="button"
            onClick={() => handleLangChange('uz')}
            className={`py-2.5 text-xs font-extrabold rounded-xl transition-all cursor-pointer ${
              lang === 'uz'
                ? 'bg-[#2563eb] text-white shadow-sm'
                : 'text-sec hover:text-main'
            }`}
          >
            O'zbekcha
          </button>
          <button
            type="button"
            onClick={() => handleLangChange('ru')}
            className={`py-2.5 text-xs font-extrabold rounded-xl transition-all cursor-pointer ${
              lang === 'ru'
                ? 'bg-[#2563eb] text-white shadow-sm'
                : 'text-sec hover:text-main'
            }`}
          >
            Русский
          </button>
        </div>
      </div>

      {/* ─── 3. XIZMATLAR Menu (TezPIN 1:1) ─── */}
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold text-sec uppercase tracking-wider px-1">
          {t('profile.services')}
        </span>
        <div className="bg-surface-1 border border-line rounded-2xl divide-y divide-line overflow-hidden shadow-xs">
          {/* 1. Chegirma kodlar */}
          <button
            type="button"
            onClick={() => setActiveSheet('promo')}
            className="w-full flex items-center justify-between p-3.5 hover:bg-surface-2 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-surface-2 flex items-center justify-center text-blue-400 shrink-0">
                <Tag className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold text-main">{t('profile.promoCodes')}</span>
            </div>
            <ChevronRight className="w-4 h-4 text-sec" />
          </button>

          {/* 2. Telefon raqamini ulashish */}
          <button
            type="button"
            onClick={() => setActiveSheet('phone')}
            className="w-full flex items-center justify-between p-3.5 hover:bg-surface-2 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-surface-2 flex items-center justify-center text-blue-400 shrink-0">
                <Phone className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold text-main">{t('profile.sharePhone')}</span>
            </div>
            <ChevronRight className="w-4 h-4 text-sec" />
          </button>

          {/* 3. Qo'llab-quvvatlash */}
          <button
            type="button"
            onClick={() => openTelegramLink(SUPPORT_URL)}
            className="w-full flex items-center justify-between p-3.5 hover:bg-surface-2 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-surface-2 flex items-center justify-center text-blue-400 shrink-0">
                <Headphones className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold text-main">{t('profile.support')}</span>
            </div>
            <ChevronRight className="w-4 h-4 text-sec" />
          </button>

          {/* 4. Tungi rejim (iOS switch) */}
          <div className="w-full flex items-center justify-between p-3.5">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-surface-2 flex items-center justify-center text-blue-400 shrink-0">
                {isDarkMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </div>
              <span className="text-xs font-bold text-main">{t('profile.themeDark')}</span>
            </div>
            {/* iOS Switch */}
            <button
              type="button"
              onClick={toggleDarkMode}
              className={`w-12 h-7 rounded-full transition-colors relative cursor-pointer outline-none p-0.5 ${
                isDarkMode ? 'bg-[#2563eb]' : 'bg-gray-300 dark:bg-gray-700'
              }`}
              aria-label="Tungi rejimni o'zgartirish"
            >
              <div
                className={`w-6 h-6 rounded-full bg-white shadow-md transform transition-transform duration-200 ${
                  isDarkMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* 5. Yangiliklar kanali */}
          <button
            type="button"
            onClick={() => openTelegramLink(NEWS_URL)}
            className="w-full flex items-center justify-between p-3.5 hover:bg-surface-2 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-surface-2 flex items-center justify-center text-blue-400 shrink-0">
                <Megaphone className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold text-main">{t('profile.newsChannel')}</span>
            </div>
            <ChevronRight className="w-4 h-4 text-sec" />
          </button>

          {/* 6. Ommaviy oferta */}
          <button
            type="button"
            onClick={() => setActiveSheet('terms')}
            className="w-full flex items-center justify-between p-3.5 hover:bg-surface-2 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-surface-2 flex items-center justify-center text-blue-400 shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold text-main">{t('profile.terms')}</span>
            </div>
            <ChevronRight className="w-4 h-4 text-sec" />
          </button>

          {/* 7. Admin Panel — faqat serverda tasdiqlangan admin uchun */}
          {user?.isAdmin && (
          <button
            type="button"
            onClick={() => {
              tg.haptic.impact('light');
              navigate('/admin');
            }}
            className="w-full flex items-center justify-between p-3.5 hover:bg-surface-2 transition-colors cursor-pointer text-left border-t border-line"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-purple-500/15 flex items-center justify-center text-purple-400 shrink-0">
                <Shield className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-main">Admin panel</span>
                <span className="text-[10px] text-purple-400 font-semibold">Boshqaruv tizimi</span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-sec" />
          </button>
          )}
        </div>
      </div>

      {/* ─── BottomSheets ─── */}
      <BottomSheet
        isOpen={activeSheet === 'promo'}
        onClose={() => setActiveSheet(null)}
        title={t('profile.promoCodes')}
      >
        <div className="flex flex-col gap-3 p-3">
          <p className="text-xs text-sec">
            {lang === 'ru'
              ? 'Если у вас есть промокод, введите его во время оформления заказа в корзине или в поле ниже:'
              : "Promokodingiz bo'lsa, xarid qilish vaqtida savatda kiriting yoki pastdagi maydonga yozing:"}
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="FASTPAY10"
              className="flex-1 bg-surface-2 border border-line rounded-xl px-3 py-2.5 text-xs text-main uppercase font-bold outline-none"
            />
            <Button size="sm" variant="primary" onClick={() => tg.haptic.notification('success')}>
              {lang === 'ru' ? 'Активировать' : 'Faollashtirish'}
            </Button>
          </div>
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={activeSheet === 'phone'}
        onClose={() => setActiveSheet(null)}
        title={t('profile.sharePhone')}
      >
        <div className="flex flex-col items-center text-center p-3 gap-3">
          <p className="text-xs text-sec">
            {lang === 'ru'
              ? 'Привязав номер телефона, вы повышаете безопасность и ускоряете обработку платежей.'
              : "Hisobingizga telefon raqam ulash orqali to'lovlar va xavfsizlikni kuchaytirishingiz mumkin."}
          </p>
          <Button
            fullWidth
            variant="primary"
            onClick={() => {
              tg.haptic.notification('success');
              setActiveSheet(null);
            }}
          >
            {lang === 'ru' ? 'Привязать через Telegram' : 'Telegram orqali ulash'}
          </Button>
        </div>
      </BottomSheet>

      <BottomSheet
        isOpen={activeSheet === 'terms'}
        onClose={() => setActiveSheet(null)}
        title={t('profile.terms')}
      >
        <div className="p-3 max-h-64 overflow-y-auto text-xs text-sec leading-relaxed flex flex-col gap-2">
          <p className="font-bold text-main">
            {lang === 'ru' ? '1. Общие положения' : '1. Umumiy qoidalar'}
          </p>
          <p>
            {lang === 'ru'
              ? 'Сервис FastPAY является посредником при приобретении игровых валют и цифровых товаров. Все покупки обрабатываются в установленном порядке.'
              : "sofPIN foydalanuvchilarga o'yin valyutalari va raqamli xizmatlarni xarid qilish bo'yicha vositachilik qiladi. Buyurtmalar tasdiqlangach yetkazib beriladi."}
          </p>
          <p className="font-bold text-main">
            {lang === 'ru' ? '2. Условия возврата' : '2. Qaytarish shartlari'}
          </p>
          <p>
            {lang === 'ru'
              ? 'Если по технической причине заказ не может быть выполнен, средства возвращаются на баланс пользователя в 100% объеме.'
              : "Agar tizim xatosi tufayli buyurtma yetkazilmasa, mablag' 100% foydalanuvchi hamyoniga qaytariladi."}
          </p>
        </div>
      </BottomSheet>
    </div>
  );
};

export default ProfilePage;
