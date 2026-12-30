import React from 'react';
import { AlignJustify, AlignLeft, Minus, Plus, RotateCcw, X } from 'lucide-react';
import type { LiquidPreferences, LiquidTone } from '../types';

interface LiquidControlsSheetProps {
  open: boolean;
  onClose: () => void;
  preferences: LiquidPreferences;
  onChange: (next: LiquidPreferences) => void;
  onReset: () => void;
}

const LINE_HEIGHT_OPTIONS = [
  { label: 'Compacto', value: 1.42 },
  { label: 'Normal', value: 1.65 },
  { label: 'Amplio', value: 1.92 },
];

const SPACING_OPTIONS = [
  { label: 'Bajo', value: 0.7 },
  { label: 'Medio', value: 1.05 },
  { label: 'Amplio', value: 1.45 },
];

const TONE_OPTIONS: { label: string; value: LiquidTone; swatchClass: string }[] = [
  { label: 'Tema', value: 'theme', swatchClass: 'bg-[#ECEFF4] dark:bg-[#1D2430] border-[#14181F]/20 dark:border-[#E8ECF2]/20' },
  { label: 'Claro-beige', value: 'peach', swatchClass: 'bg-[#F6E7D7] border-[#9A6B4C]/35' },
  { label: 'Sepia', value: 'sepia', swatchClass: 'bg-[#F4ECD8] border-[#785A32]/30' },
  { label: 'Noche', value: 'soft-dark', swatchClass: 'bg-[#11151B] border-[#60A5FA]/40' },
];

export const LiquidControlsSheet: React.FC<LiquidControlsSheetProps> = ({
  open,
  onClose,
  preferences,
  onChange,
  onReset,
}) => {
  if (!open) return null;

  const percent = Math.round(preferences.fontScale * 100);
  const adjustFont = (delta: number) => {
    const next = Math.min(2.4, Math.max(0.9, Math.round((preferences.fontScale + delta) * 100) / 100));
    onChange({ ...preferences, fontScale: next });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] md:items-center md:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ajustes de lectura fluida"
        className="animate-sheet-up max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white px-5 pb-6 pt-3 text-[#14181F] shadow-2xl dark:bg-[#151A22] dark:text-[#E8ECF2] peach:bg-[#FDF4EA] peach:text-[#2E2018] md:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#14181F]/15 dark:bg-[#E8ECF2]/20 peach:bg-[#7A4E33]/25 md:hidden" />

        <div className="flex items-center justify-between gap-4 border-b border-[#14181F]/8 pb-3 dark:border-[#E8ECF2]/8 peach:border-[#7A4E33]/12">
          <h2 className="text-base font-semibold">Lectura fluida</h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onReset}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-[#5A6475] transition-colors hover:bg-[#ECEFF4] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:bg-[#1D2430] dark:hover:text-[#E8ECF2] peach:text-[#705545] peach:hover:bg-[#ECD8C5] peach:hover:text-[#2E2018] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              Restablecer
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar ajustes"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#5A6475] transition-colors hover:bg-[#ECEFF4] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:bg-[#1D2430] dark:hover:text-[#E8ECF2] peach:text-[#705545] peach:hover:bg-[#ECD8C5] peach:hover:text-[#2E2018]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="mt-5 space-y-6 pb-safe">
          {/* Font scale control */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-medium">Tamaño de letra</span>
              <span className="font-num text-sm font-semibold text-[#1D4ED8] dark:text-[#60A5FA] peach:text-[#9A5533]">
                {percent} %
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => adjustFont(-0.1)}
                disabled={preferences.fontScale <= 0.9}
                aria-label="Reducir tamaño de letra"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ECEFF4] text-[#14181F] transition-colors hover:bg-[#DFE5EE] disabled:opacity-40 dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:hover:bg-[#273041] peach:bg-[#ECD8C5] peach:text-[#2E2018]"
              >
                <Minus className="h-4 w-4 shrink-0" />
              </button>
              <input
                type="range"
                min={0.9}
                max={2.4}
                step={0.05}
                value={preferences.fontScale}
                onChange={(e) => onChange({ ...preferences, fontScale: parseFloat(e.target.value) })}
                aria-label="Deslizador de tamaño de letra"
                className="folio-slider w-full"
              />
              <button
                type="button"
                onClick={() => adjustFont(0.1)}
                disabled={preferences.fontScale >= 2.4}
                aria-label="Aumentar tamaño de letra"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ECEFF4] text-[#14181F] transition-colors hover:bg-[#DFE5EE] disabled:opacity-40 dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:hover:bg-[#273041] peach:bg-[#ECD8C5] peach:text-[#2E2018]"
              >
                <Plus className="h-4 w-4 shrink-0" />
              </button>
            </div>
          </div>

          {/* Font family + Alignment row */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <span className="mb-2 block text-sm font-medium">Tipografía</span>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#ECEFF4] p-1 dark:bg-[#1D2430] peach:bg-[#ECD8C5]">
                <button
                  type="button"
                  onClick={() => onChange({ ...preferences, fontFamily: 'sans' })}
                  className={`min-h-[40px] min-w-0 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    preferences.fontFamily === 'sans'
                      ? 'bg-white text-[#14181F] shadow-xs dark:bg-[#0E1116] dark:text-[#E8ECF2] peach:bg-[#FDF4EA] peach:text-[#2E2018]'
                      : 'text-[#5A6475] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:text-[#E8ECF2] peach:text-[#705545]'
                  }`}
                >
                  Sans
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...preferences, fontFamily: 'serif' })}
                  className={`font-reading-serif min-h-[40px] min-w-0 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    preferences.fontFamily === 'serif'
                      ? 'bg-white text-[#14181F] shadow-xs dark:bg-[#0E1116] dark:text-[#E8ECF2] peach:bg-[#FDF4EA] peach:text-[#2E2018]'
                      : 'text-[#5A6475] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:text-[#E8ECF2] peach:text-[#705545]'
                  }`}
                >
                  Serif
                </button>
              </div>
            </div>

            <div>
              <span className="mb-2 block text-sm font-medium">Alineación</span>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#ECEFF4] p-1 dark:bg-[#1D2430] peach:bg-[#ECD8C5]">
                <button
                  type="button"
                  onClick={() => onChange({ ...preferences, align: 'left' })}
                  aria-label="Alinear a la izquierda"
                  className={`flex min-h-[40px] items-center justify-center rounded-lg transition-colors ${
                    preferences.align === 'left'
                      ? 'bg-white text-[#14181F] shadow-xs dark:bg-[#0E1116] dark:text-[#E8ECF2] peach:bg-[#FDF4EA] peach:text-[#2E2018]'
                      : 'text-[#5A6475] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:text-[#E8ECF2] peach:text-[#705545]'
                  }`}
                >
                  <AlignLeft className="h-4 w-4 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...preferences, align: 'justify' })}
                  aria-label="Justificar texto"
                  className={`flex min-h-[40px] items-center justify-center rounded-lg transition-colors ${
                    preferences.align === 'justify'
                      ? 'bg-white text-[#14181F] shadow-xs dark:bg-[#0E1116] dark:text-[#E8ECF2] peach:bg-[#FDF4EA] peach:text-[#2E2018]'
                      : 'text-[#5A6475] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:text-[#E8ECF2] peach:text-[#705545]'
                  }`}
                >
                  <AlignJustify className="h-4 w-4 shrink-0" />
                </button>
              </div>
            </div>
          </div>

          {/* Line height */}
          <div>
            <span className="mb-2 block text-sm font-medium">Interlineado</span>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#ECEFF4] p-1 dark:bg-[#1D2430] peach:bg-[#ECD8C5]">
              {LINE_HEIGHT_OPTIONS.map((opt) => {
                const active = Math.abs(preferences.lineHeight - opt.value) < 0.08;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => onChange({ ...preferences, lineHeight: opt.value })}
                    className={`min-h-[40px] min-w-0 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#14181F] shadow-xs dark:bg-[#0E1116] dark:text-[#E8ECF2] peach:bg-[#FDF4EA] peach:text-[#2E2018]'
                        : 'text-[#5A6475] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:text-[#E8ECF2] peach:text-[#705545]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Paragraph spacing */}
          <div>
            <span className="mb-2 block text-sm font-medium">Espacio entre párrafos</span>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#ECEFF4] p-1 dark:bg-[#1D2430] peach:bg-[#ECD8C5]">
              {SPACING_OPTIONS.map((opt) => {
                const active = Math.abs(preferences.paragraphSpacing - opt.value) < 0.1;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => onChange({ ...preferences, paragraphSpacing: opt.value })}
                    className={`min-h-[40px] min-w-0 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#14181F] shadow-xs dark:bg-[#0E1116] dark:text-[#E8ECF2] peach:bg-[#FDF4EA] peach:text-[#2E2018]'
                        : 'text-[#5A6475] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:text-[#E8ECF2] peach:text-[#705545]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reading surface tone */}
          <div>
            <span className="mb-2 block text-sm font-medium">Fondo de página</span>
            <div className="grid grid-cols-2 gap-2">
              {TONE_OPTIONS.map((opt) => {
                const active = preferences.tone === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChange({ ...preferences, tone: opt.value })}
                    className={`flex min-h-[44px] min-w-0 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[#1D4ED8] bg-[#1D4ED8]/8 text-[#1D4ED8] dark:border-[#60A5FA] dark:bg-[#60A5FA]/12 dark:text-[#60A5FA] peach:border-[#9A5533] peach:bg-[#9A5533]/12 peach:text-[#9A5533]'
                        : 'border-[#14181F]/10 text-[#5A6475] hover:bg-[#ECEFF4] dark:border-[#E8ECF2]/10 dark:text-[#939FAE] dark:hover:bg-[#1D2430] peach:border-[#7A4E33]/15 peach:text-[#705545] peach:hover:bg-[#ECD8C5]'
                    }`}
                  >
                    <span className={`h-3.5 w-3.5 shrink-0 rounded-full border ${opt.swatchClass}`} />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
