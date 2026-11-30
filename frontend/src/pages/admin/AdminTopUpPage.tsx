import { useLive } from '../../lib/useLive';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Receipt, X } from 'lucide-react';
import {
  Btn,
  Card,
  ConfirmSheet,
  EmptyState,
  ListSkeleton,
  PageHeader,
  Sheet,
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
  const [view, setView] = useState<any>(null);
  const [img, setImg] = useState<string | null>(null);
  const [imgState, setImgState] = useState<'idle' | 'loading' | 'none'>('idle');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const openView = async (r: any) => {
    setView(r);
    setImg(null);
    setReason('');
    if (!r.proofImageUrl) {
      setImgState('none');
      return;
    }
    setImgState('loading');
    try {
      const res = await adminApi.get(`/admin/topup-requests/${r.id}/receipt`);
      setImg(res.data?.dataUrl || null);
      setImgState(res.data?.dataUrl ? 'idle' : 'none');
    } catch {
      setImgState('none');
    }
  };

  const decide = async (kind: 'approve' | 'reject') => {
    if (!view) return;
    setBusy(true);
    try {
      if (kind === 'approve') await adminApi.patch(`/admin/topup-requests/${view.id}/approve`);
      else await adminApi.patch(`/admin/topup-requests/${view.id}/reject`, { reason: reason.trim() });
      toast(kind === 'approve' ? "Balans to'ldirildi" : "So'rov rad etildi", kind === 'approve' ? 'success' : 'info');
      setView(null);
      load();
    } catch (e) {
      toast(errText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const load = useCallback(async (silent = false) => {
    const my = ++seq.current;
    if (silent !== true) setLoading(true);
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
  useLive(() => load(true), 8000);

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
                      {r.status === 'PENDING' && <span>{r.proofImageUrl ? 'Chek bor' : "Chek yo'q"}</span>}
                      {r.rejectionReason && <span>Sabab: {r.rejectionReason}</span>}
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
                      <Btn size="sm" onClick={() => openView(r)}>
                        <Receipt size={15} /> Chek
                      </Btn>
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
      <Sheet open={!!view} onClose={() => !busy && setView(null)} title="To'lov cheki">
        {view && (
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ fontSize: '0.9rem' }}>
              <b>{fmtMoney(view.amount)}</b> · {view.user?.firstName || "Noma'lum"} (@{view.user?.username || view.user?.telegramId})
            </div>
            {imgState === 'loading' && <div className="adm-sub">Chek yuklanmoqda...</div>}
            {imgState === 'none' && (
              <div className="adm-sub">Foydalanuvchi hali chek yubormagan. Pul kartaga tushganini o'zingiz tekshiring.</div>
            )}
            {img && (
              <img
                src={img}
                alt="Chek"
                style={{ width: '100%', maxHeight: '55vh', objectFit: 'contain', borderRadius: 12, background: 'var(--surface-2, #0001)' }}
              />
            )}
            {view.status === 'PENDING' && (
              <>
                <input
                  className="adm-input"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Rad etish sababi (ixtiyoriy)"
                  maxLength={200}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <Btn variant="danger" loading={busy} onClick={() => decide('reject')}>
                    Rad etish
                  </Btn>
                  <Btn variant="success" loading={busy} onClick={() => decide('approve')}>
                    Tasdiqlash
                  </Btn>
                </div>
              </>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
};

export default AdminTopUpPage;
