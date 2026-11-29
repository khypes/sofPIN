import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Ban, ShieldCheck, Wallet } from 'lucide-react';
import {
  Btn,
  Card,
  ConfirmSheet,
  EmptyState,
  ListSkeleton,
  PageHeader,
  Pager,
  SearchBox,
  Sheet,
  errText,
  fmtMoney,
  useAdminToast,
} from './ui';
import type { ConfirmState } from './ui';

const PRESETS = [
  { label: '+10 ming', val: 10000 },
  { label: '+50 ming', val: 50000 },
  { label: '+100 ming', val: 100000 },
  { label: '+500 ming', val: 500000 },
  { label: '-20 ming', val: -20000 },
  { label: '-50 ming', val: -50000 },
];

interface Props {
  adminApi: any;
}

export const AdminUsersPage: React.FC<Props> = ({ adminApi }) => {
  const toast = useAdminToast();
  const [data, setData] = useState<any>({ users: [], total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [editUser, setEditUser] = useState<any>(null);
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    const my = ++seq.current;
    setLoading(true);
    try {
      const params: any = { page, limit: 20 };
      if (debounced) params.search = debounced;
      const res = await adminApi.get('/admin/users', { params });
      if (my === seq.current) setData(res.data);
    } catch (e) {
      if (my === seq.current) toast(errText(e, "Foydalanuvchilarni yuklab bo'lmadi"), 'error');
    } finally {
      if (my === seq.current) setLoading(false);
    }
  }, [adminApi, page, debounced, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const saveBalance = async () => {
    const n = Number(amount);
    if (!editUser || !Number.isInteger(n) || n === 0) {
      toast("Summani to'g'ri kiriting", 'error');
      return;
    }
    setSaving(true);
    try {
      await adminApi.patch(`/admin/users/${editUser.id}/balance`, { amount: n });
      toast('Balans yangilandi');
      setEditUser(null);
      setAmount('');
      load();
    } catch (e) {
      toast(errText(e, "Balansni o'zgartirib bo'lmadi"), 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleBlock = (u: any) => {
    const blocked = Boolean(u.isBlocked);
    const name = u.firstName || u.username || u.telegramId;
    setConfirm({
      title: blocked ? 'Blokdan ochasizmi?' : 'Bloklaysizmi?',
      text: blocked
        ? `${name} yana xarid qila oladi.`
        : `${name} xarid qila olmaydi va ilovaga kira olmaydi.`,
      confirmLabel: blocked ? 'Blokdan ochish' : 'Bloklash',
      danger: !blocked,
      run: async () => {
        try {
          await adminApi.patch(`/admin/users/${u.id}/${blocked ? 'unblock' : 'block'}`);
          toast(blocked ? 'Blokdan ochildi' : 'Bloklandi', blocked ? 'success' : 'info');
          load();
        } catch (e) {
          toast(errText(e), 'error');
        }
      },
    });
  };

  return (
    <div>
      <PageHeader title="Foydalanuvchilar" subtitle={`Jami: ${data.total} nafar`} />
      <div style={{ marginBottom: 14, display: 'flex' }}>
        <SearchBox value={search} onChange={setSearch} placeholder="Ism, @username yoki Telegram ID" />
      </div>

      {loading && !data.users.length ? (
        <ListSkeleton />
      ) : (
        <Card>
          {data.users.length === 0 ? (
            <EmptyState title="Foydalanuvchi topilmadi" text="Qidiruvni o'zgartirib ko'ring" />
          ) : (
            <div className="adm-list" style={{ opacity: loading ? 0.6 : 1, transition: 'opacity .15s' }}>
              {data.users.map((u: any) => {
                const name = u.firstName || u.username || 'Noma\'lum';
                return (
                  <div key={u.id} className="adm-row">
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center', flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: 14,
                          flexShrink: 0,
                          display: 'grid',
                          placeItems: 'center',
                          fontWeight: 900,
                          color: '#fff',
                          background: u.isBlocked
                            ? 'linear-gradient(135deg,#ef4444,#b91c1c)'
                            : 'linear-gradient(135deg,#3b6fff,#7c5cff)',
                        }}
                      >
                        {String(name).charAt(0).toUpperCase()}
                      </div>
                      <div className="main">
                        <div className="title">
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
                          {u.isBlocked && <span className="adm-chip tone-red">Bloklangan</span>}
                        </div>
                        <div className="meta">
                          {u.username && <span>@{u.username}</span>}
                          <span className="adm-mono">{u.telegramId}</span>
                          <span>{u._count?.orders ?? 0} ta buyurtma</span>
                        </div>
                      </div>
                    </div>
                    <div className="amount" style={{ color: 'var(--success)' }}>
                      {fmtMoney(u.balance)}
                    </div>
                    <div className="actions">
                      <Btn size="sm" onClick={() => { setEditUser(u); setAmount(''); }}>
                        <Wallet size={14} /> Balans
                      </Btn>
                      <Btn size="sm" variant={u.isBlocked ? 'success' : 'danger'} onClick={() => toggleBlock(u)}>
                        {u.isBlocked ? <ShieldCheck size={14} /> : <Ban size={14} />}
                        {u.isBlocked ? 'Ochish' : 'Bloklash'}
                      </Btn>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      <Pager page={page} totalPages={data.totalPages || 1} onChange={setPage} />

      <Sheet open={!!editUser} onClose={() => !saving && setEditUser(null)} title="Balansni o'zgartirish">
        {editUser && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>
              <b style={{ color: 'var(--text)' }}>{editUser.firstName || editUser.username || editUser.telegramId}</b>
              {' • hozirgi balans: '}
              <b style={{ color: 'var(--success)' }}>{fmtMoney(editUser.balance)}</b>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {PRESETS.map((p) => (
                <Btn key={p.val} size="sm" variant={p.val < 0 ? 'danger' : 'default'} onClick={() => setAmount(String(p.val))}>
                  {p.label}
                </Btn>
              ))}
            </div>
            <input
              className="adm-input"
              type="number"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Summa (so'm). Ayirish uchun minus: -20000"
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Btn onClick={() => setEditUser(null)} disabled={saving}>
                Bekor qilish
              </Btn>
              <Btn variant="primary" loading={saving} onClick={saveBalance}>
                Saqlash
              </Btn>
            </div>
          </div>
        )}
      </Sheet>

      <ConfirmSheet state={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
};

export default AdminUsersPage;
