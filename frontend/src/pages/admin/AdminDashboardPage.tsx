import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const C = {
  bg: '#0a0d18',
  card: '#12162a',
  cardSubtle: '#171c35',
  border: '#21284a',
  accent: '#2563eb',
  text: '#f8fafc',
  muted: '#8e9aba',
  green: '#10b981',
  yellow: '#f59e0b',
  purple: '#8b5cf6',
  red: '#ef4444',
};

const StatCard: React.FC<{
  label: string;
  value: string | number;
  icon: string;
  color: string;
  sub?: string;
  onClick?: () => void;
}> = ({ label, value, icon, color, sub, onClick }) => (
  <div
    onClick={onClick}
    style={{
      background: C.card,
      border: `1px solid ${C.border}`,
      borderRadius: 22,
      padding: '20px',
      position: 'relative',
      overflow: 'hidden',
      cursor: onClick ? 'pointer' : 'default',
      transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
    }}
  >
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: color }} />
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
      <div
        style={{
          width: 44,
          height: 44,
          background: `${color}18`,
          borderRadius: 14,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '1.3rem',
        }}
      >
        {icon}
      </div>
      {onClick && <span style={{ fontSize: '0.75rem', color: C.muted }}>Batafsil →</span>}
    </div>
    <p style={{ color: C.muted, fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', margin: '0 0 4px' }}>
      {label}
    </p>
    <h2 style={{ color: C.text, fontSize: '1.75rem', fontWeight: 900, margin: '0 0 4px', letterSpacing: '-0.5px' }}>
      {value}
    </h2>
    {sub && <p style={{ color: color, fontSize: '0.74rem', fontWeight: 700, margin: 0 }}>{sub}</p>}
  </div>
);

interface AdminDashboardPageProps {
  adminApi: any;
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({ adminApi }) => {
  const navigate = useNavigate();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await adminApi.get('/admin/dashboard');
        setStats(res.data);
      } catch (e) {
        console.error('Failed to load dashboard stats', e);
      } finally {
        setLoading(false);
      }
    };
    load();
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, [adminApi]);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 320 }}>
        <div style={{ width: 40, height: 40, border: `3px solid ${C.border}`, borderTopColor: C.accent, borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      </div>
    );
  }

  return (
    <div>
      {/* Title */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ color: C.text, fontSize: '1.5rem', fontWeight: 900, margin: '0 0 4px', letterSpacing: '-0.3px' }}>
          Tizim Holati va Ko'rsatkichlar
        </h1>
        <p style={{ color: C.muted, fontSize: '0.82rem', margin: 0 }}>
          sofPIN platformasining real vaqtdagi faoliyat ko'rsatkichlari
        </p>
      </div>

      {/* KPI Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14, marginBottom: 28 }}>
        <StatCard
          label="Foydalanuvchilar"
          value={stats?.totalUsers ?? 0}
          color={C.accent}
          icon="👥"
          onClick={() => navigate('/admin/users')}
          sub="Hisoblarni boshqarish"
        />
        <StatCard
          label="Buyurtmalar"
          value={stats?.totalOrders ?? 0}
          color={C.green}
          icon="🛍️"
          onClick={() => navigate('/admin/orders')}
          sub="Barcha xaridlar"
        />
        <StatCard
          label="Kutilayotgan to'lovlar"
          value={stats?.pendingTopUps ?? 0}
          color={C.yellow}
          icon="💳"
          onClick={() => navigate('/admin/topups')}
          sub="Tasdiqlash kerak"
        />
        <StatCard
          label="Paketlar & Narxlar"
          value="Katalog"
          color={C.purple}
          icon="📦"
          onClick={() => navigate('/admin/packages')}
          sub="Rasm va narxlarni tahrirlash"
        />
        <StatCard
          label="Umumiy Daromad"
          value={`${(Number(stats?.totalRevenue) || 0).toLocaleString('uz-UZ')} UZS`}
          color={C.green}
          icon="💰"
          sub="Platforma aylanmasi"
        />
      </div>

      {/* Quick Action Shortcuts */}
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 20, padding: 20, marginBottom: 24 }}>
        <h3 style={{ color: C.text, fontSize: '0.95rem', fontWeight: 800, margin: '0 0 14px' }}>
          Tezkor Harakatlar
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
          <button
            onClick={() => navigate('/admin/packages')}
            style={{
              background: C.cardSubtle,
              border: `1px solid ${C.border}`,
              borderRadius: 14,
              padding: '14px',
              color: C.text,
              fontSize: '0.82rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              textAlign: 'left',
            }}
          >
            <span style={{ fontSize: '1.2rem' }}>📦</span>
            <div>
              <div>Paketlarni boshqarish</div>
              <div style={{ fontSize: '0.68rem', color: C.muted, fontWeight: 600 }}>Narx va rasmlar</div>
            </div>
          </button>

          <button
            onClick={() => navigate('/admin/users')}
            style={{
              background: C.cardSubtle,
              border: `1px solid ${C.border}`,
              borderRadius: 14,
              padding: '14px',
              color: C.text,
              fontSize: '0.82rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              textAlign: 'left',
            }}
          >
            <span style={{ fontSize: '1.2rem' }}>👥</span>
            <div>
              <div>Foydalanuvchi qidirish</div>
              <div style={{ fontSize: '0.68rem', color: C.muted, fontWeight: 600 }}>Balans va bloklash</div>
            </div>
          </button>

          <button
            onClick={() => navigate('/admin/topups')}
            style={{
              background: C.cardSubtle,
              border: `1px solid ${C.border}`,
              borderRadius: 14,
              padding: '14px',
              color: C.text,
              fontSize: '0.82rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              textAlign: 'left',
            }}
          >
            <span style={{ fontSize: '1.2rem' }}>💳</span>
            <div>
              <div>To'lovlarni tasdiqlash</div>
              <div style={{ fontSize: '0.68rem', color: C.muted, fontWeight: 600 }}>Kutilayotgan cheklar</div>
            </div>
          </button>
        </div>
      </div>

      {/* Recent Orders List */}
      {stats?.recentOrders?.length > 0 && (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 20, overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h3 style={{ color: C.text, fontWeight: 800, fontSize: '0.95rem', margin: 0 }}>So'nggi buyurtmalar</h3>
            <button
              onClick={() => navigate('/admin/orders')}
              style={{ background: 'none', border: 'none', color: '#60a5fa', fontSize: '0.78rem', fontWeight: 800, cursor: 'pointer' }}
            >
              Barchasini ko'rish →
            </button>
          </div>
          {stats.recentOrders.map((order: any, idx: number) => (
            <div
              key={order.id}
              style={{
                padding: '14px 20px',
                borderBottom: idx < stats.recentOrders.length - 1 ? `1px solid ${C.border}` : 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <p style={{ color: C.text, fontWeight: 800, fontSize: '0.86rem', margin: '0 0 2px' }}>
                  {order.buyer?.firstName || 'Mijoz'}
                </p>
                <p style={{ color: C.muted, fontSize: '0.72rem', margin: 0 }}>
                  Telegram ID: {order.buyer?.telegramId}
                </p>
              </div>
              <span
                style={{
                  background:
                    order.status === 'COMPLETED'
                      ? 'rgba(16,185,129,0.15)'
                      : order.status === 'PENDING'
                      ? 'rgba(245,158,11,0.15)'
                      : 'rgba(37,99,235,0.15)',
                  color:
                    order.status === 'COMPLETED'
                      ? C.green
                      : order.status === 'PENDING'
                      ? C.yellow
                      : '#60a5fa',
                  padding: '4px 10px',
                  borderRadius: 20,
                  fontSize: '0.7rem',
                  fontWeight: 800,
                }}
              >
                {order.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminDashboardPage;
