import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  ChevronRight,
  Copy,
  Check,
  Wallet,
  CheckCircle2,
  Clock,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import { BottomSheet, Button, useToast } from '../ui';
import { formatUzSum } from '../lib/utils';
import { tg } from '../lib/telegram';
import api from '../api';

interface PaymentMethod {
  id: string;
  name: string;
  currency: 'so\'m' | 'рубль';
  icon: string;
  hasBanksRow?: boolean;
  backendId: 'UZCARD_HUMO' | 'PAYME' | 'CLICK' | 'UZQR';
}

interface BackendMethodInfo {
  id: string;
  label: string;
  description: string;
  fee: string;
  time: string;
  recommended: boolean;
  enabled: boolean;
  cardNumber?: string;
  cardHolder?: string;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  {
    id: 'uzqr',
    name: 'UzQR Tezkor',
    currency: 'so\'m',
    icon: '/payments/uzqr.png',
    hasBanksRow: true,
    backendId: 'UZQR',
  },
  {
    id: 'payme',
    name: 'PAYME',
    currency: 'so\'m',
    icon: '/payments/payme.png',
    backendId: 'PAYME',
  },
  {
    id: 'click',
    name: 'CLICK',
    currency: 'so\'m',
    icon: '/payments/click.png',
    backendId: 'CLICK',
  },
  {
    id: 'paynet',
    name: 'PAYNET',
    currency: 'so\'m',
    icon: '/payments/paynet.png',
    backendId: 'UZCARD_HUMO',
  },
  {
    id: 'sbp',
    name: 'СБП',
    currency: 'рубль',
    icon: '/payments/sbp.png',
    backendId: 'UZCARD_HUMO',
  },
  {
    id: 'bankomat',
    name: 'BANKOMAT',
    currency: 'so\'m',
    icon: '/payments/bankomat.png',
    backendId: 'UZCARD_HUMO',
  },
];

const PRESET_AMOUNTS = [10000, 50000, 100000, 200000, 500000];

export const BalancePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const returnTo = searchParams.get('returnTo');

  const [balance, setBalance] = useState<number>(0);
  const [backendMethods, setBackendMethods] = useState<BackendMethodInfo[]>([]);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod | null>(null);
  const [selectedAmount, setSelectedAmount] = useState<number>(50000);
  const [customAmountStr, setCustomAmountStr] = useState<string>('50000');
  const [step, setStep] = useState<'amount' | 'details' | 'checking' | 'success'>('amount');
  const [copied, setCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  // Active topup session
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [sessionCardNumber, setSessionCardNumber] = useState<string>('');
  const [sessionCardHolder, setSessionCardHolder] = useState<string>('');
  const [sessionError, setSessionError] = useState<string | null>(null);

  const pollingRef = useRef<any>(null);

  // Fetch real balance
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

  // Fetch backend payment methods
  const fetchPaymentMethods = async () => {
    try {
      const res = await api.get('/wallet/payment-methods');
      if (Array.isArray(res.data)) {
        setBackendMethods(res.data);
      }
    } catch (e) {
      console.warn('Could not load payment methods', e);
    }
  };

  useEffect(() => {
    fetchBalance();
    fetchPaymentMethods();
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

  const handleSelectMethod = (m: PaymentMethod) => {
    tg.haptic.impact('medium');
    setSelectedMethod(m);
    setStep('amount');
    setSessionError(null);
    setActiveSessionId(null);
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

  const handleProceedToDetails = async () => {
    if (selectedAmount < 10000) {
      toast("Minimal to'ldirish summasi 10 000 so'm", 'warning');
      return;
    }

    if (!selectedMethod) return;

    setIsSubmitting(true);
    tg.haptic.impact('light');

    try {
      const bMethod = selectedMethod.backendId;
      const res = await api.post('/wallet/topup/session', {
        amount: selectedAmount,
        method: bMethod,
        idempotencyKey: `top_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      });

      const { sessionId, cardNumber, cardHolder } = res.data;
      setActiveSessionId(sessionId);

      // Card details from session or fallback to backend methods
      const fallbackMethod = backendMethods.find((bm) => bm.cardNumber) || backendMethods[0];
      setSessionCardNumber(cardNumber || fallbackMethod?.cardNumber || '');
      setSessionCardHolder(cardHolder || fallbackMethod?.cardHolder || 'FASTPAY');

      setStep('details');
    } catch (err: any) {
      const msg = err.response?.data?.message || "To'lov sessiyasini yaratib bo'lmadi";
      toast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyCard = (cardNum: string) => {
    navigator.clipboard.writeText(cardNum.replace(/\s+/g, '')).catch(() => {});
    setCopied(true);
    tg.haptic.notification('success');
    toast('Karta raqami nusxalandi', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleConfirmTopup = () => {
    if (!activeSessionId) return;
    tg.haptic.impact('heavy');
    setStep('checking');
    startPolling(activeSessionId);
  };

  return (
    <div className="flex flex-col gap-4 px-3.5 pt-4 pb-24 font-sans select-none">
      {/* ─── 1. Header (TezPIN 1:1) ─── */}
      <div className="flex flex-col gap-0.5">
        <h1 className="text-xl font-black text-main leading-tight">
          Hisobni to'ldirish
        </h1>
        <p className="text-xs text-sec font-medium">
          To'lov usulini tanlang
        </p>
      </div>

      {/* Hamyon Balansi Mini Kartasi */}
      <div className="w-full bg-gradient-to-r from-[#1c388c] to-[#162a6b] rounded-2xl p-3.5 flex items-center justify-between text-white shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
            <Wallet className="w-4 h-4 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] text-blue-200 font-medium">Mavjud balans</span>
            <span className="text-lg font-black tabular-nums">
              {balance.toLocaleString('uz-UZ').replace(/,/g, ' ')} so'm
            </span>
          </div>
        </div>
      </div>

      {/* ─── 2. Qo'llanma Kartasi (TezPIN 1:1) ─── */}
      <button
        type="button"
        onClick={() => {
          tg.haptic.impact('light');
          setShowGuide(true);
        }}
        className="w-full bg-surface-1 border border-line rounded-2xl p-4 flex items-center justify-between hover:bg-surface-2 transition-colors cursor-pointer text-left shadow-xs"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-surface-2 flex items-center justify-center text-blue-400">
            <BookOpen className="w-5 h-5" />
          </div>
          <span className="text-sm font-extrabold text-main">Qo'llanma</span>
        </div>

        <span className="text-[11px] font-bold text-[#4f80ff] tracking-wider uppercase">
          TELEGRA.PH
        </span>
      </button>

      {/* ─── 3. To'lov Usullari Ro'yxati (TezPIN 1:1) ─── */}
      <div className="flex flex-col gap-2.5">
        {PAYMENT_METHODS.map((method) => (
          <button
            key={method.id}
            type="button"
            onClick={() => handleSelectMethod(method)}
            className="w-full bg-surface-1 border border-line rounded-2xl p-3.5 flex items-center justify-between hover:bg-surface-2 active:scale-98 transition-all cursor-pointer text-left shadow-xs"
          >
            <div className="flex items-center gap-3.5 flex-1 min-w-0">
              {/* Logo container */}
              <div className="w-10 h-10 rounded-xl bg-surface-2 overflow-hidden flex items-center justify-center shrink-0 border border-line/60">
                <img
                  src={method.icon}
                  alt={method.name}
                  className="w-full h-full object-contain p-1"
                />
              </div>

              {/* Title & optional banks row */}
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-extrabold text-main uppercase tracking-tight">
                  {method.name}
                </span>
                {method.hasBanksRow && (
                  <div className="mt-1 h-3.5 flex items-center overflow-hidden">
                    <img
                      src="/payments/banks.png"
                      alt="Banklar"
                      className="h-full object-contain"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Currency pill badge & Chevron */}
            <div className="flex items-center gap-2 shrink-0">
              <span className="bg-[#1a2b54] text-[#4f80ff] text-[10px] font-bold px-2 py-0.5 rounded-md">
                {method.currency}
              </span>
              <ChevronRight className="w-4 h-4 text-sec" />
            </div>
          </button>
        ))}
      </div>

      {/* ─── 4. To'lov Wizard BottomSheet ─── */}
      <BottomSheet
        isOpen={selectedMethod !== null}
        onClose={() => {
          stopPolling();
          setSelectedMethod(null);
          setStep('amount');
        }}
        title={`${selectedMethod?.name || 'To\'lov'} orqali to'ldirish`}
      >
        <div className="flex flex-col gap-4 p-2">
          {step === 'amount' && (
            <div className="flex flex-col gap-3">
              <label className="text-xs font-bold text-main">To'ldirish summasi</label>

              {/* Input field */}
              <div className="relative">
                <input
                  type="text"
                  value={customAmountStr}
                  onChange={(e) => handleAmountChange(e.target.value)}
                  placeholder="50 000"
                  className="w-full bg-surface-2 border border-line rounded-xl px-4 py-3 text-lg font-black text-main outline-none focus:border-accent tabular-nums"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-sec">
                  {selectedMethod?.currency}
                </span>
              </div>

              {/* Presets */}
              <div className="grid grid-cols-3 gap-2">
                {PRESET_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleSelectPreset(amt)}
                    className={`py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                      selectedAmount === amt
                        ? 'bg-[#2563eb] text-white border-[#2563eb] shadow-sm'
                        : 'bg-surface-2 border-line text-main'
                    }`}
                  >
                    +{formatUzSum(amt)}
                  </button>
                ))}
              </div>

              <Button
                fullWidth
                size="lg"
                variant="primary"
                loading={isSubmitting}
                onClick={handleProceedToDetails}
                className="mt-2"
              >
                Davom etish · {formatUzSum(selectedAmount)}
              </Button>
            </div>
          )}

          {step === 'details' && (
            <div className="flex flex-col gap-3">
              <div className="p-3.5 bg-surface-2 border border-line rounded-2xl flex flex-col gap-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-sec">To'lov usuli:</span>
                  <span className="font-bold text-main">{selectedMethod?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sec">Summa:</span>
                  <span className="font-black text-accent tabular-nums">{formatUzSum(selectedAmount)}</span>
                </div>
              </div>

              {/* Card / Rekvizitlar */}
              <div className="p-3.5 bg-surface-2 border border-line rounded-2xl flex flex-col gap-2">
                <span className="text-[11px] text-sec font-semibold">Karta raqami:</span>
                <div className="flex items-center justify-between">
                  <span className="text-base font-black text-main tracking-wider font-mono">
                    {sessionCardNumber
                      ? sessionCardNumber.replace(/(\d{4})(?=\d)/g, '$1 ')
                      : "Rekvizitlar belgilanmagan"}
                  </span>
                  {sessionCardNumber && (
                    <button
                      type="button"
                      onClick={() => handleCopyCard(sessionCardNumber)}
                      className="p-1.5 bg-surface-1 border border-line rounded-lg text-sec hover:text-main cursor-pointer"
                      aria-label="Nusxalash"
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                  )}
                </div>
                <span className="text-[11px] text-sec">
                  Qabul qiluvchi: {sessionCardHolder || 'FASTPAY'}
                </span>
              </div>

              <p className="text-[11px] text-sec leading-relaxed">
                Yuqoridagi karta raqamiga <strong>{formatUzSum(selectedAmount)}</strong> o'tkazing va to'lov tugallangach, "To'lov qildim" tugmasini bosing.
              </p>

              <Button
                fullWidth
                size="lg"
                variant="primary"
                onClick={handleConfirmTopup}
                className="mt-1"
              >
                To'lov qildim (Tasdiqlash)
              </Button>
            </div>
          )}

          {step === 'checking' && (
            <div className="flex flex-col items-center text-center p-4 gap-4">
              <div className="w-14 h-14 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center">
                <Clock className="w-8 h-8 animate-spin" />
              </div>

              <div>
                <h3 className="text-base font-black text-main">To'lov tekshirilmoqda</h3>
                <p className="text-xs text-sec mt-1 max-w-xs">
                  Sizning to'lovingiz bank va operator orqali tekshirilmoqda. Odatda 1–3 daqiqa vaqt oladi.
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
                    setSelectedMethod(null);
                  }}
                >
                  Orqa fonda qoldirish
                </Button>
              </div>
            </div>
          )}

          {step === 'success' && (
            <div className="flex flex-col items-center text-center p-3 gap-3">
              <div className="w-14 h-14 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-base font-black text-main">To'lov muvaffaqiyatli qabul qilindi!</h3>
              <p className="text-xs text-sec">
                Hisobingizga <strong>{formatUzSum(selectedAmount)}</strong> qo'shildi.
              </p>
              <Button
                fullWidth
                variant="primary"
                onClick={() => {
                  stopPolling();
                  setSelectedMethod(null);
                  if (returnTo) navigate(returnTo);
                  else navigate('/');
                }}
              >
                {returnTo ? "Xaridga qaytish" : "Asosiy sahifaga"}
              </Button>
            </div>
          )}
        </div>
      </BottomSheet>

      {/* Guide BottomSheet */}
      <BottomSheet
        isOpen={showGuide}
        onClose={() => setShowGuide(false)}
        title="Hisobni to'ldirish qo'llanmasi"
      >
        <div className="p-3 flex flex-col gap-3 text-xs text-sec leading-relaxed">
          <p>
            1. O'zingizga qulay to'lov usulini tanlang (UzQR, Payme, Click yoki Paynet).<br />
            2. To'ldirmoqchi bo'lgan summani kiriting.<br />
            3. Ko'rsatilgan karta yoki QR kod orqali to'lovni amalga oshiring.<br />
            4. Balansingiz bank va operator tekshiruvidan so'ng yangilanadi!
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
