import React, { useState } from 'react';
import {
  ArrowLeft,
  FileText,
  Folder,
  FolderOpen,
  Moon,
  Printer,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  SunDim,
  X,
} from 'lucide-react';
import type { LiquidPreferences, PdfDocumentMeta, ReadMode, ThemeMode } from '../types';
import { cleanDisplayTitle, formatFileSize } from '../utils/formatters';
import { FolioLogo } from './FolioLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface OptionsSheetProps {
  open: boolean;
  onClose: () => void;
  theme: ThemeMode;
  onSetTheme: (theme: ThemeMode) => void;
  preferences: LiquidPreferences;
  onUpdatePreferences: (next: LiquidPreferences) => void;
  onResetPreferences: () => void;
  hasActiveDoc: boolean;
  activeMode?: ReadMode;
  onChangeActiveMode?: (mode: ReadMode) => void;
  onOpenFilePicker: () => void;
  onOpenFolder: () => void;
  onPrint: () => void;
  onSelectDocToPrint: (doc: PdfDocumentMeta) => void;
  onShare: () => void;
  documents: PdfDocumentMeta[];
  totalStorageBytes: number;
  onRestoreSamples: () => void;
  onStartTour: () => void;
}

type OptionsTab = 'options' | 'about' | 'print-pick';

export const SettingsSheet: React.FC<OptionsSheetProps> = ({
  open,
  onClose,
  theme,
  onSetTheme,
  preferences,
  onUpdatePreferences,
  onResetPreferences,
  hasActiveDoc,
  activeMode,
  onChangeActiveMode,
  onOpenFilePicker,
  onOpenFolder,
  onPrint,
  onSelectDocToPrint,
  onShare,
  documents,
  totalStorageBytes,
  onRestoreSamples,
  onStartTour,
}) => {
  const [tab, setTab] = useState<OptionsTab>('options');

  if (!open) return null;

  const fontPercent = Math.round(preferences.fontScale * 100);
  const currentMode = hasActiveDoc && activeMode ? activeMode : preferences.defaultMode;
  const documentCount = documents.length;

  const handleClose = () => {
    setTab('options');
    onClose();
  };

  const handleModeSelect = (nextMode: ReadMode) => {
    onUpdatePreferences({ ...preferences, defaultMode: nextMode });
    if (hasActiveDoc && onChangeActiveMode) {
      onChangeActiveMode(nextMode);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px] md:items-center md:p-6"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Opciones y acerca de FolioPDF"
        className="animate-sheet-up flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl bg-white text-[#14181F] shadow-2xl dark:bg-[#151A22] dark:text-[#E8ECF2] peach:bg-[#FDF4EA] peach:text-[#2E2018] md:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-[#14181F]/15 dark:bg-[#E8ECF2]/20 peach:bg-[#7A4E33]/25 md:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-3">
          {tab === 'print-pick' ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTab('options')}
                aria-label="Volver a opciones"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#5A6475] hover:bg-[#ECEFF4] dark:text-[#939FAE] dark:hover:bg-[#1D2430] peach:text-[#705545] peach:hover:bg-[#ECD8C5]"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <span className="text-sm font-semibold">Elige un PDF para imprimir</span>
            </div>
          ) : (
            <div className="inline-flex items-center rounded-xl bg-[#ECEFF4] p-1 dark:bg-[#1D2430] peach:bg-[#ECD8C5]">
              <button
                type="button"
                onClick={() => setTab('options')}
                className={`min-h-[38px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === 'options'
                    ? 'bg-white text-[#14181F] shadow-xs dark:bg-[#0E1116] dark:text-[#E8ECF2] peach:bg-[#FDF4EA] peach:text-[#2E2018]'
                    : 'text-[#5A6475] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:text-[#E8ECF2] peach:text-[#705545]'
                }`}
              >
                Opciones
              </button>
              <button
                type="button"
                onClick={() => setTab('about')}
                className={`min-h-[38px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === 'about'
                    ? 'bg-white text-[#14181F] shadow-xs dark:bg-[#0E1116] dark:text-[#E8ECF2] peach:bg-[#FDF4EA] peach:text-[#2E2018]'
                    : 'text-[#5A6475] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:text-[#E8ECF2] peach:text-[#705545]'
                }`}
              >
                Acerca de
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar opciones"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#5A6475] transition-colors hover:bg-[#ECEFF4] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:bg-[#1D2430] dark:hover:text-[#E8ECF2] peach:text-[#705545] peach:hover:bg-[#ECD8C5] peach:hover:text-[#2E2018]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto border-t border-[#14181F]/8 px-5 py-5 pb-safe dark:border-[#E8ECF2]/8 peach:border-[#7A4E33]/12">
          {tab === 'print-pick' ? (
            <div className="space-y-2">
              {documents.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">
                  No tienes documentos guardados todavía.
                </p>
              ) : (
                documents.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => {
                      setTab('options');
                      onClose();
                      onSelectDocToPrint(doc);
                    }}
                    className="flex min-h-[56px] w-full items-center gap-3 rounded-2xl border border-[#14181F]/8 bg-[#F6F7F9] px-3.5 py-2.5 text-left transition-colors hover:bg-[#ECEFF4] dark:border-[#E8ECF2]/8 dark:bg-[#0E1116] dark:hover:bg-[#1D2430] peach:border-[#7A4E33]/12 peach:bg-[#F6E7D7] peach:hover:bg-[#ECD8C5]"
                  >
                    <Printer className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-[#60A5FA] peach:text-[#9A5533]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{cleanDisplayTitle(doc.name)}</p>
                      <p className="font-num text-xs text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">
                        {doc.pageCount} {doc.pageCount === 1 ? 'pág.' : 'págs.'} · {formatFileSize(doc.size)}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          ) : tab === 'options' ? (
            <div className="space-y-6">
              {/* Quick Actions: Abrir, Carpeta, Imprimir, Compartir */}
              <div>
                <span className="mb-2.5 block text-sm font-medium">Acciones rápidas</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      onOpenFilePicker();
                    }}
                    className="flex min-h-[54px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl bg-[#ECEFF4] px-2 py-2 text-xs font-semibold text-[#14181F] transition-colors hover:bg-[#DFE5EE] dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:hover:bg-[#273041] peach:bg-[#ECD8C5] peach:text-[#2E2018] peach:hover:bg-[#E2C8B0] whitespace-nowrap"
                  >
                    <FolderOpen className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-[#60A5FA] peach:text-[#9A5533]" />
                    <span>Abrir</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      onOpenFolder();
                    }}
                    className="flex min-h-[54px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl bg-[#ECEFF4] px-2 py-2 text-xs font-semibold text-[#14181F] transition-colors hover:bg-[#DFE5EE] dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:hover:bg-[#273041] peach:bg-[#ECD8C5] peach:text-[#2E2018] peach:hover:bg-[#E2C8B0] whitespace-nowrap"
                  >
                    <Folder className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-[#60A5FA] peach:text-[#9A5533]" />
                    <span>Carpeta</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (hasActiveDoc) {
                        handleClose();
                        onPrint();
                      } else {
                        setTab('print-pick');
                      }
                    }}
                    className="flex min-h-[54px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl bg-[#ECEFF4] px-2 py-2 text-xs font-semibold text-[#14181F] transition-colors hover:bg-[#DFE5EE] dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:hover:bg-[#273041] peach:bg-[#ECD8C5] peach:text-[#2E2018] peach:hover:bg-[#E2C8B0] whitespace-nowrap"
                  >
                    <Printer className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-[#60A5FA] peach:text-[#9A5533]" />
                    <span>Imprimir</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      onShare();
                    }}
                    className="flex min-h-[54px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl bg-[#ECEFF4] px-2 py-2 text-xs font-semibold text-[#14181F] transition-colors hover:bg-[#DFE5EE] dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:hover:bg-[#273041] peach:bg-[#ECD8C5] peach:text-[#2E2018] peach:hover:bg-[#E2C8B0] whitespace-nowrap"
                  >
                    <Share2 className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-[#60A5FA] peach:text-[#9A5533]" />
                    <span>Compartir</span>
                  </button>
                </div>
              </div>

              {/* Theme mode: Oscuro, Claro, Claro-Beige */}
              <div>
                <span className="mb-2 block text-sm font-medium">Modo de pantalla</span>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#ECEFF4] p-1 dark:bg-[#1D2430] peach:bg-[#ECD8C5]">
                  <button
                    type="button"
                    onClick={() => onSetTheme('dark')}
                    className={`flex min-h-[42px] min-w-0 items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-2 sm:text-xs whitespace-nowrap ${
                      theme === 'dark'
                        ? 'bg-white text-[#14181F] shadow-xs dark:bg-[#0E1116] dark:text-[#E8ECF2]'
                        : 'text-[#5A6475] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:text-[#E8ECF2] peach:text-[#705545] peach:hover:text-[#2E2018]'
                    }`}
                  >
                    <Moon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Oscuro</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetTheme('light')}
                    className={`flex min-h-[42px] min-w-0 items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-2 sm:text-xs whitespace-nowrap ${
                      theme === 'light'
                        ? 'bg-white text-[#14181F] shadow-xs dark:bg-[#0E1116] dark:text-[#E8ECF2]'
                        : 'text-[#5A6475] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:text-[#E8ECF2] peach:text-[#705545] peach:hover:text-[#2E2018]'
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Claro</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetTheme('peach')}
                    className={`flex min-h-[42px] min-w-0 items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-2 sm:text-xs whitespace-nowrap ${
                      theme === 'peach'
                        ? 'bg-[#FDF4EA] text-[#2E2018] shadow-xs'
                        : 'text-[#5A6475] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:text-[#E8ECF2] peach:text-[#705545] peach:hover:text-[#2E2018]'
                    }`}
                  >
                    <SunDim className="h-3.5 w-3.5 shrink-0 text-[#9A5533]" />
                    <span className="truncate">Claro-Beige</span>
                  </button>
                </div>
              </div>

              {/* Reading mode */}
              <div>
                <span className="mb-2 block text-sm font-medium">
                  {hasActiveDoc ? 'Modo de lectura actual' : 'Modo de lectura predeterminado'}
                </span>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#ECEFF4] p-1 dark:bg-[#1D2430] peach:bg-[#ECD8C5]">
                  {([
                    { value: 'liquid', label: 'Modo fluido' },
                    { value: 'original', label: 'Modo original' },
                  ] as { value: ReadMode; label: string }[]).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleModeSelect(opt.value)}
                      className={`min-h-[42px] min-w-0 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                        currentMode === opt.value
                          ? 'bg-white text-[#1D4ED8] shadow-xs dark:bg-[#0E1116] dark:text-[#60A5FA] peach:bg-[#FDF4EA] peach:text-[#9A5533]'
                          : 'text-[#5A6475] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:text-[#E8ECF2] peach:text-[#705545] peach:hover:text-[#2E2018]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Default font scale */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-medium">Tamaño de letra</span>
                  <span className="font-num text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] peach:text-[#9A5533]">
                    {fontPercent} %
                  </span>
                </div>
                <input
                  type="range"
                  min={0.9}
                  max={2.4}
                  step={0.05}
                  value={preferences.fontScale}
                  onChange={(e) =>
                    onUpdatePreferences({
                      ...preferences,
                      fontScale: parseFloat(e.target.value),
                    })
                  }
                  aria-label="Tamaño de letra"
                  className="folio-slider w-full"
                />
              </div>

              {/* Typography choice */}
              <div>
                <span className="mb-2 block text-sm font-medium">Tipografía en modo fluido</span>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#ECEFF4] p-1 dark:bg-[#1D2430] peach:bg-[#ECD8C5]">
                  <button
                    type="button"
                    onClick={() => onUpdatePreferences({ ...preferences, fontFamily: 'sans' })}
                    className={`min-h-[42px] min-w-0 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      preferences.fontFamily === 'sans'
                        ? 'bg-white text-[#14181F] shadow-xs dark:bg-[#0E1116] dark:text-[#E8ECF2] peach:bg-[#FDF4EA] peach:text-[#2E2018]'
                        : 'text-[#5A6475] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:text-[#E8ECF2] peach:text-[#705545] peach:hover:text-[#2E2018]'
                    }`}
                  >
                    Sans moderna
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdatePreferences({ ...preferences, fontFamily: 'serif' })}
                    className={`font-reading-serif min-h-[42px] min-w-0 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      preferences.fontFamily === 'serif'
                        ? 'bg-white text-[#14181F] shadow-xs dark:bg-[#0E1116] dark:text-[#E8ECF2] peach:bg-[#FDF4EA] peach:text-[#2E2018]'
                        : 'text-[#5A6475] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:text-[#E8ECF2] peach:text-[#705545] peach:hover:text-[#2E2018]'
                    }`}
                  >
                    Serif clásica
                  </button>
                </div>
              </div>

              {/* Night-mode PDF inversion toggle */}
              <div className="flex items-center justify-between gap-4 border-t border-[#14181F]/8 pt-5 dark:border-[#E8ECF2]/8 peach:border-[#7A4E33]/12">
                <div className="min-w-0">
                  <p className="text-sm font-medium">Invertir páginas en modo oscuro</p>
                  <p className="mt-0.5 text-xs text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">
                    Suaviza el fondo blanco al leer en modo original
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.invertOriginalInDark}
                  aria-label="Invertir páginas en modo oscuro"
                  onClick={() =>
                    onUpdatePreferences({
                      ...preferences,
                      invertOriginalInDark: !preferences.invertOriginalInDark,
                    })
                  }
                  className={`relative flex h-7 w-12 shrink-0 items-center rounded-full px-1 transition-colors ${
                    preferences.invertOriginalInDark
                      ? 'bg-[#1D4ED8] dark:bg-[#60A5FA] peach:bg-[#9A5533]'
                      : 'bg-[#14181F]/20 dark:bg-[#E8ECF2]/20 peach:bg-[#7A4E33]/25'
                  }`}
                >
                  <span
                    className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform dark:bg-[#0E1116] peach:bg-[#FDF4EA] ${
                      preferences.invertOriginalInDark ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Local storage summary & actions */}
              <div className="border-t border-[#14181F]/8 pt-5 dark:border-[#E8ECF2]/8 peach:border-[#7A4E33]/12">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">Almacenamiento local</p>
                    <p className="font-num mt-0.5 text-xs text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">
                      {documentCount} {documentCount === 1 ? 'archivo' : 'archivos'} · {formatFileSize(totalStorageBytes)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onRestoreSamples}
                    className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#ECEFF4] px-3.5 text-xs font-semibold text-[#14181F] transition-colors hover:bg-[#DFE5EE] dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:hover:bg-[#273041] peach:bg-[#ECD8C5] peach:text-[#2E2018] peach:hover:bg-[#E2C8B0] whitespace-nowrap"
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                    <span>Ejemplos</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onResetPreferences}
                  className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#14181F]/10 px-4 text-xs font-semibold text-[#5A6475] transition-colors hover:bg-[#ECEFF4] hover:text-[#14181F] dark:border-[#E8ECF2]/10 dark:text-[#939FAE] dark:hover:bg-[#1D2430] dark:hover:text-[#E8ECF2] peach:border-[#7A4E33]/18 peach:text-[#705545] peach:hover:bg-[#ECD8C5] peach:hover:text-[#2E2018] whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  <span>Restablecer preferencias de lectura</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center gap-4">
                <FolioLogo className="h-14 w-14 shrink-0 rounded-2xl shadow-sm" />
                <div>
                  <h2 className="text-lg font-bold tracking-tight">FolioPDF</h2>
                  <p className="mt-0.5 text-xs text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">
                    Versión 1.0 · Lector PDF para Android
                  </p>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">
                Lector limpio diseñado para leer cómodamente desde el teléfono. Reorganiza el texto de tus documentos en modo fluido ampliable, recuerda tus últimas descargas y te permite anclar tus favoritos con una chincheta.
              </p>

              <div className="divide-y divide-[#14181F]/8 border-y border-[#14181F]/8 text-sm dark:divide-[#E8ECF2]/8 dark:border-[#E8ECF2]/8 peach:divide-[#7A4E33]/12 peach:border-[#7A4E33]/12">
                <div className="flex items-center justify-between gap-4 py-3">
                  <span className="text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">Contacto del autor</span>
                  <a
                    href="mailto:cpsoporteuy@gmail.com"
                    className="truncate font-medium text-[#1D4ED8] hover:underline dark:text-[#60A5FA] peach:text-[#9A5533]"
                  >
                    cpsoporteuy@gmail.com
                  </a>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">Modo oscuro</span>
                  <span className="font-medium">Predeterminado</span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">Lectura fluida</span>
                  <span className="font-num font-medium">90 % – 240 %</span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">Uso sin conexión</span>
                  <span className="font-medium">Disponible</span>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl bg-[#ECEFF4]/80 p-3.5 text-xs leading-relaxed text-[#5A6475] dark:bg-[#1D2430]/75 dark:text-[#939FAE] peach:bg-[#ECD8C5]/75 peach:text-[#705545]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-[#60A5FA] peach:text-[#9A5533]" />
                <span>
                  Privacidad local: tus archivos PDF se leen y guardan directamente en tu dispositivo. No se envían ni se almacenan en servidores externos.
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onStartTour();
                  }}
                  className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#ECEFF4] px-4 text-xs font-semibold text-[#14181F] transition-colors hover:bg-[#DFE5EE] dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:hover:bg-[#273041] peach:bg-[#ECD8C5] peach:text-[#2E2018] peach:hover:bg-[#E2C8B0] whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8] dark:text-[#60A5FA] peach:text-[#9A5533]" />
                  <span>Ver guía rápida</span>
                </button>
                <PWAInstallButton alwaysShowLabel />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
