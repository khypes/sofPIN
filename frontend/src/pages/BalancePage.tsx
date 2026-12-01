import { SUPPORT_URL } from '../lib/links';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Headphones,
  ImagePlus,
  RefreshCw,
  ShieldCheck,
  Wallet,
  Zap,
} from 'lucide-react';
import { useToast } from '../ui';
import { tg } from '../lib/telegram';
import api from '../api';

const PRESETS = [10000, 25000, 50000, 100000, 250000, 500000];
const MIN_AMOUNT = 10000;
const MAX_AMOUNT = 10000000;
const PENDING_KEY = 'fp_pending_topup';
const POLL_MS = 4000;
const POLL_MAX_MS = 20 * 60 * 1000;

type Step = 'form' | 'pay' | 'receipt' | 'checking' | 'success' | 'rejected';

interface Method {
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

const fmt = (n: number) => Math.round(n).toLocaleString('ru-RU').replace(/ /g, ' ');

const readPending = (): { id: string; amount: number } | null => {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
const writePending = (v: { id: string; amount: number } | null) => {
  try {
    if (v) localStorage.setItem(PENDING_KEY, JSON.stringify(v));
    else localStorage.removeItem(PENDING_KEY);
  } catch {
    /* ignore */
  }
};

/** Chek rasmini siqadi: eng uzun tomon 1400px, JPEG, ~450 KB gacha */
const compressImage = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error("Faqat rasm yuboring (skrinshot yoki foto)"));
    if (file.size > 15 * 1024 * 1024) return reject(new Error('Rasm juda katta (15 MB dan oshmasin)'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let maxSide = 1400;
      let quality = 0.82;
      for (let i = 0; i < 6; i++) {
        const k = Math.min(1, maxSide / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k));
        c.height = Math.max(1, Math.round(img.height * k));
        const ctx = c.getContext('2d');
        if (!ctx) return reject(new Error('Rasmni qayta ishlab bo\'lmadi'));
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const out = c.toDataURL('image/jpeg', quality);
        if (out.length * 0.75 <= 450 * 1024) return resolve(out);
        maxSide = Math.round(maxSide * 0.8);
        quality = Math.max(0.6, quality - 0.06);
      }
      reject(new Error('Rasm hajmini kamaytirib bo\'lmadi'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Rasmni o\'qib bo\'lmadi'));
    };
    img.src = url;
  });

const card = {
  background: 'var(--surface-1)',
  border: '1px solid var(--border)',
} as const;

export const BalancePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const returnTo = searchParams.get('returnTo');

  const [balance, setBalance] = useState<number | null>(null);
  const [amountStr, setAmountStr] = useState('50000');
  const [methods, setMethods] = useState<Method[] | null>(null);
  const [methodId, setMethodId] = useState('UZCARD_HUMO');
  const [step, setStep] = useState<Step>('form');
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState<'card' | 'amount' | null>(null);
  const [sessionAmount, setSessionAmount] = useState(0);
  const [timedOut, setTimedOut] = useState(false);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const sessionIdRef = useRef<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef(0);
  const idemRef = useRef<{ key: string; amount: number } | null>(null);

  const amount = Number(amountStr) || 0;
  const amountError =
    amountStr === ''
      ? null
      : amount < MIN_AMOUNT
        ? `Minimal summa ${fmt(MIN_AMOUNT)} so'm`
        : amount > MAX_AMOUNT
          ? `Maksimal summa ${fmt(MAX_AMOUNT)} so'm`
          : null;
  const amountOk = amount >= MIN_AMOUNT && amount <= MAX_AMOUNT;

  const method = methods?.find((m) => m.id === methodId) || null;
  const hasEnabledMethod = !!methods?.some((m) => m.enabled);

  const fetchBalance = useCallback(async () => {
    try {
      const res = await api.get('/wallet/balance');
      if (res.data?.balance !== undefined) setBalance(Number(res.data.balance));
    } catch {
      /* balans ko'rsatilmaydi */
    }
  }, []);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const poll = useCallback(
    async (sessionId: string) => {
      try {
        const res = await api.get(`/wallet/topup/session/${sessionId}`);
        const st = res.data?.status;
        if (st === 'APPROVED' || st === 'COMPLETED') {
          stopPolling();
          writePending(null);
          await fetchBalance();
          setStep('success');
          tg.haptic.notification('success');
        } else if (st === 'REJECTED' || st === 'CANCELLED') {
          stopPolling();
          writePending(null);
          setRejectReason(res.data?.rejectionReason || '');
          setStep('rejected');
          tg.haptic.notification('error');
        } else if (Date.now() - startedAtRef.current > POLL_MAX_MS) {
          stopPolling();
          setTimedOut(true);
        }
      } catch {
        /* tarmoq xatosi: keyingi urinishda qayta */
      }
    },
    [fetchBalance, stopPolling],
  );

  const startPolling = useCallback(
    (sessionId: string) => {
      stopPolling();
      startedAtRef.current = Date.now();
      setTimedOut(false);
      pollRef.current = setInterval(() => poll(sessionId), POLL_MS);
    },
    [poll, stopPolling],
  );

  // Boshlang'ich yuklash + kutilayotgan to'lovni tiklash
  useEffect(() => {
    fetchBalance();
    api
      .get('/wallet/payment-methods')
      .then((res) => {
        const list: Method[] = Array.isArray(res.data) ? res.data : [];
        setMethods(list);
        const first = list.find((m) => m.enabled);
        if (first) setMethodId(first.id);
      })
      .catch(() => setMethods([]));

    const pending = readPending();
    if (pending) {
      api
        .get(`/wallet/topup/session/${pending.id}`)
        .then((res) => {
          const st = res.data?.status;
          if (st === 'PENDING') {
            setSessionAmount(pending.amount);
            sessionIdRef.current = pending.id;
            if (res.data?.hasReceipt) {
              setStep('checking');
              startPolling(pending.id);
            } else {
              setStep('receipt');
            }
          } else {
            writePending(null);
            if (st === 'APPROVED') setStep('success');
            else if (st === 'REJECTED') {
              setRejectReason(res.data?.rejectionReason || '');
              setStep('rejected');
            }
          }
        })
        .catch(() => writePending(null));
    }
    return stopPolling;
  }, [fetchBalance, startPolling, stopPolling]);

  const copy = (text: string, what: 'card' | 'amount') => {
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopied(what);
        tg.haptic.notification('success');
        setTimeout(() => setCopied(null), 1800);
      })
      .catch(() => toast("Nusxalab bo'lmadi", 'error'));
  };

  const goPay = () => {
    if (!amountOk || !method?.enabled) return;
    tg.haptic.impact('light');
    // Bir xil summa uchun bir xil kalit: qayta bosilsa ikkita so'rov yaratilmaydi
    if (!idemRef.current || idemRef.current.amount !== amount) {
      idemRef.current = {
        key: `top_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        amount,
      };
    }
    setStep('pay');
  };

  const confirmPaid = async () => {
    if (!idemRef.current || !method) return;
    setSubmitting(true);
    tg.haptic.impact('heavy');
    try {
      const res = await api.post('/wallet/topup/session', {
        amount,
        method: method.id,
        idempotencyKey: idemRef.current.key,
      });
      const id = res.data?.sessionId as string | undefined;
      if (!id) throw new Error('no-session');
      writePending({ id, amount });
      sessionIdRef.current = id;
      setSessionAmount(amount);
      if (res.data?.hasReceipt) {
        setStep('checking');
        startPolling(id);
      } else {
        setStep('receipt');
      }
    } catch (e: any) {
      // Soxta muvaffaqiyat YO'Q: server rad etsa, foydalanuvchi buni ko'radi
      const msg = e?.response?.data?.message;
      toast(Array.isArray(msg) ? msg.join(', ') : msg || "So'rov yuborilmadi. Internetni tekshirib, qayta urinib ko'ring", 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const pickReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      setReceipt(await compressImage(f));
    } catch (err: any) {
      toast(err?.message || "Rasmni o'qib bo'lmadi", 'error');
    }
  };

  const sendReceipt = async () => {
    const id = sessionIdRef.current;
    if (!id || !receipt) return;
    setReceiptBusy(true);
    tg.haptic.impact('heavy');
    try {
      await api.post(`/wallet/topup/session/${id}/receipt`, { image: receipt });
      setReceipt(null);
      setStep('checking');
      startPolling(id);
    } catch (e: any) {
      const msg = e?.response?.data?.message;
      const text = Array.isArray(msg) ? msg.join(', ') : msg;
      if (typeof text === 'string' && text.includes('allaqachon yuborilgan')) {
        setStep('checking');
        startPolling(id);
        return;
      }
      toast(text || "Chek yuborilmadi. Internetni tekshirib, qayta urinib ko'ring", 'error');
    } finally {
      setReceiptBusy(false);
    }
  };

  const resetForm = () => {
    stopPolling();
    writePending(null);
    idemRef.current = null;
    sessionIdRef.current = null;
    setReceipt(null);
    setRejectReason('');
    setStep('form');
  };

  const openSupport = () => {
    const url = SUPPORT_URL;
    if (window.Telegram?.WebApp?.openTelegramLink) window.Telegram.WebApp.openTelegramLink(url);
    else window.open(url, '_blank');
  };

  const finish = () => {
    if (returnTo) navigate(returnTo);
    else navigate('/');
  };

  /* ───────── UI bo'laklari ───────── */
  const BalanceHero = (
    <div
      className="relative overflow-hidden rounded-3xl p-5 text-white"
      style={{
        background: 'linear-gradient(135deg, #2347c8 0%, #5b3df0 62%, #8a4dff 100%)',
        boxShadow: '0 14px 36px rgba(59,80,240,0.32)',
      }}
    >
      <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full" style={{ background: 'rgba(255,255,255,0.10)' }} />
      <div className="absolute -bottom-14 left-6 h-32 w-32 rounded-full" style={{ background: 'rgba(255,255,255,0.07)' }} />
      <div className="relative flex items-center justify-between">
        <div className="flex items-center gap-2 text-[12px] font-semibold opacity-85">
          <Wallet className="h-4 w-4" /> Mavjud balans
        </div>
        <span className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold" style={{ background: 'rgba(255,255,255,0.16)' }}>
          <ShieldCheck className="h-3.5 w-3.5" /> Xavfsiz
        </span>
      </div>
      <div className="relative mt-3 text-[32px] font-black leading-none tracking-tight tabular-nums">
        {balance === null ? '—' : fmt(balance)} <span className="text-[16px] font-bold opacity-80">so'm</span>
      </div>
    </div>
  );

  const Header = (
    <div className="flex items-center gap-2.5">
      {step !== 'form' && step !== 'checking' && step !== 'success' && step !== 'receipt' && (
        <button
          type="button"
          onClick={() => (step === 'pay' ? setStep('form') : resetForm())}
          className="flex h-9 w-9 items-center justify-center rounded-full"
          style={card}
          aria-label="Orqaga"
        >
          <ArrowLeft className="h-4 w-4" style={{ color: 'var(--text)' }} />
        </button>
      )}
      <div>
        <h1 className="text-[20px] font-black leading-tight" style={{ color: 'var(--text)' }}>
          Hisobni to'ldirish
        </h1>
        <p className="text-[12px] font-medium" style={{ color: 'var(--text-secondary)' }}>
          Karta orqali tez va xavfsiz
        </p>
      </div>
    </div>
  );

  /* ───────── 1. Forma ───────── */
  const FormStep = (
    <>
      <section className="rounded-3xl p-4" style={card}>
        <h2 className="mb-3 text-[13px] font-extrabold uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>
          Summani tanlang
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {PRESETS.map((p) => {
            const on = amount === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => {
                  tg.haptic.impact('light');
                  setAmountStr(String(p));
                }}
                className="rounded-2xl py-3 text-[13.5px] font-extrabold tabular-nums transition-transform active:scale-95"
                style={{
                  background: on ? 'var(--accent)' : 'var(--surface-2)',
                  color: on ? 'var(--accent-text)' : 'var(--text)',
                  border: `1px solid ${on ? 'var(--accent)' : 'var(--border)'}`,
                }}
              >
                {fmt(p)}
              </button>
            );
          })}
        </div>

        <div
          className="mt-3 flex items-center gap-2 rounded-2xl px-4"
          style={{
            background: 'var(--surface-2)',
            border: `1px solid ${amountError ? 'var(--danger)' : 'var(--border)'}`,
          }}
        >
          <input
            value={amountStr ? fmt(Number(amountStr)) : ''}
            onChange={(e) => setAmountStr(e.target.value.replace(/\D/g, '').slice(0, 8))}
            inputMode="numeric"
            placeholder="Boshqa summa"
            className="h-12 w-full bg-transparent text-[16px] font-bold tabular-nums outline-none"
            style={{ color: 'var(--text)' }}
            aria-label="Summa"
          />
          <span className="text-[13px] font-bold" style={{ color: 'var(--text-secondary)' }}>
            so'm
          </span>
        </div>
        {amountError && (
          <p className="mt-2 flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: 'var(--danger)' }}>
            <AlertCircle className="h-3.5 w-3.5" /> {amountError}
          </p>
        )}
      </section>

      <section className="rounded-3xl p-4" style={card}>
        <h2 className="mb-3 text-[13px] font-extrabold uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>
          To'lov usuli
        </h2>
        {methods === null ? (
          <div className="h-16 animate-pulse rounded-2xl" style={{ background: 'var(--surface-2)' }} />
        ) : methods.length === 0 || !hasEnabledMethod ? (
          <div className="rounded-2xl p-4 text-[13px] leading-relaxed" style={{ background: 'var(--warn-soft)', color: 'var(--warn)' }}>
            Hozircha to'lov qabul qilish yoqilmagan. Iltimos, qo'llab-quvvatlashga murojaat qiling.
          </div>
        ) : null}
        <div className="flex flex-col gap-2">
          {(methods || []).map((m) => {
            const on = m.id === methodId && m.enabled;
            return (
              <button
                key={m.id}
                type="button"
                disabled={!m.enabled}
                onClick={() => {
                  tg.haptic.impact('light');
                  setMethodId(m.id);
                }}
                className="flex items-center gap-3 rounded-2xl p-3 text-left transition-transform active:scale-[0.99]"
                style={{
                  background: on ? 'var(--accent-soft)' : 'var(--surface-2)',
                  border: `1.5px solid ${on ? 'var(--accent)' : 'var(--border)'}`,
                  opacity: m.enabled ? 1 : 0.5,
                }}
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={{ background: 'var(--surface-1)' }}>
                  <CreditCard className="h-5 w-5" style={{ color: on ? 'var(--accent)' : 'var(--text-secondary)' }} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-extrabold" style={{ color: 'var(--text)' }}>
                      {m.label}
                    </span>
                    {m.recommended && m.enabled && (
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-extrabold" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                        Tavsiya
                      </span>
                    )}
                    {!m.enabled && (
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-extrabold" style={{ background: 'var(--surface-1)', color: 'var(--text-secondary)' }}>
                        Tez orada
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11.5px]" style={{ color: 'var(--text-secondary)' }}>
                    <span className="flex items-center gap-1">
                      <Zap className="h-3 w-3" /> {m.time}
                    </span>
                    <span>•</span>
                    <span>{m.fee}</span>
                  </div>
                </div>
                {on && <CheckCircle2 className="h-5 w-5 shrink-0" style={{ color: 'var(--accent)' }} />}
              </button>
            );
          })}
        </div>
      </section>

      <button
        type="button"
        onClick={goPay}
        disabled={!amountOk || !method?.enabled}
        className="h-14 w-full rounded-2xl text-[15px] font-black transition-transform active:scale-[0.98] disabled:opacity-40"
        style={{ background: 'var(--accent)', color: 'var(--accent-text)', boxShadow: '0 10px 24px rgba(37,99,235,0.35)' }}
      >
        {amountOk ? `Davom etish • ${fmt(amount)} so'm` : 'Summani kiriting'}
      </button>
    </>
  );

  /* ───────── 2. To'lov rekvizitlari ───────── */
  const PayStep = (
    <>
      <div
        className="relative overflow-hidden rounded-3xl p-5 text-white"
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 55%, #4338ca 100%)',
          boxShadow: '0 14px 36px rgba(30,58,138,0.4)',
        }}
      >
        <div className="absolute -right-8 -top-8 h-36 w-36 rounded-full" style={{ background: 'rgba(255,255,255,0.08)' }} />
        <div className="relative flex items-center justify-between text-[12px] font-bold opacity-85">
          <span>{method?.label || 'Karta'}</span>
          <CreditCard className="h-5 w-5" />
        </div>
        <button
          type="button"
          onClick={() => method?.cardNumber && copy(method.cardNumber.replace(/\s+/g, ''), 'card')}
          className="relative mt-5 flex w-full items-center justify-between gap-2 text-left"
          aria-label="Karta raqamini nusxalash"
        >
          <span className="text-[clamp(19px,6vw,24px)] font-bold tracking-[0.08em] tabular-nums" style={{ fontFamily: "'JetBrains Mono', ui-monospace, monospace" }}>
            {method?.cardNumber || '—'}
          </span>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: 'rgba(255,255,255,0.16)' }}>
            {copied === 'card' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </span>
        </button>
        <div className="relative mt-4 text-[11px] opacity-70">Karta egasi</div>
        <div className="relative text-[14px] font-extrabold uppercase tracking-wide">{method?.cardHolder || '—'}</div>
      </div>

      <section className="rounded-3xl p-4" style={card}>
        <div className="text-[12px] font-bold uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>
          O'tkazish summasi
        </div>
        <button
          type="button"
          onClick={() => copy(String(amount), 'amount')}
          className="mt-1 flex w-full items-center justify-between"
          aria-label="Summani nusxalash"
        >
          <span className="text-[28px] font-black tabular-nums" style={{ color: 'var(--text)' }}>
            {fmt(amount)} <span className="text-[15px]" style={{ color: 'var(--text-secondary)' }}>so'm</span>
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: 'var(--surface-2)' }}>
            {copied === 'amount' ? <Check className="h-4 w-4" style={{ color: 'var(--success)' }} /> : <Copy className="h-4 w-4" style={{ color: 'var(--text-secondary)' }} />}
          </span>
        </button>

        <ol className="mt-4 flex flex-col gap-3">
          {[
            'Yuqoridagi kartaga aynan shu summani o\'tkazing',
            'O\'tkazma tugagach, "To\'lov qildim" tugmasini bosing',
            'To\'lov chekini (skrinshot) yuboring — admin tekshirib, balansingizni to\'ldiradi',
          ].map((t, i) => (
            <li key={i} className="flex items-start gap-3 text-[13px] leading-snug" style={{ color: 'var(--text)' }}>
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-black" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                {i + 1}
              </span>
              <span className="pt-0.5">{t}</span>
            </li>
          ))}
        </ol>

        <div className="mt-4 flex gap-2 rounded-2xl p-3 text-[12px] leading-relaxed" style={{ background: 'var(--warn-soft)', color: 'var(--warn)' }}>
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Aynan ko'rsatilgan summani o'tkazing. Boshqa summa yoki soxta chek yuborilsa, so'rov rad etiladi.</span>
        </div>
      </section>

      <button
        type="button"
        onClick={confirmPaid}
        disabled={submitting}
        className="h-14 w-full rounded-2xl text-[15px] font-black transition-transform active:scale-[0.98] disabled:opacity-60"
        style={{ background: 'var(--success)', color: '#04251a', boxShadow: '0 10px 24px rgba(16,185,129,0.3)' }}
      >
        {submitting ? 'Yuborilmoqda...' : "To'lov qildim"}
      </button>
    </>
  );

  /* ───────── 2b. Chek yuborish ───────── */
  const ReceiptStep = (
    <section className="rounded-3xl p-5" style={card}>
      <h2 className="text-[17px] font-black" style={{ color: 'var(--text)' }}>
        To'lov chekini yuboring
      </h2>
      <p className="mt-1 text-[12.5px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        <b style={{ color: 'var(--text)' }}>{fmt(sessionAmount)} so'm</b> o'tkazmangizning skrinshoti yoki cheki. Summa, vaqt va karta
        oxirgi raqamlari ko'rinib tursin.
      </p>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickReceipt} />
      {receipt ? (
        <div className="mt-4">
          <img src={receipt} alt="Chek" className="mx-auto max-h-80 rounded-2xl object-contain" style={{ border: '1px solid var(--border)' }} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-2xl text-[13px] font-extrabold"
            style={{ background: 'var(--surface-2)', color: 'var(--text)', border: '1px solid var(--border)' }}
          >
            <RefreshCw className="h-4 w-4" /> Boshqa rasm tanlash
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="mt-4 flex h-40 w-full flex-col items-center justify-center gap-2 rounded-2xl text-[13px] font-bold"
          style={{ border: '2px dashed var(--border)', color: 'var(--text-secondary)', background: 'var(--surface-2)' }}
        >
          <ImagePlus className="h-8 w-8" style={{ color: 'var(--accent)' }} />
          Chek rasmini tanlang
        </button>
      )}
      <button
        type="button"
        onClick={sendReceipt}
        disabled={!receipt || receiptBusy}
        className="mt-4 h-14 w-full rounded-2xl text-[15px] font-black transition-transform active:scale-[0.98] disabled:opacity-50"
        style={{ background: 'var(--success)', color: '#04251a' }}
      >
        {receiptBusy ? 'Yuborilmoqda...' : 'Chekni yuborish'}
      </button>
      <p className="mt-3 text-center text-[11px]" style={{ color: 'var(--text-tertiary)' }}>
        Chek faqat adminga ko'rinadi. Sahifani yopsangiz ham so'rov saqlanadi.
      </p>
    </section>
  );

  /* ───────── 3. Tekshirilmoqda ───────── */
  const CheckingStep = (
    <section className="flex flex-col items-center rounded-3xl p-6 text-center" style={card}>
      <div className="relative mb-4 flex h-20 w-20 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full" style={{ background: 'var(--accent-soft)' }} />
        <span className="relative flex h-20 w-20 items-center justify-center rounded-full" style={{ background: 'var(--accent-soft)' }}>
          <Clock className="h-9 w-9" style={{ color: 'var(--accent)' }} />
        </span>
      </div>
      <h2 className="text-[19px] font-black" style={{ color: 'var(--text)' }}>
        To'lov tekshirilmoqda
      </h2>
      <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        <b style={{ color: 'var(--text)' }}>{fmt(sessionAmount)} so'm</b> uchun so'rovingiz qabul qilindi. Admin chekni tekshiradi va
        balansingiz to'ldiriladi. Odatda 1–5 daqiqa.
      </p>
      {timedOut && (
        <p className="mt-3 rounded-xl p-3 text-[12px]" style={{ background: 'var(--warn-soft)', color: 'var(--warn)' }}>
          Tasdiqlanish kutilganidan uzoq cho'zildi. Qo'llab-quvvatlashga yozing, to'lov chekini yuboring.
        </p>
      )}
      <div className="mt-5 flex w-full flex-col gap-2">
        <button type="button" onClick={finish} className="h-12 rounded-2xl text-[14px] font-extrabold" style={{ background: 'var(--surface-2)', color: 'var(--text)', border: '1px solid var(--border)' }}>
          Asosiy sahifaga
        </button>
        <button type="button" onClick={openSupport} className="flex h-12 items-center justify-center gap-2 rounded-2xl text-[14px] font-extrabold" style={{ color: 'var(--accent)' }}>
          <Headphones className="h-4 w-4" /> Qo'llab-quvvatlash
        </button>
      </div>
      <p className="mt-3 text-[11px]" style={{ color: 'var(--text-tertiary)' }}>
        Sahifani yopsangiz ham so'rov saqlanadi.
      </p>
    </section>
  );

  /* ───────── 4. Muvaffaqiyat ───────── */
  const SuccessStep = (
    <section className="flex flex-col items-center rounded-3xl p-6 text-center" style={card}>
      <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full" style={{ background: 'var(--success-soft)' }}>
        <CheckCircle2 className="h-10 w-10" style={{ color: 'var(--success)' }} />
      </div>
      <h2 className="text-[20px] font-black" style={{ color: 'var(--text)' }}>
        Balans to'ldirildi
      </h2>
      <p className="mt-1.5 text-[13px]" style={{ color: 'var(--text-secondary)' }}>
        Hisobingizga mablag' tushdi. Endi xarid qilishingiz mumkin.
      </p>
      <button type="button" onClick={finish} className="mt-5 h-13 w-full rounded-2xl py-4 text-[15px] font-black" style={{ background: 'var(--accent)', color: 'var(--accent-text)' }}>
        {returnTo ? 'Xaridga qaytish' : 'Asosiy sahifaga'}
      </button>
    </section>
  );

  /* ───────── 5. Rad etildi ───────── */
  const RejectedStep = (
    <section className="flex flex-col items-center rounded-3xl p-6 text-center" style={card}>
      <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full" style={{ background: 'var(--danger-soft)' }}>
        <AlertCircle className="h-10 w-10" style={{ color: 'var(--danger)' }} />
      </div>
      <h2 className="text-[19px] font-black" style={{ color: 'var(--text)' }}>
        To'lov tasdiqlanmadi
      </h2>
      <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        {rejectReason ? <>Sabab: <b style={{ color: 'var(--text)' }}>{rejectReason}</b>. </> : null}Pul o'tkazgan bo'lsangiz, qo'llab-quvvatlashga chek bilan yozing.
      </p>
      <div className="mt-5 flex w-full flex-col gap-2">
        <button type="button" onClick={resetForm} className="h-12 rounded-2xl text-[14px] font-extrabold" style={{ background: 'var(--accent)', color: 'var(--accent-text)' }}>
          Qayta urinish
        </button>
        <button type="button" onClick={openSupport} className="flex h-12 items-center justify-center gap-2 rounded-2xl text-[14px] font-extrabold" style={{ color: 'var(--accent)' }}>
          <Headphones className="h-4 w-4" /> Qo'llab-quvvatlash
        </button>
      </div>
    </section>
  );

  return (
    <div className="flex flex-col gap-4 px-3.5 pb-24 pt-4 font-sans select-none">
      {Header}
      {BalanceHero}
      {step === 'form' && FormStep}
      {step === 'pay' && PayStep}
      {step === 'receipt' && ReceiptStep}
      {step === 'checking' && CheckingStep}
      {step === 'success' && SuccessStep}
      {step === 'rejected' && RejectedStep}
    </div>
  );
};

export default BalancePage;
