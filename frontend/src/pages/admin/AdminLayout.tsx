import React, { useCallback, useEffect, useState } from 'react';
import { Snowfall } from '../../components/Snowfall';
import { isNewYearSeason } from '../../lib/season';
import '../../newyear.css';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CreditCard,
  LayoutGrid,
  Settings,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  Package,
  Moon,
  RefreshCw,
  Sun,
  ShoppingBag,
  Users,
} from 'lucide-react';
import adminApi from '../../adminApi';
import { clearAdminToken, ensureAdminSession, getTelegramInitData } from '../../lib/adminSession';
import { Btn, Sheet, Skeleton, ToastProvider } from './ui';
import './admin.css';

export interface AdminCounts {
  pendingOrders: number;
  pendingTopUps: number;
}
export interface AdminOutletCtx {
  counts: AdminCounts;
  refreshCounts: () => void;
}

const NAV = [
  { path: '/admin/dashboard', label: 'Bosh sahifa', short: 'Bosh', icon: LayoutDashboard },
  { path: '/admin/orders', label: 'Buyurtmalar', short: 'Buyurtma', icon: ShoppingBag, badge: 'pendingOrders' as const },
  { path: '/admin/topups', label: "To'lovlar", short: "To'lov", icon: CreditCard, badge: 'pendingTopUps' as const },
  { path: '/admin/users', label: 'Foydalanuvchilar', short: 'Userlar', icon: Users },
  { path: '/admin/packages', label: 'Paketlar & narxlar', short: 'Paketlar', icon: Package },
  { path: '/admin/catalogs', label: 'Kataloglar', short: 'Katalog', icon: LayoutGrid },
  { path: '/admin/settings', label: 'Sozlamalar (karta)', short: 'Sozlama', icon: Settings },
];
const TABS = NAV.slice(0, 4);
const MORE = NAV.slice(4);

export const AdminLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [verifying, setVerifying] = useState(true);
  const [moreOpen, setMoreOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    document.documentElement.classList.contains('light') ? 'light' : 'dark',
  );
  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem('fastpin_theme', next);
    } catch {
      /* ixtiyoriy */
    }
    const r = document.documentElement;
    r.setAttribute('data-theme', next);
    r.classList.toggle('light', next === 'light');
    r.classList.toggle('dark', next === 'dark');
  };
  const [counts, setCounts] = useState<AdminCounts>({ pendingOrders: 0, pendingTopUps: 0 });

  const leave = useCallback(() => {
    navigate(getTelegramInitData() ? '/' : '/admin/login', { replace: true });
  }, [navigate]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ok = await ensureAdminSession();
      if (cancelled) return;
      if (ok) setVerifying(false);
      else leave(); // Admin bo'lmaganlarga panel umuman ko'rsatilmaydi
    })();
    return () => {
      cancelled = true;
    };
  }, [leave]);

  const refreshCounts = useCallback(async () => {
    try {
      const res = await adminApi.get('/admin/dashboard');
      setCounts({
        pendingOrders: res.data?.pendingOrders ?? 0,
        pendingTopUps: res.data?.pendingTopUps ?? 0,
      });
    } catch {
      /* jim */
    }
  }, []);

  useEffect(() => {
    if (verifying) return;
    refreshCounts();
    const t = setInterval(refreshCounts, 30000);
    return () => clearInterval(t);
  }, [verifying, refreshCounts]);

  const logout = () => {
    clearAdminToken();
    leave();
  };

  const ny = isNewYearSeason();
  useEffect(() => {
    document.documentElement.classList.toggle('ny-on', ny);
    return () => document.documentElement.classList.remove('ny-on');
  }, [ny]);

  const isActive = (path: string) => location.pathname.startsWith(path);
  const current = NAV.find((n) => isActive(n.path));

  if (verifying) {
    return (
      <div className="adm" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 'min(320px, 80vw)', display: 'grid', gap: 12 }}>
          <Skeleton h={44} />
          <Skeleton h={14} w="70%" />
          <Skeleton h={14} w="50%" />
        </div>
      </div>
    );
  }

  const badgeOf = (b?: 'pendingOrders' | 'pendingTopUps') => (b ? counts[b] : 0);

  return (
    <ToastProvider>
      <div className="adm">
        {ny && <Snowfall />}
        {/* Desktop sidebar */}
        <aside className="adm-side">
          <div className="adm-brand">
            <div className="adm-logo ny-cap" style={{ position: 'relative' }}>S</div>
            <div>
              <b>sofPIN Admin</b>
              <small>Boshqaruv markazi</small>
            </div>
          </div>
          <nav className="adm-nav">
            {NAV.map((n) => {
              const Icon = n.icon;
              const b = badgeOf(n.badge);
              return (
                <button
                  key={n.path}
                  type="button"
                  className={`adm-nav-item ${isActive(n.path) ? 'active' : ''}`}
                  onClick={() => navigate(n.path)}
                >
                  <Icon size={18} />
                  {n.label}
                  {b > 0 && <span className="badge">{b > 99 ? '99+' : b}</span>}
                </button>
              );
            })}
          </nav>
          <div className="adm-side-foot">
            <Btn onClick={() => navigate('/')}>
              <ArrowLeft size={16} /> Mini App
            </Btn>
            <Btn variant="danger" onClick={logout}>
              <LogOut size={16} /> Chiqish
            </Btn>
          </div>
        </aside>

        <div className="adm-main">
          <header className="adm-top">
            <div className="adm-top-title">
              <div className="adm-logo adm-mobile-only" style={{ width: 34, height: 34, borderRadius: 11, fontSize: '0.9rem' }}>
                S
              </div>
              <b>{current?.label || 'Admin'}</b>
              <span className="adm-pill">ADMIN</span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Btn icon size="sm" onClick={toggleTheme} aria-label="Mavzu">
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </Btn>
              <Btn icon size="sm" onClick={refreshCounts} aria-label="Yangilash">
                <RefreshCw size={15} />
              </Btn>
              <Btn size="sm" className="adm-mobile-only" onClick={() => navigate('/')}>
                <ArrowLeft size={15} /> Ilova
              </Btn>
            </div>
          </header>

          <main className="adm-content">
            <Outlet context={{ counts, refreshCounts } satisfies AdminOutletCtx} />
          </main>
        </div>

        {/* Mobil pastki navigatsiya */}
        <nav className="adm-tabs ny-cap" aria-label="Admin navigatsiya">
          {TABS.map((n) => {
            const Icon = n.icon;
            const b = badgeOf(n.badge);
            return (
              <button
                key={n.path}
                type="button"
                className={`adm-tab ${isActive(n.path) ? 'active' : ''}`}
                onClick={() => navigate(n.path)}
              >
                <Icon size={20} />
                {n.short}
                {b > 0 && <span className="dot">{b > 9 ? '9+' : b}</span>}
              </button>
            );
          })}
          <button
            type="button"
            className={`adm-tab ${MORE.some((n) => isActive(n.path)) ? 'active' : ''}`}
            onClick={() => setMoreOpen(true)}
          >
            <MoreHorizontal size={20} />
            Yana
          </button>
        </nav>

        <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title="Yana">
          <div style={{ display: 'grid', gap: 8 }}>
            {MORE.map((n) => {
              const Icon = n.icon;
              return (
                <Btn
                  key={n.path}
                  onClick={() => {
                    setMoreOpen(false);
                    navigate(n.path);
                  }}
                  style={{ justifyContent: 'flex-start', height: 48 }}
                >
                  <Icon size={18} /> {n.label}
                </Btn>
              );
            })}
            <Btn
              onClick={() => {
                setMoreOpen(false);
                navigate('/');
              }}
              style={{ justifyContent: 'flex-start', height: 48 }}
            >
              <ArrowLeft size={18} /> Mini App'ga qaytish
            </Btn>
            <Btn variant="danger" onClick={logout} style={{ justifyContent: 'flex-start', height: 48 }}>
              <LogOut size={18} /> Chiqish
            </Btn>
          </div>
        </Sheet>
      </div>
    </ToastProvider>
  );
};

export default AdminLayout;
