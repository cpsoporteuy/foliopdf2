import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  alwaysShowLabel?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ alwaysShowLabel = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const labelClass = alwaysShowLabel ? 'inline' : 'hidden sm:inline';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Instalar aplicación"
        className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#ECEFF4] px-3.5 text-xs font-semibold text-[#14181F] transition-colors hover:bg-[#DFE5EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:hover:bg-[#273041] dark:focus-visible:ring-[#60A5FA] peach:bg-[#ECD8C5] peach:text-[#2E2018] peach:hover:bg-[#E2C8B0] whitespace-nowrap"
      >
        <Download className="h-4 w-4 shrink-0" />
        <span className={labelClass}>Instalar</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Instalar en iPhone o iPad"
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#ECEFF4] px-3.5 text-xs font-semibold text-[#14181F] transition-colors hover:bg-[#DFE5EE] dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:hover:bg-[#273041] peach:bg-[#ECD8C5] peach:text-[#2E2018] peach:hover:bg-[#E2C8B0] whitespace-nowrap"
        >
          <Download className="h-4 w-4 shrink-0" />
          <span className={labelClass}>Instalar</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-4 backdrop-blur-xs sm:items-center"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="animate-sheet-up w-full max-w-sm rounded-3xl bg-white p-6 text-[#14181F] shadow-2xl dark:bg-[#151A22] dark:text-[#E8ECF2] peach:bg-[#FDF4EA] peach:text-[#2E2018]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <h2 className="text-base font-semibold">Instalar FolioPDF en tu pantalla</h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Cerrar"
                  className="-mr-2 -mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#5A6475] hover:bg-[#ECEFF4] dark:text-[#939FAE] dark:hover:bg-[#1D2430] peach:text-[#705545] peach:hover:bg-[#ECD8C5]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">
                <li>1. Toca el botón <strong className="font-semibold text-[#14181F] dark:text-[#E8ECF2] peach:text-[#2E2018]">Compartir</strong> en Safari.</li>
                <li>2. Desliza hacia abajo y elige <strong className="font-semibold text-[#14181F] dark:text-[#E8ECF2] peach:text-[#2E2018]">Añadir a pantalla de inicio</strong>.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 flex h-11 w-full items-center justify-center rounded-xl bg-[#1D4ED8] text-sm font-semibold text-white transition-opacity hover:opacity-95 dark:bg-[#60A5FA] dark:text-[#0E1116] peach:bg-[#9A5533] peach:text-[#FDF4EA]"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
