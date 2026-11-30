import React, { useEffect, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import WebApp from '@twa-dev/sdk';
import { AuthProvider, useAuth } from './context/AuthContext';
import { initI18n } from './i18n';
import './index.css';

import { MainLayout } from './components/MainLayout';
import { AuthGate } from './components/AuthGate';
import { SplashLoader } from './components/SplashLoader';
import HomePage from './pages/HomePage';
import GameDetailPage from './pages/GameDetailPage';
import BalancePage from './pages/BalancePage';
import OrdersPage from './pages/OrdersPage';
import OrderResultPage from './pages/OrderResultPage';
import ProfilePage from './pages/ProfilePage';
import { ToastProvider, useToast } from './ui/Toast';

// Admin panel imports
import AdminLayout from './pages/admin/AdminLayout';
import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminOrdersPage from './pages/admin/AdminOrdersPage';
import AdminTopUpPage from './pages/admin/AdminTopUpPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminAccountsPage from './pages/admin/AdminAccountsPage';
import AdminPackagesPage from './pages/admin/AdminPackagesPage';
import AdminCatalogPage from './pages/admin/AdminCatalogPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';
import adminApi from './adminApi';

const queryClient = new QueryClient();

// Ilova Kontenti va Auth Gate nazorati
const AppContent: React.FC = () => {
  const { isLoading, setGuestMode, loginWithMagicLink } = useAuth();
  const { success, error } = useToast();

  if (isLoading) {
    return <SplashLoader />;
  }

  return (
    <Routes>
      {/* UI Showcase */}
      <Route
        path="/auth"
        element={
          <AuthGate
            onContinueAsGuest={() => {
              setGuestMode(true);
              success("Ko'rish rejimida kirdingiz");
            }}
            onMagicLinkSubmit={async (code) => {
              try {
                await loginWithMagicLink(code);
                success("Muvaffaqiyatli kirdingiz!");
              } catch (err: any) {
                error(err.message || "Noto'g'ri kod");
              }
            }}
          />
        }
      />

      {/* Admin Panel Marshrutlari (Bug #7 Fix) */}
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboardPage adminApi={adminApi} />} />
        <Route path="orders" element={<AdminOrdersPage adminApi={adminApi} />} />
        <Route path="topups" element={<AdminTopUpPage adminApi={adminApi} />} />
        <Route path="packages" element={<AdminPackagesPage adminApi={adminApi} />} />
        <Route path="users" element={<AdminUsersPage adminApi={adminApi} />} />
        <Route path="catalogs" element={<AdminCatalogPage adminApi={adminApi} />} />
        <Route path="settings" element={<AdminSettingsPage adminApi={adminApi} />} />
        <Route path="accounts" element={<AdminAccountsPage adminApi={adminApi} />} />
      </Route>

      {/* Mini App 4-Tab Shell */}
      <Route element={<MainLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/balance" element={<BalancePage />} />
        <Route path="/history" element={<OrdersPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        {/* Game Detail Page */}
        <Route path="/game/:id" element={<GameDetailPage />} />
        {/* Order Result Page */}
        <Route path="/order/:id" element={<OrderResultPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

const App: React.FC = () => {
  useEffect(() => {
    try {
      if (WebApp.ready) WebApp.ready();
      if (WebApp.expand) WebApp.expand();
      // Ekranga to'liq moslash: vertikal swipe bilan yopilishni o'chirish, rang va viewport
      try {
        (WebApp as any).disableVerticalSwipes?.();
        const dark = (localStorage.getItem('fastpin_theme') || WebApp.colorScheme || 'dark') !== 'light';
        const bg = dark ? '#0C0E1A' : '#F8FAFC';
        WebApp.setHeaderColor?.(bg as any);
        WebApp.setBackgroundColor?.(bg as any);
        (WebApp as any).setBottomBarColor?.(bg);
      } catch {
        /* eski Telegram versiyalari */
      }

      // Saqlangan yoki Telegram mavzusiga moslashish (Bug #3 Fix)
      const savedTheme = localStorage.getItem('fastpin_theme') || WebApp.colorScheme || 'dark';
      document.documentElement.setAttribute('data-theme', savedTheme);
      if (savedTheme === 'light') {
        document.documentElement.classList.add('light');
        document.documentElement.classList.remove('dark');
      } else {
        document.documentElement.classList.remove('light');
        document.documentElement.classList.add('dark');
      }
    } catch (e) {
      console.warn('Telegram SDK initialization failed', e);
    }

    const savedLang = localStorage.getItem('fastpin_lang') || 'uz';
    initI18n(savedLang);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense
              fallback={
                <div className="flex items-center justify-center min-h-dvh bg-app text-main">
                  <div className="w-8 h-8 rounded-pill-app border-2 border-accent border-t-transparent animate-spin" />
                </div>
              }
            >
              <AppContent />
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
};

export default App;
