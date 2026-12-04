import React, { useEffect } from 'react';
import { useLocation, useNavigate, Outlet } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BottomNav, type TabKey } from '../ui';
import { tg } from '../lib/telegram';
import { Snowfall } from './Snowfall';
import { isNewYearSeason } from '../lib/season';
import '../newyear.css';

export const MainLayout: React.FC = () => {
  const ny = isNewYearSeason();
  useEffect(() => {
    document.documentElement.classList.toggle('ny-on', ny);
    return () => document.documentElement.classList.remove('ny-on');
  }, [ny]);
  const location = useLocation();
  const navigate = useNavigate();

  // Aniqlash: hozirgi tab qaysi
  const getCurrentTab = (): TabKey => {
    const path = location.pathname;
    if (path === '/balance') return 'balance';
    if (path === '/history' || path === '/orders') return 'history';
    if (path === '/profile') return 'profile';
    return 'home';
  };

  const handleTabChange = (tab: TabKey) => {
    switch (tab) {
      case 'home':
        navigate('/');
        break;
      case 'balance':
        navigate('/balance');
        break;
      case 'history':
        navigate('/history');
        break;
      case 'profile':
        navigate('/profile');
        break;
    }
  };

  // Telegram BackButton nazorati
  useEffect(() => {
    const isRoot = location.pathname === '/';
    if (!isRoot) {
      tg.backButton.show();
      const removeListener = tg.backButton.onClick(() => {
        tg.haptic.impact('light');
        navigate(-1);
      });
      return () => {
        removeListener();
        tg.backButton.hide();
      };
    } else {
      tg.backButton.hide();
    }
  }, [location.pathname, navigate]);

  // Bug #1 Fix: Detail yoki Checkout sahifalarida pastki 4-tab BottomNav berkitiladi
  const isDetailPage =
    location.pathname.startsWith('/game/') || location.pathname.startsWith('/order/');

  return (
    <div className={`relative min-h-dvh bg-app text-main font-sans max-w-md mx-auto ${isDetailPage ? 'pb-0' : 'pb-20'}`}>
      {/* Silliq, qayta yuklanmasdan o'tuvchi sahifa renderi (Bug #6 Fix) */}
      <motion.main
        key={location.pathname}
        initial={{ opacity: 0.85 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.12 }}
        className="w-full"
      >
        <Outlet />
      </motion.main>

      {ny && <Snowfall />}

      {/* 4 tabli BottomNav faqat asosiy tablarda ko'rinadi */}
      {!isDetailPage && (
        <BottomNav
          currentTab={getCurrentTab()}
          onTabChange={handleTabChange}
        />
      )}
    </div>
  );
};
