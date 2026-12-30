import React from 'react';
import { X } from 'lucide-react';
import type { DocumentOutlineItem } from '../types';

interface OutlineSheetProps {
  open: boolean;
  onClose: () => void;
  outline: DocumentOutlineItem[];
  pageCount: number;
  currentPage: number;
  onJumpToSection: (item: DocumentOutlineItem) => void;
  onJumpToPage: (page: number) => void;
}

export const OutlineSheet: React.FC<OutlineSheetProps> = ({
  open,
  onClose,
  outline,
  pageCount,
  currentPage,
  onJumpToSection,
  onJumpToPage,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] md:items-center md:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Índice del documento"
        className="animate-sheet-up flex max-h-[78vh] w-full max-w-lg flex-col rounded-t-3xl bg-white text-[#14181F] shadow-2xl dark:bg-[#151A22] dark:text-[#E8ECF2] peach:bg-[#FDF4EA] peach:text-[#2E2018] md:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-[#14181F]/15 dark:bg-[#E8ECF2]/20 peach:bg-[#7A4E33]/25 md:hidden" />

        <div className="flex items-center justify-between border-b border-[#14181F]/8 px-5 py-3 dark:border-[#E8ECF2]/8 peach:border-[#7A4E33]/12">
          <h2 className="text-base font-semibold">Índice del documento</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar índice"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#5A6475] transition-colors hover:bg-[#ECEFF4] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:bg-[#1D2430] dark:hover:text-[#E8ECF2] peach:text-[#705545] peach:hover:bg-[#ECD8C5] peach:hover:text-[#2E2018]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-3 py-3 pb-safe">
          {outline.length > 0 ? (
            <div className="divide-y divide-[#14181F]/6 dark:divide-[#E8ECF2]/6 peach:divide-[#7A4E33]/10">
              {outline.map((item) => {
                const isActive = item.page === currentPage;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onJumpToSection(item);
                      onClose();
                    }}
                    className={`flex min-h-[48px] w-full items-center justify-between gap-4 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#ECEFF4] dark:hover:bg-[#1D2430] peach:hover:bg-[#ECD8C5] ${
                      item.level === 2 ? 'pl-7' : item.level === 3 ? 'pl-10' : ''
                    }`}
                  >
                    <span
                      className={`truncate text-sm ${
                        item.level === 1 ? 'font-semibold' : 'font-normal'
                      } ${isActive ? 'text-[#1D4ED8] dark:text-[#60A5FA] peach:text-[#9A5533]' : ''}`}
                    >
                      {item.text}
                    </span>
                    <span className="font-num shrink-0 text-xs text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">
                      {item.page}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="px-3 py-6 text-center">
              <p className="text-sm text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">
                No se detectaron títulos automáticos en este documento.
              </p>
              <p className="mt-2 text-xs text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">
                Ir directamente a una página:
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {Array.from({ length: Math.min(pageCount, 40) }, (_, idx) => idx + 1).map((page) => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => {
                      onJumpToPage(page);
                      onClose();
                    }}
                    className={`font-num min-h-[40px] min-w-[44px] rounded-xl text-sm font-medium transition-colors ${
                      page === currentPage
                        ? 'bg-[#1D4ED8] text-white dark:bg-[#60A5FA] dark:text-[#0E1116] peach:bg-[#9A5533] peach:text-[#FDF4EA]'
                        : 'bg-[#ECEFF4] text-[#14181F] hover:bg-[#DFE5EE] dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:hover:bg-[#273041] peach:bg-[#ECD8C5] peach:text-[#2E2018] peach:hover:bg-[#E2C8B0]'
                    }`}
                  >
                    {page}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
