import React, { createContext, useContext, useEffect, useState } from 'react';
import WebApp from '@twa-dev/sdk';
import { useLive } from '../lib/useLive';
import api from '../api';
import { readInitData } from '../lib/telegram';

export interface UserProfile {
  id: string;
  telegramId: string;
  firstName: string;
  username?: string;
  balance: number;
  isAdmin?: boolean;
}

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isGuest: boolean;
  setGuestMode: (guest: boolean) => void;
  loginWithMagicLink: (code: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  /** Kirish muammosini aniqlash uchun qisqa matn (faqat xato bo'lganda) */
  authDiag: string;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  token: null,
  isLoading: true,
  isAuthenticated: false,
  isGuest: false,
  setGuestMode: () => {},
  loginWithMagicLink: async () => {},
  refreshProfile: async () => {},
  authDiag: '',
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(false);
  const [authDiag, setAuthDiag] = useState('');

  const applyUser = (userData: any) => {
    // Admin huquqi faqat serverdan keladi (ADMIN_TELEGRAM_IDS), klientda hech qachon taxmin qilinmaydi
    const isAdmin = userData?.isAdmin === true;
    setUser({
      ...userData,
      balance: Number(userData?.balance || 0),
      isAdmin,
    });
    setIsGuest(false);
  };

  const refreshProfile = async () => {
    try {
      const res = await api.get('/users/me');
      if (res.data) applyUser(res.data);
    } catch (e) {
      console.warn('Failed to refresh profile', e);
    }
  };

  // Balans va profil har doim dolzarb: admin to'ldirganda ilova o'zi yangilanadi
  useLive(refreshProfile, 10000, !!user && !isGuest);

  useEffect(() => {
    const authenticate = async () => {
      try {
        if (WebApp.ready) WebApp.ready();
        const initData = readInitData();
        const base = String((api.defaults as any)?.baseURL || '');
        let hashKeys = '';
        try {
          hashKeys = Array.from(new URLSearchParams(window.location.hash.replace(/^#/, '')).keys()).join(',');
        } catch { /* ignore */ }
        let stored = '';
        try { stored = sessionStorage.getItem('__telegram__initParams') ? 'bor' : "yo'q"; } catch { /* ignore */ }
        setAuthDiag(`initData: ${initData ? initData.length + ' belgi' : "YO'Q (Telegram ma'lumot bermadi)"} | platform: ${(WebApp as any).platform || '?'} | hash: [${hashKeys || "bo'sh"}] | session: ${stored} | api: ${base}`);

        // 1) Telegram ichida: initData serverda tekshiriladi
        if (initData) {
          const res = await api.post('/auth/telegram', { initData });
          const { access_token, user: userData } = res.data;
          localStorage.setItem('access_token', access_token);
          if (!access_token) throw new Error('API javobida token yoq (VITE_API_URL noto\'g\'ri bo\'lishi mumkin)');
          setToken(access_token);
          applyUser(userData);
          setAuthDiag('');
          return;
        }

        // 2) Brauzer: saqlangan token haqiqiyligini serverdan tekshiramiz
        const storedToken = localStorage.getItem('access_token');
        if (storedToken) {
          try {
            const res = await api.get('/users/me');
            setToken(storedToken);
            applyUser(res.data);
            setAuthDiag('');
            return;
          } catch {
            localStorage.removeItem('access_token');
          }
        }

        // 3) Hech narsa yo'q: ko'rish rejimi (soxta foydalanuvchisiz)
        setUser(null);
        setIsGuest(true);
      } catch (err) {
        console.warn('Telegram auth failed, using initDataUnsafe fallback:', err);
        const e: any = err;
        setAuthDiag((d) => `${d} | xato: ${e?.response?.status ? 'HTTP ' + e.response.status + ' ' + (e.response.data?.message || '') : e?.message || 'noma\'lum'}`);
        const unsafeUser = WebApp.initDataUnsafe?.user;
        if (unsafeUser?.id) {
          applyUser({
            id: String(unsafeUser.id),
            telegramId: String(unsafeUser.id),
            firstName: unsafeUser.first_name || 'Foydalanuvchi',
            username: unsafeUser.username,
            balance: 0,
            isAdmin: false,
          });
        } else {
          setUser(null);
          setIsGuest(true);
        }
      } finally {
        setIsLoading(false);
      }
    };

    authenticate();
  }, []);

  const loginWithMagicLink = async (code: string) => {
    try {
      const res = await api.post('/auth/magic-link', { code });
      const { access_token, user: userData } = res.data;
      localStorage.setItem('access_token', access_token);
      setToken(access_token);
      applyUser(userData);
    } catch {
      throw new Error("Kod noto'g'ri yoki kirish xizmati hozircha mavjud emas");
    }
  };

  const setGuestMode = (guest: boolean) => {
    setIsGuest(guest);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!token || isGuest,
        isGuest,
        setGuestMode,
        loginWithMagicLink,
        refreshProfile,
        authDiag,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
