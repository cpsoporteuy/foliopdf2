import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="no-print animate-toast-in fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-amber-500/30 bg-[#151A22] px-4 py-2 text-xs font-medium text-amber-300 shadow-lg dark:bg-[#1D2430]"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span className="whitespace-nowrap">Sin conexión · Tus PDF locales siguen disponibles</span>
    </div>
  );
};
