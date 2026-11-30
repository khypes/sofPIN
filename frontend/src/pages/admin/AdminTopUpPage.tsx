import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  Btn,
  Card,
  ConfirmSheet,
  EmptyState,
  ListSkeleton,
  PageHeader,
  Pager,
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
  { value: 'PENDING', label: 'Kutilmoqda' },
  { value: 'APPROVED', label: 'Tasdiqlangan' },
  { value: 'REJECTED', label: 'Rad etilgan' },
  { value: '', label: 'Hammasi' },
];

const METHOD: Record<string, string> = {
  MANUAL: 'Karta orqali',
  CLICK: 'Click',
  PAYME: 'Payme',
  UZCARD_HUMO: 'Uzcard / Humo',
};

const AdminTopUpPage: React.FC<Props> = ({ adminApi }) => {
  const toast = useAdminToast();
  const [data, setData] = useState<any>({ requests: [], total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('PENDING');
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const my = ++seq.current;
    setLoading(true);
    try {
      const params: any = { page, limit: 15 };
      if (status) params.status = status;
      const res = await adminApi.get('/admin/topup-requests', { params });
      if (my === seq.current) setData(res.data);
    } catch (e) {
      if (my === seq.current) toast(errText(e, "To'lovlarni yuklab bo'lmadi"), 'error');
    } finally {
      if (my === seq.current) setLoading(false);
    }
  }, [adminApi, page, status, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const act = (r: any, kind: 'approve' | 'reject') => {
    const who = r.user?.firstName || r.user?.username || 'foydalanuvchi';
    setConfirm(
      kind === 'approve'
        ? {
            title: "To'lovni tasdiqlaysizmi?",
            text: `${fmtMoney(r.amount)} ${who} hamyoniga qo'shiladi. Pul kartangizga tushganini tekshirib oling.`,
            confirmLabel: 'Tasdiqlash',
            run: async () => {
              try {
                await adminApi.patch(`/admin/topup-requests/${r.id}/approve`);
                toast("Balans to'ldirildi");
                load();
              } catch (e) {
                toast(errText(e), 'error');
              }
            },
          }
        : {
            title: "So'rovni rad etasizmi?",
            text: `${fmtMoney(r.amount)} — balansga hech narsa qo'shilmaydi.`,
            confirmLabel: 'Rad etish',
            danger: true,
            run: async () => {
              try {
                await adminApi.patch(`/admin/topup-requests/${r.id}/reject`);
                toast("So'rov rad etildi", 'info');
                load();
              } catch (e) {
                toast(errText(e), 'error');
              }
            },
          },
    );
  };

  return (
    <div>
      <PageHeader title="To'lovlar" subtitle={`Hamyon to'ldirish so'rovlari • ${data.total} ta`} />
      <Segmented
        options={FILTERS}
        value={status}
        onChange={(v) => {
          setStatus(v);
          setPage(1);
        }}
      />

      {loading && !data.requests.length ? (
        <ListSkeleton />
      ) : (
        <Card>
          {data.requests.length === 0 ? (
            <EmptyState title="So'rovlar yo'q" text="Yangi to'ldirish so'rovlari shu yerda ko'rinadi" />
          ) : (
            <div className="adm-list" style={{ opacity: loading ? 0.6 : 1, transition: 'opacity .15s' }}>
              {data.requests.map((r: any) => (
                <div key={r.id} className="adm-row">
                  <div className="main">
                    <div className="title">
                      {r.user?.firstName || "Noma'lum"}
                      <StatusChip status={r.status} />
                    </div>
                    <div className="meta">
                      <span>@{r.user?.username || r.user?.telegramId}</span>
                      <span>{METHOD[r.method] || r.method}</span>
                      <span>{fmtDate(r.createdAt)}</span>
                    </div>
                    {r.userComment && !/^top_/.test(r.userComment) && (
                      <div className="meta" style={{ fontStyle: 'italic' }}>
                        “{r.userComment}”
                      </div>
                    )}
                  </div>
                  <div className="amount" style={{ color: 'var(--success)' }}>
                    +{fmtMoney(r.amount)}
                  </div>
                  {r.status === 'PENDING' && (
                    <div className="actions">
                      <Btn variant="success" size="sm" onClick={() => act(r, 'approve')}>
                        <Check size={15} /> Tasdiqlash
                      </Btn>
                      <Btn variant="danger" size="sm" onClick={() => act(r, 'reject')}>
                        <X size={15} /> Rad etish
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

export default AdminTopUpPage;
