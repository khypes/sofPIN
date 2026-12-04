import React from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Home, Wallet, Clock, User } from 'lucide-react';
import { cn } from '../lib/utils';
import { tg } from '../lib/telegram';
import { isNewYearSeason } from '../lib/season';

export type TabKey = 'home' | 'balance' | 'history' | 'profile';

export interface BottomNavProps {
  currentTab: TabKey;
  onTabChange: (tab: TabKey) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentTab, onTabChange }) => {
  const { t } = useTranslation();
  const ny = isNewYearSeason();

  const tabs = [
    { key: 'home' as TabKey, label: t('nav.home'), icon: Home },
    { key: 'balance' as TabKey, label: t('nav.balance'), icon: Wallet },
    { key: 'history' as TabKey, label: t('nav.history'), icon: Clock },
    { key: 'profile' as TabKey, label: t('nav.profile'), icon: User },
  ];

  const handleTabClick = (key: TabKey) => {
    if (key !== currentTab) {
      tg.haptic.selection();
      onTabChange(key);
    }
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 px-3 pb-2 pt-1 pointer-events-none select-none">
      <div
        className={cn(
          'max-w-md mx-auto pointer-events-auto',
          'flex items-center justify-between px-2 py-1.5',
          'bg-surface-1/75 backdrop-blur-2xl backdrop-saturate-150',
          'border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.45)]',
          'rounded-full transition-colors duration-200',
          ny && 'ny-nav ny-cap relative'
        )}
        style={{ marginBottom: 'max(4px, env(safe-area-inset-bottom, 4px))' }}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentTab === tab.key;

          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleTabClick(tab.key)}
              className="relative flex-1 flex flex-col items-center justify-center py-1 touch-target cursor-pointer outline-none"
            >
              {isActive ? (
                <motion.div
                  layoutId="activeTabPill"
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                  className="flex flex-col items-center justify-center bg-[#2563eb] text-white rounded-full px-4 py-1.5 shadow-md shadow-blue-900/40 min-w-[72px]"
                >
                  <Icon className="w-4 h-4 stroke-[2.4]" />
                  <span className="text-[10px] font-bold mt-0.5 whitespace-nowrap leading-tight">
                    {tab.label}
                  </span>
                </motion.div>
              ) : (
                <div className="flex flex-col items-center justify-center text-sec hover:text-main transition-colors py-1">
                  <Icon className="w-4 h-4 stroke-[1.8]" />
                  <span className="text-[10px] font-medium mt-0.5 whitespace-nowrap leading-tight">
                    {tab.label}
                  </span>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
