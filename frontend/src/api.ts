import axios from 'axios';
import { resolveApiBase } from './lib/apiBase';

const api = axios.create({
  // Productionda VITE_API_URL (masalan https://fastpin-api.vercel.app/api) berilishi shart.
  baseURL: resolveApiBase(),
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('access_token');
      // DIQQAT: HECH QACHON window.location.href='/' qilib sahifani qayta yuklash mumkin emas!
      // Bu brauzerda yoki ko'rish rejimida har bir sahifaga kirganda qayta yuklab yuborishga sabab bo'lgan.
    }
    return Promise.reject(err);
  }
);

// CoinDrop API endpoints
export const coinDropApi = {
  getGames: () => api.get('/coindrop/games'),
  getProducts: (gameKey: string) => api.get(`/coindrop/games/${gameKey}/products`),
  validatePlayer: (gameKey: string, playerId: string, serverId?: string) =>
    api.post(`/coindrop/games/${gameKey}/validate`, { playerId, serverId }),
  createOrder: (data: {
    gameKey: string;
    productId?: string;
    amount?: number;
    playerId: string;
    serverId?: string;
  }) => api.post('/orders/coindrop', data),
};

export default api;
