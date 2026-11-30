import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Zap,
  HelpCircle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Wallet,
  ChevronLeft,
  Gift,
  Wine,
  Rocket,
  Flower2,
  Cake,
  Gem,
  Circle,
} from 'lucide-react';
import {
  Button,
  BottomSheet,
} from '../ui';
import { tg } from '../lib/telegram';
import { formatUzSum } from '../lib/utils';
import { MOCK_GAMES } from '../data/mockGames';
import api from '../api';
import { mediaUrl } from '../lib/apiBase';
import { useToast } from '../ui/Toast';

interface PackageItem {
  id: string;
  gameId: string;
  type: string;
  name: string;
  amount: number | string;
  unit: string;
  bonus?: string;
  price: number;
  oldPrice?: number;
  badge?: 'popular' | 'best_value';
  inStock: boolean;
  region?: string;
  iconImg?: string;
  icon?: 'wine' | 'rocket' | 'flower' | 'cake' | 'gem' | 'ring';
}

const GIFT_ICONS = {
  wine: Wine,
  rocket: Rocket,
  flower: Flower2,
  cake: Cake,
  gem: Gem,
  ring: Circle,
} as const;

const STARS_UNIT_PRICE = 205;
const STARS_MIN = 50;
const STARS_MAX = 1000;

export const GameDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const gameId = id || 'pubg-mobile';
  const gameMeta = MOCK_GAMES.find((g) => g.id === gameId) || MOCK_GAMES[0];
  const [covers, setCovers] = useState<Record<string, string>>({});
  const isTelegram = gameId === 'telegram';

  // Tabs & Regions
  const [selectedTab, setSelectedTab] = useState<string>(isTelegram ? 'stars' : 'uc');
  const [selectedRegion] = useState<string>('Global');
  const [selectedPackId, setSelectedPackId] = useState<string | null>(null);

  // Player ID State
  const savedPlayerIdKey = `last_player_id_${gameId}`;
  const [playerId, setPlayerId] = useState<string>(() => {
    return localStorage.getItem(savedPlayerIdKey) || '';
  });
  const [idConfirmed, setIdConfirmed] = useState<boolean>(false);
  const isValidating = false;

  // Checkout & Guide States
  const [showGuideSheet, setShowGuideSheet] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [userBalance, setUserBalance] = useState<number>(0);
  const { error: toastError } = useToast();
  const idemKeyRef = useRef<string>('');
  const [starsQtyStr, setStarsQtyStr] = useState<string>('');
  const [promoInput, setPromoInput] = useState<string>('');
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; percent: number } | null>(null);
  const [promoError, setPromoError] = useState<string>('');
  const [isSubmittingOrder, setIsSubmittingOrder] = useState<boolean>(false);

  // Saved accounts
  const [savedAccounts, setSavedAccounts] = useState<string[]>(() => {
    const raw = localStorage.getItem(`accounts_${gameId}`);
    try { return raw ? JSON.parse(raw) : []; } catch { return []; }
  });

  // Fetch real balance & dynamic packages catalog
  const [serverCatalog, setServerCatalog] = useState<Record<string, any>>({});
  useEffect(() => {
    api.get('/wallet/balance').then((res) => {
      if (res.data?.balance !== undefined) {
        setUserBalance(Number(res.data.balance));
      }
    }).catch(() => {});

    api.get('/games/catalog').then((res) => {
      if (res.data) setServerCatalog(res.data);
    }).catch(() => {});
    api.get('/games/meta').then((res) => {
      if (res.data?.covers) setCovers(res.data.covers);
    }).catch(() => {});
  }, []);

  // Packages list - All 9 games supported!
  const getPackages = (): PackageItem[] => {
    switch (gameId) {
      case 'pubg-mobile':
        if (selectedTab === 'nabor') {
          return [
            { id: 'pubg-prime-1',  gameId, type: 'nabor', name: 'Prime (1 oy)',      amount: 1,  unit: 'oy', price: 12300,   inStock: true },
            { id: 'pubg-prime-3',  gameId, type: 'nabor', name: 'Prime (3 oy)',      amount: 3,  unit: 'oy', price: 35000,   inStock: false },
            { id: 'pubg-prime-6',  gameId, type: 'nabor', name: 'Prime (6 oy)',      amount: 6,  unit: 'oy', price: 67600,   inStock: true },
            { id: 'pubg-prime-12', gameId, type: 'nabor', name: 'Prime (12 oy)',     amount: 12, unit: 'oy', price: 129400,  inStock: true },
            { id: 'pubg-plus-1',   gameId, type: 'nabor', name: 'Prime Plus (1 oy)', amount: 1,  unit: 'oy', price: 113200,  inStock: true },
            { id: 'pubg-plus-3',   gameId, type: 'nabor', name: 'Prime Plus (3 oy)', amount: 3,  unit: 'oy', price: 0,       inStock: false },
            { id: 'pubg-plus-6',   gameId, type: 'nabor', name: 'Prime Plus (6 oy)', amount: 6,  unit: 'oy', price: 651000,  inStock: true },
            { id: 'pubg-plus-12',  gameId, type: 'nabor', name: 'Prime Plus (12 oy)',amount: 12, unit: 'oy', price: 1215000, inStock: true },
          ];
        }
        return [
          { id: 'pubg-60',   gameId, type: 'uc', name: '60 UC',   amount: 60,   unit: 'UC', price: 11840,   inStock: true,  iconImg: '/uc-icons/uc-60.png' },
          { id: 'pubg-325',  gameId, type: 'uc', name: '325 UC',  amount: 325,  unit: 'UC', price: 59400,   inStock: true,  iconImg: '/uc-icons/uc-325.png', badge: 'popular' },
          { id: 'pubg-660',  gameId, type: 'uc', name: '660 UC',  amount: 660,  unit: 'UC', price: 117700,  inStock: true,  iconImg: '/uc-icons/uc-60.png' },
          { id: 'pubg-1800', gameId, type: 'uc', name: '1800 UC', amount: 1800, unit: 'UC', price: 294800,  inStock: true,  iconImg: '/uc-icons/uc-325.png', badge: 'best_value' },
          { id: 'pubg-3850', gameId, type: 'uc', name: '3850 UC', amount: 3850, unit: 'UC', price: 587000,  inStock: true,  iconImg: '/uc-icons/uc-60.png' },
          { id: 'pubg-8100', gameId, type: 'uc', name: '8100 UC', amount: 8100, unit: 'UC', price: 1135000, inStock: true,  iconImg: '/uc-icons/uc-325.png' },
        ];

      case 'free-fire':
        return [
          { id: 'ff-100', gameId, type: 'diamonds', name: '100+10 Diamonds', amount: 110, unit: 'Diamonds', price: 14000, inStock: true },
          { id: 'ff-310', gameId, type: 'diamonds', name: '310+31 Diamonds', amount: 341, unit: 'Diamonds', price: 42000, inStock: true, badge: 'popular' },
          { id: 'ff-520', gameId, type: 'diamonds', name: '520+52 Diamonds', amount: 572, unit: 'Diamonds', price: 69000, inStock: true },
          { id: 'ff-1060', gameId, type: 'diamonds', name: '1060+106 Diamonds', amount: 1166, unit: 'Diamonds', price: 138000, inStock: true, badge: 'best_value' },
          { id: 'ff-2180', gameId, type: 'diamonds', name: '2180+218 Diamonds', amount: 2398, unit: 'Diamonds', price: 276000, inStock: true },
          { id: 'ff-weekly', gameId, type: 'pass', name: 'Haftalik Pass', amount: 1, unit: 'hafta', price: 28000, inStock: true },
          { id: 'ff-monthly', gameId, type: 'pass', name: 'Oylik Pass', amount: 1, unit: 'oy', price: 135000, inStock: true },
        ];

      case 'mobile-legends':
        return [
          { id: 'mlbb-86', gameId, type: 'diamonds', name: '86 Diamonds', amount: 86, unit: 'Diamonds', price: 19000, inStock: true },
          { id: 'mlbb-172', gameId, type: 'diamonds', name: '172 Diamonds', amount: 172, unit: 'Diamonds', price: 38000, inStock: true },
          { id: 'mlbb-257', gameId, type: 'diamonds', name: '257 Diamonds', amount: 257, unit: 'Diamonds', price: 57000, inStock: true, badge: 'popular' },
          { id: 'mlbb-706', gameId, type: 'diamonds', name: '706 Diamonds', amount: 706, unit: 'Diamonds', price: 152000, inStock: true, badge: 'best_value' },
          { id: 'mlbb-2195', gameId, type: 'diamonds', name: '2195 Diamonds', amount: 2195, unit: 'Diamonds', price: 460000, inStock: true },
          { id: 'mlbb-pass', gameId, type: 'pass', name: 'Twilight Pass', amount: 1, unit: 'pass', price: 130000, inStock: true },
        ];

      case 'standoff-2':
        return [
          { id: 'so2-100', gameId, type: 'gold', name: '100 Gold', amount: 100, unit: 'Gold', price: 18000, inStock: true },
          { id: 'so2-500', gameId, type: 'gold', name: '500 Gold', amount: 500, unit: 'Gold', price: 85000, inStock: true, badge: 'popular' },
          { id: 'so2-1000', gameId, type: 'gold', name: '1000 Gold', amount: 1000, unit: 'Gold', price: 165000, inStock: true, badge: 'best_value' },
          { id: 'so2-3000', gameId, type: 'gold', name: '3000 Gold', amount: 3000, unit: 'Gold', price: 475000, inStock: true },
          { id: 'so2-pass', gameId, type: 'pass', name: 'Gold Pass', amount: 1, unit: 'pass', price: 115000, inStock: true },
        ];

      case 'telegram':
        if (selectedTab === 'stars') {
          return [
            { id: 'tg-50', gameId, type: 'stars', name: '50 Stars', amount: 50, unit: 'Stars', price: 10250, iconImg: '/icons/stars.png', inStock: true },
            { id: 'tg-75', gameId, type: 'stars', name: '75 Stars', amount: 75, unit: 'Stars', price: 15375, iconImg: '/icons/stars.png', inStock: true },
            { id: 'tg-100', gameId, type: 'stars', name: '100 Stars', amount: 100, unit: 'Stars', price: 20500, badge: 'popular', iconImg: '/icons/stars.png', inStock: true },
            { id: 'tg-150', gameId, type: 'stars', name: '150 Stars', amount: 150, unit: 'Stars', price: 30750, iconImg: '/icons/stars.png', inStock: true },
            { id: 'tg-250', gameId, type: 'stars', name: '250 Stars', amount: 250, unit: 'Stars', price: 51250, iconImg: '/icons/stars.png', inStock: true },
            { id: 'tg-350', gameId, type: 'stars', name: '350 Stars', amount: 350, unit: 'Stars', price: 71750, iconImg: '/icons/stars.png', inStock: true },
            { id: 'tg-500', gameId, type: 'stars', name: '500 Stars', amount: 500, unit: 'Stars', price: 102500, badge: 'best_value', iconImg: '/icons/stars.png', inStock: true },
            { id: 'tg-750', gameId, type: 'stars', name: '750 Stars', amount: 750, unit: 'Stars', price: 153750, iconImg: '/icons/stars.png', inStock: true },
            { id: 'tg-1000', gameId, type: 'stars', name: '1000 Stars', amount: 1000, unit: 'Stars', price: 205000, iconImg: '/icons/stars.png', inStock: true },
          ];
        }
        if (selectedTab === 'premium') {
          return [
            { id: 'tg-prem-3', gameId, type: 'premium', name: 'Premium (3 oy)', amount: 3, unit: 'oy', price: 135000, iconImg: '/icons/premium.png', inStock: true },
            { id: 'tg-prem-6', gameId, type: 'premium', name: 'Premium (6 oy)', amount: 6, unit: 'oy', bonus: '10% tejash', price: 245000, badge: 'popular', iconImg: '/icons/premium.png', inStock: true },
            { id: 'tg-prem-12', gameId, type: 'premium', name: 'Premium (12 oy)', amount: 12, unit: 'oy', bonus: '25% tejash', price: 430000, badge: 'best_value', iconImg: '/icons/premium.png', inStock: true },
          ];
        }
        return [
          { id: 'tg-gift-bear', gameId, type: 'gifts', name: 'Ayiq', amount: 1, unit: 'dona', price: 3575, iconImg: '/gifts/bear.png', inStock: true },
          { id: 'tg-gift-heart', gameId, type: 'gifts', name: 'Yurak', amount: 1, unit: 'dona', price: 3575, iconImg: '/gifts/heart.png', inStock: true },
          { id: 'tg-gift-rose', gameId, type: 'gifts', name: 'AtirGul', amount: 1, unit: 'dona', price: 6975, iconImg: '/gifts/rose.png', inStock: true },
          { id: 'tg-gift-box', gameId, type: 'gifts', name: "Sovg'a", amount: 1, unit: 'dona', price: 6975, iconImg: '/gifts/gift.png', inStock: true },
          { id: 'tg-gift-champagne', gameId, type: 'gifts', name: 'Shampan', amount: 1, unit: 'dona', price: 13250, icon: 'wine', inStock: true },
          { id: 'tg-gift-rocket', gameId, type: 'gifts', name: 'Raketa', amount: 1, unit: 'dona', price: 13250, icon: 'rocket', inStock: true },
          { id: 'tg-gift-flower', gameId, type: 'gifts', name: 'Gul', amount: 1, unit: 'dona', price: 13250, icon: 'flower', inStock: true },
          { id: 'tg-gift-cake', gameId, type: 'gifts', name: 'Tort', amount: 1, unit: 'dona', price: 13250, icon: 'cake', inStock: true },
          { id: 'tg-gift-diamond', gameId, type: 'gifts', name: 'Olmos', amount: 1, unit: 'dona', price: 24500, icon: 'gem', inStock: true },
          { id: 'tg-gift-ring', gameId, type: 'gifts', name: 'Uzuk', amount: 1, unit: 'dona', price: 24500, icon: 'ring', inStock: true },
        ];

      case 'telegram-premium':
        return [
          { id: 'tgp-3', gameId, type: 'premium', name: 'Telegram Premium (3 oy)', amount: 3, unit: 'oy', price: 135000, inStock: true },
          { id: 'tgp-6', gameId, type: 'premium', name: 'Telegram Premium (6 oy)', amount: 6, unit: 'oy', bonus: '10% tejash', price: 245000, badge: 'popular', inStock: true },
          { id: 'tgp-12', gameId, type: 'premium', name: 'Telegram Premium (12 oy)', amount: 12, unit: 'oy', bonus: '25% tejash', price: 430000, badge: 'best_value', inStock: true },
        ];

      case 'steam':
        return [
          { id: 'steam-5', gameId, type: 'wallet', name: '5$ Steam Wallet', amount: 5, unit: 'USD', price: 68000, inStock: true },
          { id: 'steam-10', gameId, type: 'wallet', name: '10$ Steam Wallet', amount: 10, unit: 'USD', price: 135000, inStock: true, badge: 'popular' },
          { id: 'steam-20', gameId, type: 'wallet', name: '20$ Steam Wallet', amount: 20, unit: 'USD', price: 270000, inStock: true, badge: 'best_value' },
          { id: 'steam-50', gameId, type: 'wallet', name: '50$ Steam Wallet', amount: 50, unit: 'USD', price: 675000, inStock: true },
          { id: 'steam-100', gameId, type: 'wallet', name: '100$ Steam Wallet', amount: 100, unit: 'USD', price: 1340000, inStock: true },
        ];

      case 'brawl-stars':
        return [
          { id: 'bs-30', gameId, type: 'gems', name: '30 Gems', amount: 30, unit: 'Gems', price: 26000, inStock: true },
          { id: 'bs-80', gameId, type: 'gems', name: '80 Gems', amount: 80, unit: 'Gems', price: 65000, inStock: true, badge: 'popular' },
          { id: 'bs-170', gameId, type: 'gems', name: '170 Gems', amount: 170, unit: 'Gems', price: 129000, inStock: true, badge: 'best_value' },
          { id: 'bs-360', gameId, type: 'gems', name: '360 Gems', amount: 360, unit: 'Gems', price: 255000, inStock: true },
          { id: 'bs-pass', gameId, type: 'pass', name: 'Brawl Pass Plus', amount: 1, unit: 'pass', price: 135000, inStock: true },
        ];

      case 'cs2':
        return [
          { id: 'cs2-prime', gameId, type: 'status', name: 'CS2 Prime Status', amount: 1, unit: 'status', price: 195000, inStock: true, badge: 'best_value' },
          { id: 'cs2-revo', gameId, type: 'case', name: 'Revolution Case', amount: 1, unit: 'keysiz', price: 12000, inStock: true },
          { id: 'cs2-dreams', gameId, type: 'case', name: 'Dreams & Nightmares Case', amount: 1, unit: 'keysiz', price: 15000, inStock: true, badge: 'popular' },
          { id: 'cs2-kilo', gameId, type: 'case', name: 'Kilowatt Case', amount: 1, unit: 'keysiz', price: 22000, inStock: true },
          { id: 'cs2-ak47-redline', gameId, type: 'skin', name: 'AK-47 | Redline (FT)', amount: 1, unit: 'skin', price: 210000, inStock: true },
        ];

      default:
        return [];
    }
  };

  const rawPackages = getPackages();
  const catalogReady = Object.keys(serverCatalog).length > 0;
  const packages = rawPackages
    // Admin o'chirgan paketlar (yoki katalog) ko'rinmaydi
    .filter((p) => !catalogReady || p.id === 'tg-stars-custom' || !!serverCatalog[p.id])
    .map((p) => {
    const override = serverCatalog[p.id];
    if (override) {
      return {
        ...p,
        price: override.price !== undefined ? Number(override.price) : p.price,
        inStock: override.inStock !== undefined ? Boolean(override.inStock) : p.inStock,
        name: override.name || p.name,
        iconImg: mediaUrl(override.imageUrl) || override.iconImg || p.iconImg,
      };
    }
    return p;
  });
  const starsQty = Math.floor(Number(starsQtyStr));
  const starsQtyValid = starsQty >= STARS_MIN && starsQty <= STARS_MAX;
  const customStarsPack: PackageItem | undefined =
    isTelegram && selectedTab === 'stars' && starsQtyValid
      ? { id: 'tg-stars-custom', gameId, type: 'stars', name: `${starsQty} Stars`, amount: starsQty, unit: 'Stars', price: starsQty * STARS_UNIT_PRICE, inStock: true }
      : undefined;
  const selectedPackage =
    selectedPackId === 'tg-stars-custom' ? customStarsPack : packages.find((p) => p.id === selectedPackId);

  // Player ID Validation
  const cleanId = playerId.trim();
  const idFormatOk = cleanId.length >= 3;
  useEffect(() => {
    setIdConfirmed(false);
  }, [playerId]);

  const verificationResult: { valid: boolean; error?: string } | null = !cleanId
    ? null
    : !idFormatOk
    ? { valid: false, error: "ID kamida 3 belgidan iborat bo'lishi kerak" }
    : idConfirmed
    ? { valid: true }
    : null;

  useEffect(() => {
    if (idConfirmed && cleanId) {
      localStorage.setItem(savedPlayerIdKey, cleanId);
      if (!savedAccounts.includes(cleanId)) {
        const nextAccounts = [cleanId, ...savedAccounts.slice(0, 3)];
        setSavedAccounts(nextAccounts);
        localStorage.setItem(`accounts_${gameId}`, JSON.stringify(nextAccounts));
      }
    }
  }, [idConfirmed]);

  // Open Checkout BottomSheet
  const handleCheckout = () => {
    if (!selectedPackage || !verificationResult?.valid) return;
    tg.haptic.impact('medium');
    idemKeyRef.current = `ord_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    setIsCheckoutOpen(true);
  };

  // Pricing calculations
  const discountPercent = appliedPromo?.percent || 0;
  const rawPrice = selectedPackage?.price || 0;
  const finalPrice = discountPercent > 0 ? Math.round((rawPrice * (100 - discountPercent)) / 100) : rawPrice;
  const isBalanceEnough = userBalance >= finalPrice;
  const missingBalance = isBalanceEnough ? 0 : finalPrice - userBalance;

  // Promokod serverda tekshiriladi
  const handleApplyPromo = async () => {
    const code = promoInput.trim();
    if (!code) return;
    try {
      const res = await api.get('/orders/promo/validate', { params: { code } });
      setAppliedPromo({ code: res.data.code, percent: Number(res.data.percent) });
      setPromoError('');
      tg.haptic.notification('success');
    } catch {
      setAppliedPromo(null);
      setPromoError('Promokod topilmadi');
      tg.haptic.notification('error');
    }
  };

  // Buyurtma yuborish
  const handleConfirmOrder = async () => {
    if (isSubmittingOrder || !selectedPackage) return;
    setIsSubmittingOrder(true);
    tg.haptic.impact('heavy');

    try {
      const res = await api.post('/orders/checkout', {
        packageId: selectedPackage.id,
        quantity: selectedPackage.id === 'tg-stars-custom' ? starsQty : undefined,
        playerId: cleanId,
        serverId: isTelegram ? undefined : selectedRegion,
        promoCode: appliedPromo?.code,
        idempotencyKey: idemKeyRef.current,
      });
      if (res.data?.newBalance !== undefined) setUserBalance(Number(res.data.newBalance));
      setIsCheckoutOpen(false);
      navigate(`/order/${res.data.orderId}`);
    } catch (err: any) {
      const data = err?.response?.data;
      if (data?.error === 'INSUFFICIENT_BALANCE') {
        setUserBalance(Number(data.currentBalance || 0));
      }
      const msg =
        err?.response?.status === 401
          ? "Buyurtma berish uchun tizimga kiring"
          : data?.message || "Buyurtma yuborilmadi. Qayta urinib ko'ring.";
      toastError(Array.isArray(msg) ? msg.join(', ') : msg);
      tg.haptic.notification('error');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const isReadyToProceed = Boolean(selectedPackage && verificationResult?.valid);
  const mainButtonText = !selectedPackage
    ? t('game.selectPackage')
    : !playerId
    ? t('game.enterPlayerId')
    : isValidating
    ? t('common.loading')
    : !verificationResult
    ? "ID to'g'riligini tasdiqlang"
    : !verificationResult.valid
    ? "Player ID xato"
    : `Davom etish · ${formatUzSum(selectedPackage.price)}`;

  const getIdLabelAndPlaceholder = () => {
    switch (gameId) {
      case 'telegram':
      case 'telegram-premium':
        return { label: "Telegram Username yoki ID", placeholder: "@username yoki 12345678" };
      case 'mobile-legends':
        return { label: "User ID va Zone ID", placeholder: "Masalan: 12345678 (1234)" };
      case 'brawl-stars':
        return { label: "Player Tag", placeholder: "Masalan: #9VPU802" };
      case 'steam':
        return { label: "Steam Login yoki Profil havolasi", placeholder: "Steam login yoki profil ID" };
      case 'cs2':
        return { label: "Steam Trade URL yoki Profil", placeholder: "Trade URL yoki Profil" };
      default:
        return { label: "O'yinchi ID raqami", placeholder: "Masalan: 512894192" };
    }
  };

  const { label: idLabel, placeholder: idPlaceholder } = getIdLabelAndPlaceholder();

  return (
    <div className="relative min-h-screen bg-app text-main font-sans pb-36 select-none">
      {/* ─── 1. Top Bar: Orqaga + Hamyon Balans (TezPIN 1:1) ─── */}
      <div className="flex items-center justify-between px-3.5 pt-3 pb-2">
        <button
          type="button"
          onClick={() => {
            tg.haptic.impact('light');
            navigate(-1);
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-1 border border-line rounded-full text-xs font-bold text-main active:scale-95 transition-all cursor-pointer shadow-xs"
        >
          <ChevronLeft className="w-4 h-4 text-sec" />
          <span>Orqaga</span>
        </button>

        <button
          type="button"
          onClick={() => {
            tg.haptic.impact('light');
            navigate('/balance');
          }}
          className="flex items-center gap-2 px-3 py-1.5 bg-surface-1 border border-line rounded-full text-xs font-extrabold text-main active:scale-95 transition-all cursor-pointer shadow-xs tabular-nums"
        >
          <Wallet className="w-3.5 h-3.5 text-accent" />
          <span>{userBalance.toLocaleString('uz-UZ').replace(/,/g, ' ')} so'm</span>
        </button>
      </div>

      {/* ─── 2. Game Hero Card (TezPIN 1:1) ─── */}
      <div className="px-3.5 mb-3">
        <div className="w-full bg-surface-1 border border-line rounded-2xl p-3.5 flex items-center gap-3.5 shadow-xs">
          <div className="w-14 h-14 rounded-2xl overflow-hidden bg-surface-2 border border-line shrink-0 shadow-sm">
            {covers[gameMeta.id] || gameMeta.imageUrl ? (
              <img
                src={mediaUrl(covers[gameMeta.id]) || gameMeta.imageUrl}
                alt={gameMeta.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-black text-white text-xl bg-gradient-to-br from-blue-600 to-indigo-700">
                {gameMeta.letter}
              </div>
            )}
          </div>

          <div className="flex flex-col">
            <h1 className="text-base font-extrabold text-main uppercase tracking-tight">
              {gameMeta.name}
            </h1>
            <div className="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-emerald-400">
              <Zap className="w-3 h-3" />
              <span>Avtomatik yetkazish</span>
            </div>
          </div>
        </div>
      </div>

      {/* ─── 3. Tabs (UC | Naborlar yoki Stars | Premium | Sovg'alar) ─── */}
      {isTelegram && (
        <div className="px-3.5 mb-3">
          <div className="grid grid-cols-3 p-1 bg-surface-1 border border-line rounded-2xl gap-1">
            <button
              type="button"
              onClick={() => {
                tg.haptic.impact('light');
                setSelectedTab('stars');
                setSelectedPackId(null);
              }}
              className={`py-2 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                selectedTab === 'stars'
                  ? 'bg-[#2563eb] text-white shadow-sm'
                  : 'text-sec hover:text-main'
              }`}
            >
              ⭐ Stars
            </button>
            <button
              type="button"
              onClick={() => {
                tg.haptic.impact('light');
                setSelectedTab('premium');
                setSelectedPackId(null);
              }}
              className={`py-2 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                selectedTab === 'premium'
                  ? 'bg-[#2563eb] text-white shadow-sm'
                  : 'text-sec hover:text-main'
              }`}
            >
              👑 Premium
            </button>
            <button
              type="button"
              onClick={() => {
                tg.haptic.impact('light');
                setSelectedTab('gifts');
                setSelectedPackId(null);
              }}
              className={`py-2 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                selectedTab === 'gifts'
                  ? 'bg-[#2563eb] text-white shadow-sm'
                  : 'text-sec hover:text-main'
              }`}
            >
              🎁 Sovg'alar
            </button>
          </div>
        </div>
      )}

      {gameId === 'pubg-mobile' && (
        <div className="px-3.5 mb-3">
          <div className="grid grid-cols-2 p-1 bg-surface-1 border border-line rounded-2xl gap-1">
            <button
              type="button"
              onClick={() => {
                tg.haptic.impact('light');
                setSelectedTab('uc');
                setSelectedPackId(null);
              }}
              className={`py-2 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                selectedTab === 'uc'
                  ? 'bg-[#2563eb] text-white shadow-sm'
                  : 'text-sec hover:text-main'
              }`}
            >
              <img src="/uc-icons/uc-60.png" alt="UC" className="w-4 h-4 object-contain" />
              UC
            </button>
            <button
              type="button"
              onClick={() => {
                tg.haptic.impact('light');
                setSelectedTab('nabor');
                setSelectedPackId(null);
              }}
              className={`py-2 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                selectedTab === 'nabor'
                  ? 'bg-[#2563eb] text-white shadow-sm'
                  : 'text-sec hover:text-main'
              }`}
            >
              🎒 Naborlar
            </button>
          </div>
        </div>
      )}

      {/* ─── 4. Wide Banner ─── */}
      <div className="px-3.5 mb-3">
        <div className="w-full h-16 rounded-xl overflow-hidden border border-line shadow-xs">
          <img
            src="/banners/bentley-wide.png"
            alt="Promo"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Telegram Sovg'alar Ogohlantirish bloki */}
      {isTelegram && selectedTab === 'gifts' && (
        <div className="px-3.5 mb-3">
          <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-start gap-2.5">
            <Gift className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="flex flex-col text-xs leading-relaxed text-amber-200">
              <strong className="font-bold text-amber-100">
                Sotib olingan sovg'ani Telegram Stars'ga almashtirib bo'lmaydi
              </strong>
              <span>
                Sovg'ani botimiz Telegram hisobingizga yuboradi. Uni profilda ko'rsatish mumkin, lekin Stars'ga aylantirib bo'lmaydi.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ─── 5. Paketlar Gridi (2 Ustun) ─── */}
      <div className="px-3.5 flex flex-col gap-4">
        {isTelegram && selectedTab === 'stars' && (
          <div className="bg-surface-1 border border-line rounded-2xl p-3.5 flex flex-col gap-2">
            <label className="text-xs font-bold text-main">Stars miqdorini kiriting</label>
            <input
              type="number"
              inputMode="numeric"
              min={STARS_MIN}
              max={STARS_MAX}
              value={starsQtyStr}
              onChange={(e) => {
                setStarsQtyStr(e.target.value);
                const q = Math.floor(Number(e.target.value));
                if (q >= STARS_MIN && q <= STARS_MAX) setSelectedPackId('tg-stars-custom');
                else if (selectedPackId === 'tg-stars-custom') setSelectedPackId(null);
              }}
              placeholder={`${STARS_MIN}–${STARS_MAX}`}
              className="w-full bg-surface-2 border border-line rounded-xl px-3.5 py-3 text-sm text-main font-bold outline-none focus:border-accent tabular-nums"
            />
            <span className="text-[11px] text-sec">
              Minimal buyurtma — {STARS_MIN} Stars
              {starsQtyValid ? ` · ${formatUzSum(starsQty * STARS_UNIT_PRICE)}` : ''}
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          {packages.map((pack) => {
            const isSelected = selectedPackId === pack.id;
            return (
              <div
                key={pack.id}
                onClick={() => {
                  if (!pack.inStock) return;
                  tg.haptic.impact('light');
                  setSelectedPackId(pack.id);
                }}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer select-none flex flex-col justify-between ${
                  !pack.inStock
                    ? 'opacity-40 bg-surface-1 border-line cursor-not-allowed'
                    : isSelected
                    ? 'bg-surface-2 border-[#2563eb] ring-2 ring-[#2563eb]/40 shadow-md'
                    : 'bg-surface-1 border-line hover:border-line-focus'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  {pack.iconImg ? (
                    <img src={pack.iconImg} alt={pack.name} className="w-10 h-10 object-contain drop-shadow-md" />
                  ) : pack.icon ? (
                    React.createElement(GIFT_ICONS[pack.icon], { className: 'w-9 h-9 text-accent' })
                  ) : pack.type === 'nabor' ? (
                    <span className="text-2xl">👑</span>
                  ) : pack.type === 'stars' ? (
                    <span className="text-2xl">⭐</span>
                  ) : pack.type === 'premium' ? (
                    <span className="text-2xl">💎</span>
                  ) : pack.type === 'diamonds' ? (
                    <span className="text-2xl">💎</span>
                  ) : pack.type === 'gold' ? (
                    <span className="text-2xl">🪙</span>
                  ) : pack.type === 'gems' ? (
                    <span className="text-2xl">🟢</span>
                  ) : pack.type === 'wallet' ? (
                    <span className="text-2xl">💵</span>
                  ) : pack.type === 'case' ? (
                    <span className="text-2xl">📦</span>
                  ) : (
                    <span className="text-2xl">🎁</span>
                  )}

                  {pack.badge && (
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md bg-[#2563eb] text-white uppercase">
                      {pack.badge === 'popular' ? 'Mashhur' : 'Foydali'}
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-extrabold text-main truncate leading-tight">
                    {pack.name}
                  </h3>
                  <div className="mt-1">
                    {!pack.inStock ? (
                      <span className="text-xs text-sec font-medium">Mavjud emas</span>
                    ) : (
                      <span className="text-xs font-black text-[#4f75ff] tabular-nums">
                        {formatUzSum(pack.price)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* ─── 6. Player ID Block ─── */}
        <div className="bg-surface-1 border border-line rounded-2xl p-4 shadow-xs flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-main">
              {idLabel}
            </label>
            <button
              type="button"
              onClick={() => {
                tg.haptic.impact('light');
                setShowGuideSheet(true);
              }}
              className="text-xs font-semibold text-accent hover:underline flex items-center gap-1 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>ID qayerda?</span>
            </button>
          </div>

          <div className="relative">
            <input
              type="text"
              value={playerId}
              onChange={(e) => setPlayerId(e.target.value)}
              placeholder={idPlaceholder}
              className="w-full bg-surface-2 border border-line rounded-xl px-3.5 py-3 text-sm text-main font-bold outline-none focus:border-accent transition-colors tabular-nums"
            />
            {isValidating && (
              <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-sec">
                <Loader2 className="w-4 h-4 animate-spin text-accent" />
              </div>
            )}
          </div>

          {/* Saved accounts pills */}
          {savedAccounts.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
              <span className="text-[11px] text-sec shrink-0 font-medium">Saqlangan:</span>
              {savedAccounts.map((acc) => (
                <button
                  key={acc}
                  type="button"
                  onClick={() => {
                    tg.haptic.impact('light');
                    setPlayerId(acc);
                  }}
                  className="px-2.5 py-1 text-xs font-bold rounded-lg bg-surface-2 border border-line text-main shrink-0 cursor-pointer active:scale-95"
                >
                  {acc}
                </button>
              ))}
            </div>
          )}

          {/* ID tasdig'i */}
          {idFormatOk && !idConfirmed && (
            <button
              type="button"
              onClick={() => {
                tg.haptic.impact('light');
                setIdConfirmed(true);
              }}
              className="w-full p-3 rounded-xl border border-line bg-surface-2 flex items-start gap-2.5 text-left cursor-pointer active:scale-[0.99]"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-sec mt-0.5" />
              <span className="text-xs text-sec leading-relaxed">
                ID <strong className="text-main">{cleanId}</strong> to'g'ri ekanini tasdiqlayman. Noto'g'ri ID kiritilsa, mahsulot boshqa akkauntga tushishi mumkin.
              </span>
            </button>
          )}

          {/* Validation Result */}
          {verificationResult && (
            <div className="animate-in fade-in duration-200">
              {verificationResult.valid ? (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2.5 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-bold truncate">
                    ID tasdiqlandi: {cleanId}
                  </span>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-2.5 text-rose-400">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-semibold">{verificationResult.error}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ─── 7. Sticky Bottom CTA (MainButton) — Bug #1 Fix: prominent z-50 with safe area padding ─── */}
      <div className="fixed bottom-0 left-0 right-0 p-3.5 pb-[max(14px,env(safe-area-inset-bottom,14px))] bg-surface-1/95 backdrop-blur-xl border-t border-line z-50 select-none shadow-2xl">
        <div className="max-w-md mx-auto">
          <Button
            fullWidth
            size="lg"
            variant="primary"
            disabled={!isReadyToProceed}
            onClick={handleCheckout}
            className="shadow-xl font-extrabold text-sm py-3.5"
          >
            {mainButtonText}
          </Button>
        </div>
      </div>

      {/* ─── 8. Checkout BottomSheet ─── */}
      <BottomSheet
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        title="Buyurtmani tasdiqlash"
      >
        <div className="flex flex-col gap-4 p-2">
          {/* Summary Box */}
          <div className="p-3.5 bg-surface-2 border border-line rounded-2xl flex flex-col gap-2">
            <div className="flex justify-between text-xs">
              <span className="text-sec">Mahsulot:</span>
              <span className="font-extrabold text-main">{gameMeta.name} · {selectedPackage?.name}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-sec">Akkaunt:</span>
              <span className="font-extrabold text-main">{cleanId}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-sec">Narxi:</span>
              <span className="font-bold text-main tabular-nums">{formatUzSum(rawPrice)}</span>
            </div>
            {discountPercent > 0 && (
              <div className="flex justify-between text-xs text-emerald-400">
                <span>Promokod ({appliedPromo?.code}):</span>
                <span className="font-bold">-{discountPercent}%</span>
              </div>
            )}
            <div className="pt-2 border-t border-line flex justify-between text-sm font-black">
              <span>Jami to'lov:</span>
              <span className="text-accent tabular-nums">{formatUzSum(finalPrice)}</span>
            </div>
          </div>

          {/* Promokod */}
          <div className="flex flex-col gap-1.5">
            <div className="flex gap-2">
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="Promokod"
                className="flex-1 bg-surface-2 border border-line rounded-xl px-3.5 py-2.5 text-xs text-main font-bold outline-none focus:border-accent uppercase"
              />
              <Button size="sm" variant="secondary" onClick={handleApplyPromo}>
                Qo'llash
              </Button>
            </div>
            {promoError && <span className="text-[11px] text-rose-400">{promoError}</span>}
          </div>

          {/* Balance Check */}
          <div className="p-3.5 bg-surface-1 border border-line rounded-2xl flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-accent-soft text-accent flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] text-sec font-medium">Hamyon balansi</span>
                <span className="text-xs font-extrabold text-main tabular-nums">{formatUzSum(userBalance)}</span>
              </div>
            </div>

            {isBalanceEnough ? (
              <span className="text-xs font-bold text-emerald-400">Yetarli ✓</span>
            ) : (
              <span className="text-xs font-bold text-rose-400">Yetarli emas</span>
            )}
          </div>

          {/* Action button */}
          {isBalanceEnough ? (
            <Button
              fullWidth
              size="lg"
              variant="primary"
              loading={isSubmittingOrder}
              onClick={handleConfirmOrder}
              className="shadow-md"
            >
              To'lash · {formatUzSum(finalPrice)}
            </Button>
          ) : (
            <Button
              fullWidth
              size="lg"
              variant="primary"
              onClick={() => {
                tg.haptic.impact('medium');
                navigate(`/balance?returnTo=/game/${gameId}`);
              }}
              className="bg-[#f5b800] text-black hover:bg-[#e0a800] shadow-md"
            >
              Hamyonni to'ldirish (+{formatUzSum(missingBalance)})
            </Button>
          )}
        </div>
      </BottomSheet>

      {/* Guide Sheet */}
      <BottomSheet
        isOpen={showGuideSheet}
        onClose={() => setShowGuideSheet(false)}
        title="Player ID qayerda joylashgan?"
      >
        <div className="p-3 flex flex-col gap-3 text-xs text-sec leading-relaxed">
          <p>
            1. O'yinni oching va asosiy menyudagi profil rasmingizni bosing.<br />
            2. Profil oynasida ismingiz yonida raqamli yoki matnli ID ko'rinadi.<br />
            3. "Nusxalash" belgisini bosing va shu yerga qo'ying.
          </p>
          <Button fullWidth variant="secondary" onClick={() => setShowGuideSheet(false)}>
            Tushundim
          </Button>
        </div>
      </BottomSheet>
    </div>
  );
};

export default GameDetailPage;
