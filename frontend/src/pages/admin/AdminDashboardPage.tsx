import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, CreditCard, ShoppingBag, TrendingUp, Users, Wallet } from 'lucide-react';
import {
  Card,
  EmptyState,
  MiniBars,
  PageHeader,
  Skeleton,
  StatCard,
  StatusChip,
  fmtDate,
  fmtMoney,
  fmtShort,
} from './ui';

interface Props {
  adminApi: any;
}

const WEEKDAY = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'];

export const AdminDashboardPage: React.FC<Props> = ({ adminApi }) => {
  const navigate = useNavigate();
  const [stats, setStats] = useState<any>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await adminApi.get('/admin/dashboard');
      setStats(res.data);
      setError(false);
    } catch {
      setError(true);
    }
  }, [adminApi]);

  useEffect(() => {
    load();
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, [load]);

  if (!stats) {
    return (
      <div>
        <PageHeader title="Bosh sahifa" subtitle="Yuklanmoqda..." />
        <div className="adm-grid-stats">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} h={118} style={{ borderRadius: 18 }} />
          ))}
        </div>
        {error && (
          <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginTop: 14 }}>
            Ma'lumotni yuklab bo'lmadi. Internet yoki server holatini tekshiring.
          </p>
        )}
      </div>
    );
  }

  const chart = (stats.series || []).map((d: any) => ({
    label: WEEKDAY[new Date(d.date + 'T00:00:00Z').getUTCDay()],
    value: d.revenue,
    title: `${d.date}: ${fmtMoney(d.revenue)} • ${d.orders} ta`,
  }));
  const weekRevenue = (stats.series || []).reduce((a: number, d: any) => a + d.revenue, 0);
  const weekOrders = (stats.series || []).reduce((a: number, d: any) => a + d.orders, 0);
  const needAction = (stats.pendingOrders || 0) + (stats.pendingTopUps || 0);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader title="Bosh sahifa" subtitle="sofPIN faoliyati — real vaqtda" />

      {needAction > 0 && (
        <Card pad style={{ borderColor: 'rgba(245,158,11,0.4)', background: 'rgba(245,158,11,0.07)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Clock size={20} color="var(--warn)" />
            <div style={{ flex: 1, minWidth: 180 }}>
              <b style={{ fontSize: '0.92rem' }}>Sizni {needAction} ta ish kutmoqda</b>
              <div style={{ color: 'var(--muted)', fontSize: '0.78rem', marginTop: 2 }}>
                {stats.pendingOrders > 0 && `${stats.pendingOrders} ta buyurtma`}
                {stats.pendingOrders > 0 && stats.pendingTopUps > 0 && ' • '}
                {stats.pendingTopUps > 0 && `${stats.pendingTopUps} ta to'lov tasdiqlanishi kerak`}
              </div>
            </div>
          </div>
        </Card>
      )}

      <div className="adm-grid-stats">
        <StatCard
          label="Savdo (bajarilgan)"
          value={fmtMoney(stats.totalRevenue)}
          icon={<TrendingUp size={19} />}
          tone="green"
          hint={`Bugun: ${fmtMoney(stats.todayRevenue)}`}
        />
        <StatCard
          label="Kutilayotgan buyurtma"
          value={stats.pendingOrders}
          icon={<ShoppingBag size={19} />}
          tone="amber"
          hint="Bajarish kerak →"
          onClick={() => navigate('/admin/orders')}
        />
        <StatCard
          label="Kutilayotgan to'lov"
          value={stats.pendingTopUps}
          icon={<CreditCard size={19} />}
          tone="violet"
          hint="Tasdiqlash →"
          onClick={() => navigate('/admin/topups')}
        />
        <StatCard
          label="Foydalanuvchilar"
          value={stats.totalUsers}
          icon={<Users size={19} />}
          tone="blue"
          hint="Boshqarish →"
          onClick={() => navigate('/admin/users')}
        />
      </div>

      <div className="adm-two">
        <Card pad>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
            <div>
              <p className="adm-section-title" style={{ margin: 0 }}>Oxirgi 7 kun</p>
              <div style={{ fontSize: '1.35rem', fontWeight: 900, marginTop: 4, letterSpacing: '-0.4px' }}>
                {fmtShort(weekRevenue)} so'm
              </div>
              <div style={{ color: 'var(--muted)', fontSize: '0.76rem', marginTop: 2 }}>{weekOrders} ta buyurtma</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ color: 'var(--muted)', fontSize: '0.7rem', fontWeight: 700 }}>JAMI</div>
              <div style={{ fontWeight: 800 }}>{stats.totalOrders} ta</div>
              <div style={{ color: 'var(--success)', fontSize: '0.72rem', fontWeight: 700 }}>
                {stats.completedOrders} bajarilgan
              </div>
            </div>
          </div>
          <MiniBars data={chart} />
        </Card>

        <Card pad>
          <p className="adm-section-title">Hamyon to'ldirishlar</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              className="tone-sky"
              style={{
                width: 46,
                height: 46,
                borderRadius: 14,
                display: 'grid',
                placeItems: 'center',
                background: 'color-mix(in srgb, var(--tone) 16%, transparent)',
                color: 'var(--tone)',
              }}
            >
              <Wallet size={22} />
            </div>
            <div>
              <div style={{ fontSize: '1.3rem', fontWeight: 900, letterSpacing: '-0.4px' }}>
                {fmtMoney(stats.totalTopups)}
              </div>
              <div style={{ color: 'var(--muted)', fontSize: '0.76rem' }}>jami tasdiqlangan to'ldirishlar</div>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <div style={{ padding: '16px 18px 4px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <p className="adm-section-title" style={{ margin: 0 }}>So'nggi buyurtmalar</p>
          <button
            type="button"
            onClick={() => navigate('/admin/orders')}
            style={{ background: 'none', border: 0, color: '#9db8ff', fontWeight: 800, fontSize: '0.78rem', cursor: 'pointer' }}
          >
            Hammasi →
          </button>
        </div>
        {stats.recentOrders?.length ? (
          <div className="adm-list">
            {stats.recentOrders.map((o: any) => (
              <div key={o.id} className="adm-row" style={{ cursor: 'pointer' }} onClick={() => navigate('/admin/orders')}>
                <div className="main">
                  <div className="title">
                    {o.gameTitle}
                    <StatusChip status={o.status} />
                  </div>
                  <div className="meta">
                    <span>{o.packageName}</span>
                    <span>@{o.buyer?.username || o.buyer?.telegramId}</span>
                    <span>{fmtDate(o.createdAt)}</span>
                  </div>
                </div>
                <div className="amount">{fmtMoney(o.totalAmount)}</div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="Hali buyurtma yo'q" text="Birinchi buyurtma kelganda shu yerda ko'rinadi" />
        )}
      </Card>
    </div>
  );
};

export default AdminDashboardPage;
