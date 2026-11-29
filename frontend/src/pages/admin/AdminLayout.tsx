import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';

const C = { bg: '#080912', card: '#161830', border: '#2a2f5e', accent: '#2563EB', text: '#F5F5FF', muted: '#7880b0' };

export const AdminLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    if (!token) {
      navigate('/admin/login', { replace: true });
    }
  }, [navigate]);

  const logout = () => {
    localStorage.removeItem('admin_token');
    navigate('/admin/login', { replace: true });
  };

  const navItems = [
    { path: '/admin/dashboard', label: 'Dashboard', icon: '📊' },
    { path: '/admin/orders', label: 'Buyurtmalar', icon: '🛍️' },
    { path: '/admin/topups', label: 'To\'lovlar', icon: '💰' },
    { path: '/admin/users', label: 'Foydalanuvchilar', icon: '👥' },
    { path: '/admin/accounts', label: 'Akkauntlar', icon: '🎮' },
  ];

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: C.bg, fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
      {/* Sidebar Mobile Overlay */}
      {sidebarOpen && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 40 }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          bottom: 0,
          left: sidebarOpen ? 0 : -280,
          width: 260,
          background: C.card,
          borderRight: `1px solid ${C.border}`,
          zIndex: 50,
          transition: 'left 0.25s ease',
          display: 'flex',
          flexDirection: 'column',
        }}
        className="admin-sidebar"
      >
        <div style={{ padding: '20px', borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 34, height: 34, background: 'linear-gradient(135deg, #2563eb, #1d4ed8)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 900 }}>
              S
            </div>
            <span style={{ color: C.text, fontWeight: 900, fontSize: '1.15rem' }}>sofPIN Admin</span>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            style={{ background: 'none', border: 'none', color: C.muted, fontSize: '1.5rem', cursor: 'pointer' }}
          >
            ×
          </button>
        </div>

        <div style={{ flex: 1, padding: '16px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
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
                  borderRadius: 12,
                  background: active ? 'rgba(37, 99, 235, 0.2)' : 'transparent',
                  border: active ? '1px solid rgba(37, 99, 235, 0.4)' : '1px solid transparent',
                  color: active ? '#60a5fa' : C.muted,
                  fontWeight: active ? 800 : 600,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                  textAlign: 'left',
                }}
              >
                <span style={{ fontSize: '1.15rem' }}>{item.icon}</span>
                {item.label}
              </button>
            );
          })}
        </div>

        <div style={{ padding: 16, borderTop: `1px solid ${C.border}` }}>
          <button
            onClick={logout}
            style={{
              width: '100%',
              padding: '12px',
              background: 'rgba(239, 68, 68, 0.12)',
              color: '#ef4444',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              borderRadius: 12,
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
      </div>

      {/* Main Content */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* Top Header */}
        <div style={{ padding: '14px 20px', borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: C.card }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <button
              onClick={() => setSidebarOpen(true)}
              style={{ background: 'none', border: 'none', color: C.text, fontSize: '1.4rem', cursor: 'pointer' }}
            >
              ☰
            </button>
            <span style={{ color: C.text, fontWeight: 800, fontSize: '1rem' }}>sofPIN Boshqaruv Markazi</span>
          </div>
          <button
            onClick={() => navigate('/')}
            style={{
              padding: '6px 12px',
              borderRadius: 8,
              background: 'rgba(255,255,255,0.08)',
              border: `1px solid ${C.border}`,
              color: C.muted,
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Saytga o'tish →
          </button>
        </div>

        {/* Content area */}
        <div style={{ padding: 20, overflowY: 'auto', flex: 1, background: C.bg }}>
          <Outlet />
        </div>
      </div>
    </div>
  );
};

export default AdminLayout;
