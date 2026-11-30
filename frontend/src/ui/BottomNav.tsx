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

/** Panel ustidagi qor qatlami (to'lqinsimon, osilib turgan "qor to'plami") */
const SnowCap: React.FC = () => (
  <svg
    className="ny-snowcap"
    aria-hidden="true"
    viewBox="0 0 360 26"
    preserveAspectRatio="none"
  >
    <defs>
      <linearGradient id="nySnow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="1" stopColor="#dfe9fb" />
      </linearGradient>
    </defs>
    <path
      d="M10 14 C10 6 24 2 40 5 C52 -2 70 0 80 5 C94 0 112 1 124 6 C138 -1 158 0 170 5 C184 0 204 0 216 6 C230 -1 250 0 262 5 C276 0 296 1 308 6 C322 1 340 4 348 12 C352 16 352 20 346 20 C340 24 334 18 328 21 C322 25 314 18 306 21 C298 24 290 17 282 20 C274 24 266 17 258 20 C250 24 242 17 234 20 C226 25 218 17 210 20 C202 24 194 17 186 20 C178 25 170 17 162 20 C154 24 146 17 138 20 C130 25 122 17 114 20 C106 24 98 17 90 20 C82 25 74 17 66 20 C58 24 50 17 42 20 C34 25 26 18 18 20 C10 22 8 18 10 14 Z"
      fill="url(#nySnow)"
    />
  </svg>
);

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
          'bg-surface-1/90 backdrop-blur-2xl',
          'border border-line shadow-2xl',
          'rounded-full transition-colors duration-200',
          ny && 'ny-nav'
        )}
        style={{ marginBottom: 'max(4px, env(safe-area-inset-bottom, 4px))' }}
      >
        {ny && <SnowCap />}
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
                  className="flex flex-col items-center justify-center bg-[#2563eb] text-white rounded-full px-4 py-1.5 shadow-md min-w-[72px]"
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
