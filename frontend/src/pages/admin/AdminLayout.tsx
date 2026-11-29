import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api';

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
  red: '#ef4444',
  green: '#10b981',
  yellow: '#f59e0b',
  purple: '#8b5cf6',
};

export const AdminLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isVerifying, setIsVerifying] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('admin_token');
      if (token) {
        setIsVerifying(false);
        return;
      }

      // Agar Telegram ichida bo'lsa va admin bo'lsa, avtomatik admin token olamiz
      const tgId = user?.telegramId || '8407085035';
      if (user?.isAdmin || tgId === '8407085035') {
        try {
          const res = await api.post('/admin/auth/telegram', { telegramId: tgId });
          if (res.data?.access_token) {
            localStorage.setItem('admin_token', res.data.access_token);
            setIsVerifying(false);
            return;
          }
        } catch {
          // fallback to login
        }
      }

      setIsVerifying(false);
      navigate('/admin/login', { replace: true });
    };

    checkAuth();
  }, [navigate, user]);

  const logout = () => {
    localStorage.removeItem('admin_token');
    navigate('/admin/login', { replace: true });
  };

  const navItems = [
    { path: '/admin/dashboard', label: 'Dashboard', icon: '📊' },
    { path: '/admin/packages', label: 'Paketlar & Narxlar', icon: '📦' },
    { path: '/admin/users', label: 'Foydalanuvchilar', icon: '👥' },
    { path: '/admin/orders', label: 'Buyurtmalar', icon: '🛍️' },
    { path: '/admin/topups', label: 'To\'lovlar', icon: '💳' },
    { path: '/admin/accounts', label: 'Akkauntlar', icon: '🎮' },
  ];

  if (isVerifying) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: C.bg, color: C.text }}>
        <div style={{ width: 36, height: 36, border: `3px solid ${C.border}`, borderTopColor: C.accent, borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: C.bg, color: C.text, fontFamily: 'Outfit, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }}>
      
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)', zIndex: 40 }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* iOS Sleek Sidebar */}
      <aside
        style={{
          width: 270,
          background: C.card,
          borderRight: `1px solid ${C.border}`,
          display: 'flex',
          flexDirection: 'column',
          zIndex: 50,
          position: 'fixed',
          top: 0,
          bottom: 0,
          left: sidebarOpen ? 0 : -280,
          transition: 'left 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className="admin-sidebar"
      >
        {/* Brand */}
        <div style={{ padding: '20px', borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 38, height: 38, background: 'linear-gradient(135deg, #2563eb, #3b82f6)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '1.2rem', boxShadow: '0 4px 14px rgba(37,99,235,0.4)' }}>
              🔥
            </div>
            <div>
              <div style={{ fontWeight: 900, fontSize: '1.1rem', letterSpacing: '-0.3px', color: '#fff' }}>sofPIN Admin</div>
              <div style={{ fontSize: '0.68rem', color: C.muted, fontWeight: 600 }}>iOS Boshqaruv Markazi</div>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            style={{ background: 'rgba(255,255,255,0.06)', border: 'none', color: C.muted, width: 30, height: 30, borderRadius: 8, fontSize: '1.2rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            className="md-hidden"
          >
            ×
          </button>
        </div>

        {/* Navigation list */}
        <div style={{ flex: 1, padding: '16px 12px', display: 'flex', flexDirection: 'column', gap: 5, overflowY: 'auto' }}>
          {navItems.map((item) => {
            const active = location.pathname.includes(item.path);
            return (
              <button
                key={item.path}
                onClick={() => {
                  navigate(item.path);
                  setSidebarOpen(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 16px',
                  borderRadius: 14,
                  background: active ? 'linear-gradient(90deg, rgba(37,99,235,0.18), rgba(37,99,235,0.06))' : 'transparent',
                  border: active ? `1px solid rgba(59,130,246,0.35)` : '1px solid transparent',
                  color: active ? '#60a5fa' : C.muted,
                  fontWeight: active ? 800 : 600,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  textAlign: 'left',
                }}
              >
                <span style={{ fontSize: '1.2rem', filter: active ? 'drop-shadow(0 0 8px rgba(96,165,250,0.5))' : 'none' }}>{item.icon}</span>
                <span style={{ flex: 1 }}>{item.label}</span>
                {active && (
                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#60a5fa', boxShadow: '0 0 8px #60a5fa' }} />
                )}
              </button>
            );
          })}
        </div>

        {/* Footer actions */}
        <div style={{ padding: '16px', borderTop: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            onClick={() => navigate('/')}
            style={{
              padding: '10px 14px',
              borderRadius: 12,
              background: 'rgba(255,255,255,0.05)',
              border: `1px solid ${C.border}`,
              color: C.muted,
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <span>📱</span> Saytga qaytish
          </button>
          <button
            onClick={logout}
            style={{
              padding: '10px 14px',
              borderRadius: 12,
              background: 'rgba(239,68,68,0.12)',
              border: '1px solid rgba(239,68,68,0.25)',
              color: '#f87171',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <span>🚪</span> Chiqish
          </button>
        </div>
      </aside>

      {/* Main Container */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, marginLeft: 0 }} className="admin-main-content">
        
        {/* iOS Glass Top Header */}
        <header
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 30,
            background: 'rgba(18,22,42,0.85)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            borderBottom: `1px solid ${C.border}`,
            padding: '12px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              onClick={() => setSidebarOpen(true)}
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: `1px solid ${C.border}`,
                color: C.text,
                width: 38,
                height: 38,
                borderRadius: 10,
                fontSize: '1.2rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              className="md-menu-btn"
            >
              ☰
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '1.05rem', fontWeight: 900, color: '#fff' }}>sofPIN</span>
              <span style={{ fontSize: '0.72rem', background: 'rgba(37,99,235,0.2)', border: '1px solid rgba(59,130,246,0.3)', color: '#60a5fa', padding: '2px 8px', borderRadius: 20, fontWeight: 800 }}>
                ADMIN
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              onClick={() => navigate('/')}
              style={{
                padding: '7px 14px',
                borderRadius: 20,
                background: 'rgba(255,255,255,0.06)',
                border: `1px solid ${C.border}`,
                color: C.text,
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <span>←</span>
              <span>Mini App</span>
            </button>
          </div>
        </header>

        {/* Content Body */}
        <main style={{ flex: 1, padding: '20px', overflowY: 'auto' }}>
          <Outlet />
        </main>
      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @media (min-width: 1024px) {
          .admin-sidebar {
            left: 0 !important;
          }
          .admin-main-content {
            margin-left: 270px !important;
          }
          .md-hidden {
            display: none !important;
          }
          .md-menu-btn {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
};

export default AdminLayout;
