import { useLive } from '../../lib/useLive';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, RotateCcw } from 'lucide-react';
import {
  Btn,
  Card,
  ConfirmSheet,
  EmptyState,
  ListSkeleton,
  Pager,
  PageHeader,
  SearchBox,
  Segmented,
  StatusChip,
  errText,
  fmtDate,
  fmtMoney,
  useAdminToast,
} from './ui';
import type { ConfirmState } from './ui';

interface Props {
  adminApi: any;
}

const FILTERS = [
  { value: 'ADMIN_REVIEW', label: 'Kutilmoqda' },
  { value: 'COMPLETED', label: 'Bajarilgan' },
  { value: 'REFUNDED', label: 'Qaytarilgan' },
  { value: '', label: 'Hammasi' },
];

const OPEN = ['ADMIN_REVIEW', 'ESCROW_HELD', 'CREDENTIALS_SENT', 'DISPUTED'];

const AdminOrdersPage: React.FC<Props> = ({ adminApi }) => {
  const toast = useAdminToast();
  const [data, setData] = useState<any>({ orders: [], total: 0, totalPages: 1, counts: {} });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('ADMIN_REVIEW');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async (silent = false) => {
    const my = ++seq.current;
    if (silent !== true) setLoading(true);
    try {
      const params: any = { page, limit: 15 };
      if (status) params.status = status;
      if (debounced) params.search = debounced;
      const res = await adminApi.get('/admin/orders', { params });
      if (my === seq.current) setData(res.data);
    } catch (e) {
      if (my === seq.current) toast(errText(e, "Buyurtmalarni yuklab bo'lmadi"), 'error');
    } finally {
      if (my === seq.current) setLoading(false);
    }
  }, [adminApi, page, status, debounced, toast]);

  useEffect(() => {
    load();
  }, [load]);
  useLive(() => load(true), 10000);

  const act = (o: any, kind: 'fulfill' | 'refund') => {
    setConfirm(
      kind === 'fulfill'
        ? {
            title: 'Yetkazildi deb belgilaysizmi?',
            text: `${o.gameTitle} — ${o.packageName}. Player ID: ${o.playerId || '—'}. Faqat o'yinga haqiqatan yuborib bo'lgach tasdiqlang.`,
            confirmLabel: 'Ha, yetkazildi',
            run: async () => {
              try {
                await adminApi.patch(`/admin/orders/${o.id}/fulfill`);
                toast('Buyurtma bajarildi');
                load();
              } catch (e) {
                toast(errText(e), 'error');
              }
            },
          }
        : {
            title: 'Pulni qaytarasizmi?',
            text: `${fmtMoney(o.totalAmount)} foydalanuvchi balansiga qaytariladi va buyurtma bekor qilinadi. Bu amalni qaytarib bo'lmaydi.`,
            confirmLabel: 'Pulni qaytarish',
            danger: true,
            run: async () => {
              try {
                await adminApi.patch(`/admin/orders/${o.id}/refund`);
                toast('Pul balansga qaytarildi');
                load();
              } catch (e) {
                toast(errText(e), 'error');
              }
            },
          },
    );
  };

  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).then(
      () => {
        setCopied(text);
        setTimeout(() => setCopied(null), 1500);
      },
      () => toast('Nusxalab bo\'lmadi', 'error'),
    );
  };

  const options = FILTERS.map((f) => ({
    ...f,
    count: f.value === 'ADMIN_REVIEW' ? data.counts?.ADMIN_REVIEW || 0 : undefined,
  }));

  return (
    <div>
      <PageHeader title="Buyurtmalar" subtitle={`Jami: ${data.total} ta`} />

      <div style={{ display: 'flex', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
        <SearchBox value={search} onChange={setSearch} placeholder="Raqam, ism, @username yoki Player ID" />
      </div>
      <Segmented
        options={options}
        value={status}
        onChange={(v) => {
          setStatus(v);
          setPage(1);
        }}
      />

      {loading && !data.orders.length ? (
        <ListSkeleton />
      ) : (
        <Card>
          {data.orders.length === 0 ? (
            <EmptyState
              title={status === 'ADMIN_REVIEW' ? 'Kutilayotgan buyurtma yo\'q' : 'Buyurtma topilmadi'}
              text="Yangi buyurtmalar shu yerda paydo bo'ladi"
            />
          ) : (
            <div className="adm-list" style={{ opacity: loading ? 0.6 : 1, transition: 'opacity .15s' }}>
              {data.orders.map((o: any) => (
                <div key={o.id} className="adm-row">
                  <div className="main">
                    <div className="title">
                      {o.gameTitle}
                      <StatusChip status={o.status} />
                    </div>
                    <div className="meta">
                      <span style={{ color: 'var(--text)', fontWeight: 700 }}>{o.packageName}</span>
                      <span>#{o.orderNumber}</span>
                      <span>{fmtDate(o.createdAt)}</span>
                    </div>
                    <div className="meta" style={{ marginTop: 8, alignItems: 'center' }}>
                      <span>
                        {o.buyer?.firstName || 'Noma\'lum'} • @{o.buyer?.username || o.buyer?.telegramId}
                      </span>
                      {o.playerId && (
                        <button
                          type="button"
                          className="adm-mono"
                          onClick={() => copy(o.playerId)}
                          style={{ border: 0, cursor: 'pointer', display: 'inline-flex', gap: 6, alignItems: 'center' }}
                          title="Nusxalash"
                        >
                          ID: {o.playerId}
                          {o.serverId ? ` (${o.serverId})` : ''}
                          {copied === o.playerId ? <Check size={12} /> : <Copy size={12} />}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="amount">{fmtMoney(o.totalAmount)}</div>
                  {OPEN.includes(o.status) && (
                    <div className="actions">
                      <Btn variant="success" size="sm" onClick={() => act(o, 'fulfill')}>
                        <Check size={15} /> Yetkazildi
                      </Btn>
                      <Btn variant="danger" size="sm" onClick={() => act(o, 'refund')}>
                        <RotateCcw size={14} /> Qaytarish
                      </Btn>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <Pager page={page} totalPages={data.totalPages || 1} onChange={setPage} />
      <ConfirmSheet state={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
};

export default AdminOrdersPage;
