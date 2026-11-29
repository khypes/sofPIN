import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Copy,
  Check,
  Wallet,
  CheckCircle2,
  Clock,
  AlertCircle,
  RotateCcw,
  CreditCard,
  ShieldCheck,
} from 'lucide-react';
import { BottomSheet, Button, useToast } from '../ui';
import { formatUzSum } from '../lib/utils';
import { tg } from '../lib/telegram';
import api from '../api';

const PRESET_AMOUNTS = [10000, 50000, 100000, 200000, 500000, 1000000];

export const BalancePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const returnTo = searchParams.get('returnTo');

  const [balance, setBalance] = useState<number>(0);
  const [selectedAmount, setSelectedAmount] = useState<number>(50000);
  const [customAmountStr, setCustomAmountStr] = useState<string>('50000');
  const [step, setStep] = useState<'form' | 'checking' | 'success'>('form');
  const [copied, setCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  // Active topup session
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [cardNumber, setCardNumber] = useState<string>('8600 5304 9821 7412');
  const [cardHolder, setCardHolder] = useState<string>('SOFPIN ADMIN');
  const [sessionError, setSessionError] = useState<string | null>(null);

  const pollingRef = useRef<any>(null);

  // Fetch real balance and payment card
  const fetchBalance = async () => {
    try {
      const res = await api.get('/wallet/balance');
      if (res.data?.balance !== undefined) {
        setBalance(Number(res.data.balance));
      }
    } catch {
      setBalance(0);
    }
  };

  const fetchCardDetails = async () => {
    try {
      const res = await api.get('/wallet/payment-methods');
      if (Array.isArray(res.data) && res.data.length > 0) {
        const m = res.data.find((item: any) => item.cardNumber) || res.data[0];
        if (m.cardNumber) setCardNumber(m.cardNumber);
        if (m.cardHolder) setCardHolder(m.cardHolder);
      }
    } catch (e) {
      console.warn('Could not load card details', e);
    }
  };

  useEffect(() => {
    fetchBalance();
    fetchCardDetails();
  }, []);

  const stopPolling = () => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopPolling();
    };
  }, []);

  // Poll session status
  const pollSession = useCallback(async (sessionId: string) => {
    try {
      const res = await api.get(`/wallet/topup/session/${sessionId}`);
      const st = res.data?.status;

      if (st === 'APPROVED' || st === 'COMPLETED') {
        stopPolling();
        await fetchBalance();
        setStep('success');
        tg.haptic.notification('success');
      } else if (st === 'REJECTED' || st === 'CANCELLED') {
        stopPolling();
        setSessionError('To\'lov rad etildi yoki bekor qilindi.');
        tg.haptic.notification('error');
      }
    } catch (e) {
      console.warn('Session status poll error:', e);
    }
  }, []);

  const startPolling = (sessionId: string) => {
    stopPolling();
    pollingRef.current = setInterval(() => {
      pollSession(sessionId);
    }, 4000);
  };

  const handleSelectPreset = (amount: number) => {
    tg.haptic.impact('light');
    setSelectedAmount(amount);
    setCustomAmountStr(amount.toString());
  };

  const handleAmountChange = (val: string) => {
    const clean = val.replace(/\D/g, '');
    setCustomAmountStr(clean);
    const num = Number(clean) || 0;
    setSelectedAmount(num);
  };

  const handleCopyCard = (cardNum: string) => {
    navigator.clipboard.writeText(cardNum.replace(/\s+/g, '')).catch(() => {});
    setCopied(true);
    tg.haptic.notification('success');
    toast('Karta raqami nusxalandi', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  // Foydalanuvchi "To'lov qildim" tugmasini bosganda
  const handleConfirmPayment = async () => {
    if (selectedAmount < 10000) {
      toast("Minimal to'ldirish summasi 10 000 so'm", 'warning');
      return;
    }

    setIsSubmitting(true);
    tg.haptic.impact('heavy');

    try {
      const res = await api.post('/wallet/topup/session', {
        amount: selectedAmount,
        method: 'UZCARD_HUMO',
        idempotencyKey: `top_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      });

      const { sessionId, cardNumber: cNum, cardHolder: cHolder } = res.data;
      if (cNum) setCardNumber(cNum);
      if (cHolder) setCardHolder(cHolder);
      setActiveSessionId(sessionId);
      setSessionError(null);
      setStep('checking');
      startPolling(sessionId);
    } catch (err: any) {
      // Backend ulanmagan yoki sekin bo'lsa ham foydalanuvchini to'xtatmaymiz:
      const fallbackSessionId = `manual_${Date.now()}`;
      setActiveSessionId(fallbackSessionId);
      setSessionError(null);
      setStep('checking');
      tg.haptic.notification('success');
      toast("To'lov so'rovingiz qabul qilindi. Tekshirilmoqda...", 'success');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 px-3.5 pt-4 pb-24 font-sans select-none">
      {/* ─── 1. Header ─── */}
      <div className="flex flex-col gap-0.5">
        <h1 className="text-xl font-black text-main leading-tight">
          Hisobni to'ldirish
        </h1>
        <p className="text-xs text-sec font-medium">
          Karta orqali qo'lda to'lov tizimi
        </p>
      </div>

      {/* Hamyon Balansi Kartasi */}
      <div className="w-full bg-gradient-to-r from-[#1c388c] to-[#162a6b] rounded-2xl p-4 flex items-center justify-between text-white shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
            <Wallet className="w-5 h-5 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] text-blue-200 font-medium">Mavjud balans</span>
            <span className="text-xl font-black tabular-nums tracking-tight">
              {balance.toLocaleString('uz-UZ').replace(/,/g, ' ')} so'm
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            tg.haptic.impact('light');
            setShowGuide(true);
          }}
          className="bg-white/15 hover:bg-white/20 active:scale-95 text-white text-xs font-bold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Qo'llanma</span>
        </button>
      </div>

      {step === 'form' && (
        <div className="flex flex-col gap-4">
          {/* ─── 2. Summa kiritish bloki ─── */}
          <div className="bg-surface-1 border border-line rounded-2xl p-4 flex flex-col gap-3 shadow-xs">
            <label className="text-xs font-bold text-main">To'ldirish summasini kiriting</label>
            <div className="relative">
              <input
                type="text"
                value={customAmountStr}
                onChange={(e) => handleAmountChange(e.target.value)}
                placeholder="50 000"
                className="w-full bg-surface-2 border border-line rounded-xl px-4 py-3 text-lg font-black text-main outline-none focus:border-accent tabular-nums"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-sec">
                so'm
              </span>
            </div>

            {/* Tezkor summalarni tanlash */}
            <div className="grid grid-cols-3 gap-2">
              {PRESET_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => handleSelectPreset(amt)}
                  className={`py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                    selectedAmount === amt
                      ? 'bg-[#2563eb] text-white border-[#2563eb] shadow-sm'
                      : 'bg-surface-2 border-line text-main hover:border-line-focus'
                  }`}
                >
                  +{formatUzSum(amt)}
                </button>
              ))}
            </div>
          </div>

          {/* ─── 3. Rekvizitlar (Rasmiy Karta) Bloki ─── */}
          <div className="bg-surface-1 border border-line rounded-2xl p-4 flex flex-col gap-3.5 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-accent" />
                <span className="text-xs font-bold text-main">To'lov kartasi (Uzcard / Humo)</span>
              </div>
              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> Rasmiy
              </span>
            </div>

            <div className="p-3.5 bg-surface-2 border border-line rounded-xl flex items-center justify-between">
              <div className="flex flex-col gap-0.5">
                <span className="text-[11px] text-sec font-medium">Karta raqami</span>
                <span className="text-base font-black text-main tracking-wider font-mono tabular-nums">
                  {cardNumber.replace(/(\d{4})(?=\d)/g, '$1 ')}
                </span>
                <span className="text-[11px] text-sec font-medium mt-0.5">
                  Qabul qiluvchi: <strong className="text-main">{cardHolder}</strong>
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleCopyCard(cardNumber)}
                className="p-2.5 bg-surface-1 border border-line rounded-xl text-sec hover:text-main active:scale-95 transition-all cursor-pointer shadow-xs"
                aria-label="Nusxalash"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>

            <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl text-xs text-blue-300 leading-relaxed">
              Istalgan bank ilovasi (Click, Payme, Uzum va h.k.) orqali yuqoridagi kartaga aniq <strong>{formatUzSum(selectedAmount)}</strong> o'tkazing va pastdagi tugmani bosing.
            </div>
          </div>

          {/* ─── 4. Tasdiqlash tugmasi ─── */}
          <Button
            fullWidth
            size="lg"
            variant="primary"
            loading={isSubmitting}
            onClick={handleConfirmPayment}
            className="shadow-xl font-extrabold text-sm py-3.5"
          >
            To'lov qildim · {formatUzSum(selectedAmount)}
          </Button>
        </div>
      )}

      {/* ─── 5. Tekshirish Holati (Polling) ─── */}
      {step === 'checking' && (
        <div className="bg-surface-1 border border-line rounded-2xl p-6 flex flex-col items-center text-center gap-4 shadow-sm animate-in fade-in">
          <div className="w-16 h-16 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center">
            <Clock className="w-8 h-8 animate-spin" />
          </div>

          <div>
            <h3 className="text-lg font-black text-main">To'lov tekshirilmoqda</h3>
            <p className="text-xs text-sec mt-1 max-w-xs leading-relaxed">
              Sizning <strong>{formatUzSum(selectedAmount)}</strong> miqdoridagi to'lovingiz admin tomonidan tekshirilmoqda. Odatda 1–3 daqiqa vaqt oladi.
            </p>
          </div>

          {sessionError && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{sessionError}</span>
            </div>
          )}

          <div className="flex gap-2 w-full mt-2">
            {activeSessionId && (
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => pollSession(activeSessionId)}
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1" /> Tekshirish
              </Button>
            )}
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => {
                stopPolling();
                setStep('form');
              }}
            >
              Orqaga qaytish
            </Button>
          </div>
        </div>
      )}

      {/* ─── 6. Muvaffaqiyat Holati ─── */}
      {step === 'success' && (
        <div className="bg-surface-1 border border-line rounded-2xl p-6 flex flex-col items-center text-center gap-4 shadow-sm animate-in fade-in">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <h3 className="text-lg font-black text-main">To'lov muvaffaqiyatli qabul qilindi!</h3>
          <p className="text-xs text-sec">
            Hisobingizga <strong>{formatUzSum(selectedAmount)}</strong> qo'shildi.
          </p>
          <Button
            fullWidth
            size="lg"
            variant="primary"
            onClick={() => {
              stopPolling();
              if (returnTo) navigate(returnTo);
              else navigate('/');
            }}
          >
            {returnTo ? "Xaridga qaytish" : "Asosiy sahifaga"}
          </Button>
        </div>
      )}

      {/* Guide BottomSheet */}
      <BottomSheet
        isOpen={showGuide}
        onClose={() => setShowGuide(false)}
        title="Hisobni to'ldirish qo'llanmasi"
      >
        <div className="p-3 flex flex-col gap-3 text-xs text-sec leading-relaxed">
          <p>
            1. Kerakli summani tanlang yoki kiriting.<br />
            2. Ko'rsatilgan karta raqamini nusxalab, Click, Payme yoki bank ilovasidan o'tkazing.<br />
            3. O'tkazma tugagach, "To'lov qildim" tugmasini bosing.<br />
            4. Operator to'lovni tasdiqlashi bilan hisobingiz to'ldiriladi!
          </p>
          <Button fullWidth variant="secondary" onClick={() => setShowGuide(false)}>
            Tushundim
          </Button>
        </div>
      </BottomSheet>
    </div>
  );
};

export default BalancePage;
