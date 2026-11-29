import WebApp from '@twa-dev/sdk';
import adminApi from '../adminApi';

const KEY = 'admin_token';

export const getAdminToken = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export const setAdminToken = (token: string) => {
  try {
    localStorage.setItem(KEY, token);
  } catch {
    /* ignore */
  }
};

export const clearAdminToken = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
};

export const getTelegramInitData = (): string => {
  try {
    return WebApp.initData || '';
  } catch {
    return '';
  }
};

/** Telegram imzolagan initData ni serverga yuborib admin token oladi. Admin bo'lmasa false. */
export const exchangeTelegramAdminToken = async (): Promise<boolean> => {
  const initData = getTelegramInitData();
  if (!initData) return false;
  try {
    const res = await adminApi.post('/admin/auth/telegram', { initData });
    if (res.data?.access_token) {
      setAdminToken(res.data.access_token);
      return true;
    }
  } catch {
    /* admin emas yoki xato */
  }
  return false;
};

/** Token serverda haqiqiy admin tokenmi? */
export const verifyAdminToken = async (): Promise<boolean> => {
  if (!getAdminToken()) return false;
  try {
    await adminApi.get('/admin/auth/me');
    return true;
  } catch {
    clearAdminToken();
    return false;
  }
};

/** Panelga kirish mumkinmi: avval saqlangan token, bo'lmasa Telegram orqali. */
export const ensureAdminSession = async (): Promise<boolean> => {
  if (await verifyAdminToken()) return true;
  return exchangeTelegramAdminToken();
};
