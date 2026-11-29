import axios from 'axios';

export const adminApi = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    (import.meta.env.PROD ? '/api' : 'http://localhost:3000/api'),
  headers: { 'Content-Type': 'application/json' },
});

adminApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('admin_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

adminApi.interceptors.response.use(
  (res) => res,
  async (err) => {
    const cfg = err.config;
    const url: string = cfg?.url || '';
    const isAuthCall = url.includes('/admin/auth/');
    if (err.response?.status === 401 && cfg && !isAuthCall) {
      localStorage.removeItem('admin_token');
      // Telegram ichida bo'lsa, token muddati o'tgan bo'lishi mumkin: jimgina yangilab, so'rovni takrorlaymiz
      if (!cfg._retried) {
        cfg._retried = true;
        const { exchangeTelegramAdminToken, getAdminToken } = await import('./lib/adminSession');
        if (await exchangeTelegramAdminToken()) {
          cfg.headers.Authorization = `Bearer ${getAdminToken()}`;
          return adminApi.request(cfg);
        }
      }
      if (window.location.pathname.startsWith('/admin') && window.location.pathname !== '/admin/login') {
        window.location.replace('/admin/login');
      }
    }
    return Promise.reject(err);
  }
);

export default adminApi;
