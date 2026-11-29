import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import adminApi from '../../adminApi';
import { exchangeTelegramAdminToken, getAdminToken, getTelegramInitData, setAdminToken, verifyAdminToken } from '../../lib/adminSession';

const C = {
  bg: '#0d0f1e',
  card: '#161830',
  border: '#2a2f5e',
  accent: '#2563EB',
  text: '#F5F5FF',
  muted: '#7880b0',
  error: '#f43f5e',
};

interface AdminLoginPageProps {
  onLogin?: (token: string, admin: any) => void;
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({ onLogin }) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [passwordLogin, setPasswordLogin] = useState<boolean | null>(null);
  const inTelegram = !!getTelegramInitData();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Allaqachon admin bo'lsa yoki Telegram orqali admin bo'lsa, to'g'ri panelga
      if ((getAdminToken() && (await verifyAdminToken())) || (inTelegram && (await exchangeTelegramAdminToken()))) {
        if (!cancelled) navigate('/admin/dashboard', { replace: true });
        return;
      }
      try {
        const res = await adminApi.get('/admin/auth/config');
        if (!cancelled) setPasswordLogin(!!res.data?.passwordLogin);
      } catch {
        if (!cancelled) setPasswordLogin(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate, inTelegram]);

  // Telegramdan tashqarida va parol kirishi o'chiq bo'lsa, bu sahifani ko'rsatmaymiz
  useEffect(() => {
    if (passwordLogin === false && !inTelegram) navigate('/', { replace: true });
  }, [passwordLogin, inTelegram, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Email va parol kiriting");
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await adminApi.post('/admin/auth/login', { email, password });
      setAdminToken(res.data.access_token);
      if (onLogin) onLogin(res.data.access_token, res.data.admin);
      navigate('/admin/dashboard');
    } catch (err: any) {
      setError(err.response?.status === 429 ? "Juda ko'p urinish. Keyinroq qayta urinib ko'ring" : "Login yoki parol noto'g'ri");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: C.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
      <div style={{ width: '100%', maxWidth: 420, background: C.card, border: `1px solid ${C.border}`, borderRadius: 24, padding: 'clamp(24px, 6vw, 40px) clamp(18px, 5vw, 32px)' }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ width: 64, height: 64, background: 'linear-gradient(135deg, #2563EB, #1d4ed8)', borderRadius: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', boxShadow: '0 8px 32px rgba(37,99,235,0.4)' }}>
            <span style={{ fontSize: '2rem' }}>🔥</span>
          </div>
          <h1 style={{ color: C.text, fontSize: '1.5rem', fontWeight: 900, marginBottom: 4 }}>sofPIN Admin</h1>
          <p style={{ color: C.muted, fontSize: '0.85rem' }}>Boshqaruv paneli tizimiga kirish</p>
        </div>

        {passwordLogin && (
        <form onSubmit={handleLogin}>
          <div style={{ marginBottom: 16 }}>
            <label style={{ color: C.muted, fontSize: '0.78rem', fontWeight: 600, display: 'block', marginBottom: 6 }}>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@sofpin.uz"
              style={{ width: '100%', background: '#0d0f1e', border: `1.5px solid ${C.border}`, borderRadius: 14, padding: '14px 16px', color: C.text, fontSize: '0.95rem', outline: 'none', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ marginBottom: 24 }}>
            <label style={{ color: C.muted, fontSize: '0.78rem', fontWeight: 600, display: 'block', marginBottom: 6 }}>Parol</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                style={{ width: '100%', background: '#0d0f1e', border: `1.5px solid ${C.border}`, borderRadius: 14, padding: '14px 48px 14px 16px', color: C.text, fontSize: '0.95rem', outline: 'none', boxSizing: 'border-box' }}
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: C.muted, padding: 0 }}
              >
                {showPass ? '🙈' : '👁️'}
              </button>
            </div>
          </div>

          {error && (
            <div style={{ background: 'rgba(244,63,94,0.1)', border: '1px solid rgba(244,63,94,0.3)', borderRadius: 12, padding: '10px 14px', marginBottom: 16, color: C.error, fontSize: '0.82rem', fontWeight: 600 }}>
              ⚠️ {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              background: loading ? C.border : 'linear-gradient(135deg, #2563EB, #1d4ed8)',
              color: '#fff',
              fontWeight: 800,
              padding: '15px',
              borderRadius: 14,
              border: 'none',
              cursor: loading ? 'not-allowed' : 'pointer',
              fontSize: '0.95rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              boxShadow: '0 4px 16px rgba(37,99,235,0.3)',
            }}
          >
            {loading ? 'Kirilmoqda...' : 'Tizimga kirish'}
          </button>
        </form>
        )}

        {!passwordLogin && error && (
          <div style={{ background: 'rgba(244,63,94,0.1)', border: '1px solid rgba(244,63,94,0.3)', borderRadius: 12, padding: '10px 14px', marginBottom: 16, color: C.error, fontSize: '0.82rem', fontWeight: 600 }}>
            ⚠️ {error}
          </div>
        )}

        {/* Telegram orqali kirish (faqat Mini App ichida) */}
        {inTelegram && (
        <div style={{ marginTop: 16 }}>
          <button
            type="button"
            onClick={async () => {
              setLoading(true);
              setError('');
              try {
                const ok = await exchangeTelegramAdminToken();
                if (!ok) throw new Error('forbidden');
                if (onLogin) onLogin(getAdminToken() || '', null);
                navigate('/admin/dashboard');
              } catch (err: any) {
                setError("Bu akkauntda admin huquqi yo'q");
              } finally {
                setLoading(false);
              }
            }}
            style={{
              width: '100%',
              background: 'rgba(59, 130, 246, 0.12)',
              border: '1px solid rgba(59, 130, 246, 0.3)',
              color: '#60a5fa',
              fontWeight: 800,
              padding: '12px',
              borderRadius: 14,
              cursor: 'pointer',
              fontSize: '0.88rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <span>⚡</span> Telegram orqali kirish
          </button>
        </div>
        )}

        <div style={{ marginTop: 20, textAlign: 'center' }}>
          <button
            type="button"
            onClick={() => navigate('/')}
            style={{ background: 'none', border: 'none', color: C.muted, fontSize: '0.8rem', cursor: 'pointer', textDecoration: 'underline' }}
          >
            ← Asosiy saytga qaytish
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminLoginPage;
