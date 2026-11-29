import React, { useState, useEffect } from 'react';

const C = {
  bg: '#0a0d18',
  card: '#12162a',
  cardSubtle: '#171c35',
  border: '#21284a',
  borderLight: '#2c3664',
  accent: '#2563eb',
  accentHover: '#1d4ed8',
  text: '#f8fafc',
  muted: '#8e9aba',
  green: '#10b981',
  red: '#ef4444',
  yellow: '#f59e0b',
};

const PRESETS = [
  { label: '+10 ming', val: 10000 },
  { label: '+50 ming', val: 50000 },
  { label: '+100 ming', val: 100000 },
  { label: '+500 ming', val: 500000 },
  { label: '-20 ming', val: -20000 },
  { label: '-50 ming', val: -50000 },
];

interface AdminUsersPageProps {
  adminApi: any;
}

export const AdminUsersPage: React.FC<AdminUsersPageProps> = ({ adminApi }) => {
  const [data, setData] = useState<any>({ users: [], total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [editUser, setEditUser] = useState<any>(null);
  const [editAmount, setEditAmount] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [blockingId, setBlockingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (search) params.set('search', search);
      const res = await adminApi.get(`/admin/users?${params}`);
      setData(res.data);
    } catch (e) {
      console.error('Failed to load users', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [page]);

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      load();
    }, 400);
    return () => clearTimeout(t);
  }, [search]);

  const updateBalance = async () => {
    if (!editUser || !editAmount) return;
    setActionLoading(true);
    try {
      await adminApi.patch(`/admin/users/${editUser.id}/balance`, {
        amount: Number(editAmount),
      });
      setEditUser(null);
      setEditAmount('');
      load();
    } catch (e: any) {
      alert(e.response?.data?.message || 'Balansni o\'zgartirishda xatolik');
    } finally {
      setActionLoading(false);
    }
  };

  const toggleBlock = async (user: any) => {
    const isCurrentlyBlocked = Boolean(user.isBlocked);
    const action = isCurrentlyBlocked ? 'unblock' : 'block';
    const confirmMsg = isCurrentlyBlocked
      ? `${user.firstName || user.telegramId} foydalanuvchisini blokdan ochmoqchimisiz?`
      : `${user.firstName || user.telegramId} foydalanuvchisini bloklamoqchimisiz?`;

    if (!window.confirm(confirmMsg)) return;

    setBlockingId(user.id);
    try {
      await adminApi.patch(`/admin/users/${user.id}/${action}`);
      setData((prev: any) => ({
        ...prev,
        users: prev.users.map((u: any) =>
          u.id === user.id ? { ...u, isBlocked: !isCurrentlyBlocked } : u
        ),
      }));
    } catch (e: any) {
      alert(e.response?.data?.message || 'Holatni o\'zgartirishda xatolik');
    } finally {
      setBlockingId(null);
    }
  };

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ color: C.text, fontSize: '1.45rem', fontWeight: 900, margin: '0 0 4px', letterSpacing: '-0.3px' }}>
            Foydalanuvchilar Boshqaruvi
          </h1>
          <p style={{ color: C.muted, fontSize: '0.82rem', margin: 0 }}>
            Jami ro'yxatdan o'tganlar: <strong style={{ color: '#fff' }}>{data.total}</strong> nafar
          </p>
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="🔍 Ism, username yoki Telegram ID..."
          style={{
            background: C.card,
            border: `1px solid ${C.border}`,
            borderRadius: 14,
            padding: '10px 16px',
            color: C.text,
            fontSize: '0.85rem',
            outline: 'none',
            width: 260,
          }}
        />
      </div>

      {/* Users List */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
          <div style={{ width: 36, height: 36, border: `3px solid ${C.border}`, borderTopColor: C.accent, borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        </div>
      ) : (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 20, overflow: 'hidden' }}>
          {data.users.length === 0 ? (
            <div style={{ padding: 50, textAlign: 'center', color: C.muted }}>Foydalanuvchilar topilmadi</div>
          ) : (
            data.users.map((user: any, idx: number) => {
              const isBlocked = Boolean(user.isBlocked);
              return (
                <div
                  key={user.id}
                  style={{
                    padding: '16px 20px',
                    borderBottom: idx < data.users.length - 1 ? `1px solid ${C.border}` : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 14,
                    flexWrap: 'wrap',
                    background: isBlocked ? 'rgba(239, 68, 68, 0.04)' : 'transparent',
                    transition: 'background 0.15s ease',
                  }}
                >
                  {/* Left: Avatar + Names */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 200, flex: 1 }}>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        background: isBlocked
                          ? 'linear-gradient(135deg, #ef4444, #b91c1c)'
                          : 'linear-gradient(135deg, #2563eb, #3b82f6)',
                        borderRadius: 14,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#fff',
                        fontWeight: 900,
                        fontSize: '1.1rem',
                        flexShrink: 0,
                        boxShadow: isBlocked ? '0 4px 12px rgba(239,68,68,0.3)' : '0 4px 12px rgba(37,99,235,0.3)',
                      }}
                    >
                      {user.firstName?.charAt(0)?.toUpperCase() || 'U'}
                    </div>

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ color: C.text, fontWeight: 800, fontSize: '0.92rem' }}>
                          {user.firstName || 'Noma\'lum'}
                        </span>
                        {isBlocked ? (
                          <span style={{ fontSize: '0.65rem', background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.4)', color: '#f87171', padding: '2px 6px', borderRadius: 6, fontWeight: 800 }}>
                            BLOKLANGAN
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.65rem', background: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.3)', color: '#34d399', padding: '2px 6px', borderRadius: 6, fontWeight: 800 }}>
                            FAOL
                          </span>
                        )}
                      </div>
                      <p style={{ color: C.muted, fontSize: '0.74rem', margin: '2px 0 0' }}>
                        {user.username ? `@${user.username}` : 'No username'} • ID: <span style={{ color: '#cbd5e1' }}>{user.telegramId}</span>
                      </p>
                    </div>
                  </div>

                  {/* Center: Balance */}
                  <div style={{ textAlign: 'right', minWidth: 120 }}>
                    <p style={{ color: C.green, fontWeight: 900, fontSize: '0.95rem', margin: 0 }}>
                      {Number(user.balance).toLocaleString()} UZS
                    </p>
                    <p style={{ color: C.muted, fontSize: '0.72rem', margin: '2px 0 0' }}>
                      {user._count?.orders || 0} ta xarid
                    </p>
                  </div>

                  {/* Right: Actions (Balans + Bloklash) */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      onClick={() => {
                        setEditUser(user);
                        setEditAmount('');
                      }}
                      style={{
                        background: 'rgba(37,99,235,0.15)',
                        border: '1px solid rgba(37,99,235,0.35)',
                        borderRadius: 10,
                        padding: '7px 14px',
                        color: '#60a5fa',
                        fontSize: '0.78rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <span>💰</span> Balans
                    </button>

                    <button
                      onClick={() => toggleBlock(user)}
                      disabled={blockingId === user.id}
                      style={{
                        background: isBlocked ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)',
                        border: `1px solid ${isBlocked ? 'rgba(16,185,129,0.35)' : 'rgba(239,68,68,0.35)'}`,
                        borderRadius: 10,
                        padding: '7px 14px',
                        color: isBlocked ? '#34d399' : '#f87171',
                        fontSize: '0.78rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      {blockingId === user.id
                        ? '...'
                        : isBlocked
                        ? 'Ochish'
                        : 'Bloklash'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Pagination */}
      {data.totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 20 }}>
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            style={{
              background: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: 10,
              padding: '8px 16px',
              color: page === 1 ? C.muted : C.text,
              cursor: page === 1 ? 'not-allowed' : 'pointer',
              fontSize: '0.82rem',
              fontWeight: 700,
            }}
          >
            ← Oldingi
          </button>
          <span style={{ background: C.accent, color: '#fff', borderRadius: 10, padding: '8px 16px', fontSize: '0.82rem', fontWeight: 800 }}>
            {page} / {data.totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
            disabled={page === data.totalPages}
            style={{
              background: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: 10,
              padding: '8px 16px',
              color: page === data.totalPages ? C.muted : C.text,
              cursor: page === data.totalPages ? 'not-allowed' : 'pointer',
              fontSize: '0.82rem',
              fontWeight: 700,
            }}
          >
            Keyingi →
          </button>
        </div>
      )}

      {/* Balance Edit Modal with Presets */}
      {editUser && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            backdropFilter: 'blur(8px)',
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditUser(null);
          }}
        >
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 24, padding: 26, width: '100%', maxWidth: 400, margin: 'auto' }}>
            <h3 style={{ color: C.text, fontWeight: 900, fontSize: '1.15rem', margin: '0 0 4px' }}>
              Foydalanuvchi Balansi
            </h3>
            <p style={{ color: C.muted, fontSize: '0.82rem', margin: '0 0 16px' }}>
              {editUser.firstName} • Hozirgi: <strong style={{ color: C.green }}>{Number(editUser.balance).toLocaleString()} UZS</strong>
            </p>

            {/* Quick Presets */}
            <label style={{ color: C.muted, fontSize: '0.74rem', fontWeight: 700, display: 'block', marginBottom: 6 }}>
              Tezkor summalar:
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 14 }}>
              {PRESETS.map((p) => (
                <button
                  key={p.val}
                  type="button"
                  onClick={() => setEditAmount(String(p.val))}
                  style={{
                    background: C.cardSubtle,
                    border: `1px solid ${C.borderLight}`,
                    borderRadius: 8,
                    padding: '7px 4px',
                    color: p.val > 0 ? '#34d399' : '#f87171',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <label style={{ color: C.muted, fontSize: '0.78rem', fontWeight: 600, display: 'block', marginBottom: 6 }}>
              Ixtiyoriy miqdor (+ qo'shish, - ayirish):
            </label>
            <input
              type="number"
              value={editAmount}
              onChange={(e) => setEditAmount(e.target.value)}
              placeholder="Masalan: 50000 yoki -20000"
              style={{
                width: '100%',
                background: C.cardSubtle,
                border: `1.5px solid ${C.borderLight}`,
                borderRadius: 14,
                padding: '12px 14px',
                color: C.text,
                fontSize: '1rem',
                outline: 'none',
                boxSizing: 'border-box',
                marginBottom: 16,
                fontWeight: 700,
              }}
            />

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => setEditUser(null)}
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: `1px solid ${C.border}`,
                  borderRadius: 12,
                  padding: '12px',
                  color: C.muted,
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontSize: '0.85rem',
                }}
              >
                Bekor
              </button>
              <button
                onClick={updateBalance}
                disabled={actionLoading || !editAmount}
                style={{
                  flex: 2,
                  background: actionLoading ? C.border : 'linear-gradient(135deg, #2563eb, #3b82f6)',
                  border: 'none',
                  borderRadius: 12,
                  padding: '12px',
                  color: '#fff',
                  fontWeight: 800,
                  cursor: actionLoading ? 'not-allowed' : 'pointer',
                  fontSize: '0.85rem',
                }}
              >
                {actionLoading ? 'Saqlanmoqda...' : 'Saqlash'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminUsersPage;
