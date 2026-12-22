import React, { useEffect, useState } from 'react';
import { FolioLogo } from './FolioLogo';

interface WelcomeSplashProps {
  onComplete: () => void;
}

export const WelcomeSplash: React.FC<WelcomeSplashProps> = ({ onComplete }) => {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fadeDelay = prefersReducedMotion ? 380 : 1250;
    const doneDelay = prefersReducedMotion ? 600 : 1580;

    const fadeTimer = window.setTimeout(() => setLeaving(true), fadeDelay);
    const doneTimer = window.setTimeout(() => onComplete(), doneDelay);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  const dismissNow = () => {
    setLeaving(true);
    window.setTimeout(onComplete, 220);
  };

  return (
    <div
      role="status"
      aria-label="Bienvenida a FolioPDF"
      onClick={dismissNow}
      className={`no-print fixed inset-0 z-50 flex cursor-pointer select-none flex-col items-center justify-center bg-[#F6F7F9] text-[#14181F] transition-opacity duration-300 dark:bg-[#0E1116] dark:text-[#E8ECF2] peach:bg-[#F6E7D7] peach:text-[#2E2018] ${
        leaving ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="relative flex flex-col items-center">
        {/* Soft ambient halo behind logo */}
        <div
          aria-hidden="true"
          className="folio-splash-glow pointer-events-none absolute -top-4 h-32 w-32 rounded-full bg-[#1D4ED8]/15 blur-2xl dark:bg-[#60A5FA]/20 peach:bg-[#9A5533]/18"
        />

        <div className="folio-splash-icon relative">
          <FolioLogo
            animated
            className="h-22 w-22 rounded-[26px] shadow-xl shadow-black/15 dark:shadow-black/50 peach:shadow-[#7A4E33]/20"
          />
        </div>

        <span className="folio-splash-title mt-5 text-2xl font-bold tracking-tight">
          FolioPDF
        </span>

        <div className="mt-3 h-[3px] w-16 overflow-hidden rounded-full bg-[#14181F]/10 dark:bg-[#E8ECF2]/12 peach:bg-[#7A4E33]/18">
          <div className="folio-splash-bar h-full w-full origin-left rounded-full bg-[#1D4ED8] dark:bg-[#60A5FA] peach:bg-[#9A5533]" />
        </div>
      </div>
    </div>
  );
};
