import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  AlertCircle,
  Clock,
  Copy,
  Check,
  ShieldCheck,
  Receipt,
  RotateCcw,
} from 'lucide-react';
import { Button, Card, useToast } from '../ui';
import { formatUzSum } from '../lib/utils';
import { tg } from '../lib/telegram';
import api from '../api';

interface OrderDetails {
  id: string;
  orderNumber: string;
  gameTitle: string;
  packageName: string;
  playerId: string;
  playerNickname?: string;
  totalAmount: number;
  status: 'COMPLETED' | 'ADMIN_REVIEW' | 'ESCROW_HELD' | 'PROCESSING' | 'PENDING_PAYMENT' | 'BUYER_CONFIRMED' | 'REFUNDED' | 'CANCELLED' | 'REJECTED' | 'DISPUTED' | 'FAILED' | string;
  createdAt: string;
}

export const OrderResultPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { success: toastSuccess } = useToast();

  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  // Load order details
  const fetchOrder = useCallback(async (isPolling = false) => {
    if (!id) {
      setError("Buyurtma identifikatori ko'rsatilmadi");
      setLoading(false);
      return;
    }

    try {
      if (!isPolling) setLoading(true);
      const res = await api.get(`/orders/${id}/status`);
      if (res.data) {
        setOrder(res.data);
        setError(null);
      } else {
        setError('Buyurtma topilmadi');
      }
    } catch (err: any) {
      if (!isPolling) {
        const msg = err.response?.data?.message || 'Buyurtma ma\'lumotlarini yuklab bo\'lmadi';
        setError(msg);
      }
    } finally {
      if (!isPolling) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchOrder();
    tg.haptic.notification('success');
  }, [fetchOrder]);

  // Polling for pending review/processing orders
  useEffect(() => {
    if (!order) return;
    const isPending = ['ADMIN_REVIEW', 'ESCROW_HELD', 'PROCESSING', 'PENDING_PAYMENT'].includes(order.status);
    if (!isPending) return;

    const timer = setInterval(() => {
      fetchOrder(true);
    }, 5000);

    return () => clearInterval(timer);
  }, [order, fetchOrder]);

  const handleCopyOrderNum = (num: string) => {
    navigator.clipboard.writeText(num).catch(() => {});
    setCopied(true);
    tg.haptic.notification('success');
    toastSuccess('Buyurtma raqami nusxalandi');
    setTimeout(() => setCopied(false), 2000);
  };

  const isCompleted = order?.status === 'COMPLETED' || order?.status === 'BUYER_CONFIRMED';
  const isRefunded = ['REFUNDED', 'CANCELLED', 'REJECTED', 'DISPUTED', 'FAILED'].includes(order?.status || '');
  const isReview = ['ADMIN_REVIEW', 'ESCROW_HELD', 'PROCESSING', 'PENDING_PAYMENT'].includes(order?.status || '');

  if (loading) {
    return (
      <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)] flex flex-col items-center justify-center p-6 gap-3">
        <div className="w-10 h-10 border-3 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-[var(--color-text-2)] font-medium">Buyurtma holati tekshirilmoqda...</p>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)] flex flex-col items-center justify-center p-6 text-center gap-4">
        <div className="w-16 h-16 rounded-full bg-[var(--danger)]/15 border-2 border-[var(--danger)] flex items-center justify-center text-[var(--danger)]">
          <AlertCircle className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-[var(--text)]">Buyurtma topilmadi</h2>
          <p className="text-xs text-[var(--color-text-2)] mt-1 max-w-xs">
            {error || 'Buyurtma mavjud emas yoki unga kirish uchun ruxsat berilmagan.'}
          </p>
        </div>
        <div className="flex gap-2 w-full max-w-xs mt-2">
          <Button variant="secondary" className="flex-1" onClick={() => fetchOrder()}>
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Qayta urinish
          </Button>
          <Button variant="primary" className="flex-1" onClick={() => navigate('/history')}>
            Buyurtmalarim
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)] pb-20" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
      {/* Header */}
      <div className="sticky top-0 z-20 bg-[var(--bg)]/90 backdrop-blur-md px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
        <h1 className="text-base font-bold flex items-center gap-2">
          <Receipt className="w-4 h-4 text-[var(--accent)]" />
          Buyurtma holati
        </h1>
        <button
          onClick={() => navigate('/')}
          className="text-xs font-semibold text-[var(--accent)] p-1 cursor-pointer"
        >
          Bosh sahifa
        </button>
      </div>

      <div className="px-4 pt-6 flex flex-col gap-5 max-w-md mx-auto">
        {/* Status Hero Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col items-center text-center gap-3 pt-2"
        >
          {isCompleted && (
            <>
              <div className="relative">
                <div className="w-20 h-20 rounded-full bg-[var(--success)]/15 border-2 border-[var(--success)] flex items-center justify-center text-[var(--success)] shadow-lg shadow-[var(--success)]/10">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <div className="absolute -bottom-1 -right-1 bg-[var(--accent)] text-white p-1 rounded-full text-xs">
                  ⚡
                </div>
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--success)] bg-[var(--success)]/10 px-2.5 py-0.5 rounded-[var(--radius-pill)]">
                  Muvaffaqiyatli yetkazildi
                </span>
                <h2 className="text-2xl font-black text-[var(--text)] mt-2">
                  Buyurtma bajarildi!
                </h2>
                <p className="text-xs text-[var(--color-text-2)] mt-1 max-w-xs">
                  Mahsulot o'yin profilingizga muvaffaqiyatli tushirildi. O'yinni tekshirishingiz mumkin.
                </p>
              </div>
            </>
          )}

          {isReview && (
            <>
              <div className="relative">
                <div className="w-20 h-20 rounded-full bg-amber-500/15 border-2 border-amber-500 flex items-center justify-center text-amber-500 shadow-lg shadow-amber-500/10">
                  <Clock className="w-10 h-10 animate-pulse" />
                </div>
                <div className="absolute -bottom-1 -right-1 bg-amber-500 text-white p-1 rounded-full text-xs">
                  ⏳
                </div>
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-500 bg-amber-500/10 px-2.5 py-0.5 rounded-[var(--radius-pill)]">
                  Ko'rib chiqilmoqda
                </span>
                <h2 className="text-2xl font-black text-[var(--text)] mt-2">
                  Buyurtma qabul qilindi!
                </h2>
                <p className="text-xs text-[var(--color-text-2)] mt-1 max-w-xs">
                  Buyurtmangiz tizim tomonidan qabul qilindi va mutaxassislar tomonidan tekshirilmoqda. Tez orada hisobingizga tushadi.
                </p>
              </div>
            </>
          )}

          {isRefunded && (
            <>
              <div className="w-20 h-20 rounded-full bg-[var(--danger)]/15 border-2 border-[var(--danger)] flex items-center justify-center text-[var(--danger)]">
                <AlertCircle className="w-10 h-10" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--danger)] bg-[var(--danger)]/10 px-2.5 py-0.5 rounded-[var(--radius-pill)]">
                  Qaytarildi / Bekor qilindi
                </span>
                <h2 className="text-xl font-extrabold text-[var(--text)] mt-2">
                  Buyurtma bajarilmadi
                </h2>
                <p className="text-xs text-[var(--color-text-2)] mt-1 max-w-xs">
                  Xarid amalga oshmadi yoki bekor qilindi. To'langan summa balansingizga qaytarilgan.
                </p>
              </div>
            </>
          )}
        </motion.div>

        {/* Real Delivery Progress Timeline */}
        {!isRefunded && (
          <Card className="p-4 border border-[var(--border)] bg-[var(--surface-1)]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-2)] mb-3 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
              Yetkazish jarayoni
            </h3>

            <div className="flex flex-col gap-3">
              {/* Step 1: To'lov */}
              <div className="flex items-center gap-3">
                <div className="w-6 h-6 rounded-full bg-[var(--success)] text-white flex items-center justify-center text-xs font-bold shrink-0">
                  ✓
                </div>
                <div className="flex-1">
                  <p className="text-xs font-bold text-[var(--text)]">To'lov qabul qilindi</p>
                  <p className="text-[11px] text-[var(--color-text-2)]">FastPAY hamyonidan yechildi</p>
                </div>
                <span className="text-[10px] text-[var(--success)] font-semibold">Tayyor</span>
              </div>

              {/* Step 2: Tekshiruv / Provayder */}
              <div className="flex items-center gap-3">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    isCompleted
                      ? 'bg-[var(--success)] text-white'
                      : 'bg-amber-500 text-white'
                  }`}
                >
                  {isCompleted ? '✓' : '2'}
                </div>
                <div className="flex-1">
                  <p className="text-xs font-bold text-[var(--text)]">
                    {isCompleted ? 'O\'yin provayderiga yetkazildi' : 'Tekshiruv va ijro jarayoni'}
                  </p>
                  <p className="text-[11px] text-[var(--color-text-2)]">
                    {isCompleted ? 'Rasmiy API kanali' : 'Navbatda ko\'rib chiqilmoqda'}
                  </p>
                </div>
                <span
                  className={`text-[10px] font-semibold ${
                    isCompleted ? 'text-[var(--success)]' : 'text-amber-500'
                  }`}
                >
                  {isCompleted ? 'Tayyor' : 'Jarayonda'}
                </span>
              </div>

              {/* Step 3: Akkauntga yetkazildi */}
              <div className="flex items-center gap-3">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    isCompleted
                      ? 'bg-[var(--success)] text-white'
                      : 'bg-[var(--color-surface-2)] text-[var(--color-text-2)]'
                  }`}
                >
                  {isCompleted ? '✓' : '3'}
                </div>
                <div className="flex-1">
                  <p className="text-xs font-bold text-[var(--text)]">Akkauntga yetkazish</p>
                  <p className="text-[11px] text-[var(--color-text-2)]">O'yin hisobini tekshiring</p>
                </div>
                <span
                  className={`text-[10px] font-semibold ${
                    isCompleted ? 'text-[var(--success)]' : 'text-[var(--color-text-2)]'
                  }`}
                >
                  {isCompleted ? 'Tayyor' : 'Kutilmoqda'}
                </span>
              </div>
            </div>
          </Card>
        )}

        {/* Order Details Card */}
        <Card className="p-4 border border-[var(--border)] bg-[var(--surface-1)] flex flex-col gap-3">
          <div className="flex justify-between items-center pb-2.5 border-b border-[var(--border)]">
            <span className="text-xs text-[var(--color-text-2)]">Buyurtma raqami:</span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-xs font-bold text-[var(--text)]">
                {order.orderNumber}
              </span>
              <button
                onClick={() => handleCopyOrderNum(order.orderNumber)}
                className="text-[var(--accent)] p-0.5 cursor-pointer"
                aria-label="Nusxalash"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="flex justify-between items-center text-xs">
            <span className="text-[var(--color-text-2)]">Mahsulot:</span>
            <span className="font-bold text-[var(--text)]">
              {order.gameTitle} · {order.packageName}
            </span>
          </div>

          <div className="flex justify-between items-center text-xs">
            <span className="text-[var(--color-text-2)]">Player ID / Akkaunt:</span>
            <div className="text-right">
              <span className="font-bold text-[var(--text)] tabular-nums">
                {order.playerId}
              </span>
              {order.playerNickname && (
                <span className="block text-[10px] text-[var(--color-text-2)]">
                  {order.playerNickname}
                </span>
              )}
            </div>
          </div>

          <div className="flex justify-between items-center text-xs pt-2 border-t border-[var(--border)]">
            <span className="text-[var(--color-text-2)]">To'langan summa:</span>
            <span className="text-sm font-black text-[var(--accent)] tabular-nums">
              {formatUzSum(order.totalAmount || 0)}
            </span>
          </div>
        </Card>

        {/* Action Buttons */}
        <div className="flex flex-col gap-2.5 pt-2">
          <Button
            variant="primary"
            size="lg"
            className="w-full h-[52px] font-bold text-base shadow-md shadow-[var(--accent)]/20"
            onClick={() => navigate('/history')}
          >
            Buyurtmalar tarixiga o'tish
          </Button>

          <Button
            variant="ghost"
            size="md"
            className="w-full"
            onClick={() => navigate('/')}
          >
            Bosh sahifaga qaytish
          </Button>
        </div>
      </div>
    </div>
  );
};

export default OrderResultPage;
