import React from 'react';

/**
 * Ilova ochilayotgandagi yuklanish ekrani: markazda yumshoq halqa-spinner va matn.
 * Ranglar ilova temasidan (bg-app / text-main / accent) olinadi.
 */
export const SplashLoader: React.FC<{ text?: string }> = ({ text = 'Autentifikatsiya...' }) => (
  <div
    className="flex flex-col items-center justify-center min-h-screen bg-app text-main"
    role="status"
    aria-live="polite"
  >
    <svg width="72" height="72" viewBox="0 0 72 72" className="splash-spin" aria-hidden="true">
      <circle cx="36" cy="36" r="29" fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="9" />
      <circle
        cx="36"
        cy="36"
        r="29"
        fill="none"
        stroke="var(--splash-accent, #5b7cff)"
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray="62 182"
        transform="rotate(-20 36 36)"
      />
    </svg>
    <p className="mt-5 text-[15px] font-medium opacity-60 tracking-wide">{text}</p>
    <style>{`
      .splash-spin { animation: splash-rot 0.9s linear infinite; }
      @keyframes splash-rot { to { transform: rotate(360deg); } }
      @media (prefers-reduced-motion: reduce) { .splash-spin { animation-duration: 2.4s; } }
    `}</style>
  </div>
);

export default SplashLoader;
