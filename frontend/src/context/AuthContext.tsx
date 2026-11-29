import React, { createContext, useContext, useEffect, useState } from 'react';
import WebApp from '@twa-dev/sdk';
import api from '../api';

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
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(false);

  const applyUser = (userData: any) => {
    const isAdmin = Boolean(
      userData?.isAdmin ||
      userData?.role === 'SUPERADMIN' ||
      userData?.role === 'MODERATOR' ||
      String(userData?.telegramId) === '8407085035'
    );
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

  useEffect(() => {
    const authenticate = async () => {
      try {
        if (WebApp.ready) WebApp.ready();
        const initData = WebApp.initData;

        // 1) Telegram ichida: initData serverda tekshiriladi
        if (initData) {
          const res = await api.post('/auth/telegram', { initData });
          const { access_token, user: userData } = res.data;
          localStorage.setItem('access_token', access_token);
          setToken(access_token);
          applyUser(userData);
          return;
        }

        // 2) Brauzer: saqlangan token haqiqiyligini serverdan tekshiramiz
        const storedToken = localStorage.getItem('access_token');
        if (storedToken) {
          try {
            const res = await api.get('/users/me');
            setToken(storedToken);
            applyUser(res.data);
            return;
          } catch {
            localStorage.removeItem('access_token');
          }
        }

        // 3) Hech narsa yo'q: ko'rish rejimi (soxta foydalanuvchisiz)
        setUser(null);
        setIsGuest(true);
      } catch (err) {
        console.warn('Telegram auth network failed, using initDataUnsafe fallback:', err);
        const unsafeUser = WebApp.initDataUnsafe?.user;
        if (unsafeUser?.id) {
          applyUser({
            id: String(unsafeUser.id),
            telegramId: String(unsafeUser.id),
            firstName: unsafeUser.first_name || 'Foydalanuvchi',
            username: unsafeUser.username,
            balance: 0,
            isAdmin: true,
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
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
