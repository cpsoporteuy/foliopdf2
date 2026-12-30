import React, { useCallback, useEffect, useRef, useState } from 'react';
import type * as pdfjsLib from 'pdfjs-dist';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Contrast,
  List,
  Minus,
  MoreVertical,
  Pin,
  Plus,
  Search,
  Type,
  X,
} from 'lucide-react';
import type {
  DocumentOutlineItem,
  LiquidDocumentData,
  LiquidPreferences,
  PdfDocumentMeta,
  ReadMode,
  ThemeMode,
} from '../types';
import { cleanDisplayTitle } from '../utils/formatters';
import { extractLiquidDocument, loadPdfDocument } from '../utils/pdfEngine';
import { getDocumentById } from '../utils/pdfStorage';
import { LiquidControlsSheet } from './LiquidControlsSheet';
import { LiquidReader } from './LiquidReader';
import { OriginalPdfViewer } from './OriginalPdfViewer';
import { OutlineSheet } from './OutlineSheet';

interface ReaderViewProps {
  docMeta: PdfDocumentMeta;
  theme: ThemeMode;
  mode: ReadMode;
  onModeChange: (mode: ReadMode) => void;
  preferences: LiquidPreferences;
  onUpdatePreferences: (next: LiquidPreferences) => void;
  onResetPreferences: () => void;
  onOpenOptions: () => void;
  onTogglePin: (id: string) => void;
  onProgressChange: (id: string, page: number, mode: ReadMode, pageCount?: number) => void;
  onBack: () => void;
  onDocumentReady?: (docId: string) => void;
}

export const ReaderView: React.FC<ReaderViewProps> = ({
  docMeta,
  theme,
  mode,
  onModeChange,
  preferences,
  onUpdatePreferences,
  onResetPreferences,
  onOpenOptions,
  onTogglePin,
  onProgressChange,
  onBack,
  onDocumentReady,
}) => {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [liquidData, setLiquidData] = useState<LiquidDocumentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(docMeta.lastPage || 1);
  const [pageCount, setPageCount] = useState(docMeta.pageCount || 1);
  const [barsVisible, setBarsVisible] = useState(true);
  const [originalZoom, setOriginalZoom] = useState(1);

  const [controlsOpen, setControlsOpen] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [matchCount, setMatchCount] = useState(0);
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);

  const liquidScrollRef = useRef<HTMLDivElement | null>(null);
  const originalScrollRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const initialScrollDoneRef = useRef(false);

  // Load real PDF binary from IndexedDB and extract Liquid Mode structure
  useEffect(() => {
    let mounted = true;
    let destroyHandle: (() => Promise<void>) | null = null;
    initialScrollDoneRef.current = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const record = await getDocumentById(docMeta.id);
        if (!record) {
          throw new Error('No se encontró el archivo PDF en el almacenamiento local.');
        }
        const handle = await loadPdfDocument(record.data);
        destroyHandle = handle.destroy;
        if (!mounted) {
          await handle.destroy();
          return;
        }
        const proxy = handle.pdfDoc;
        setPdfDoc(proxy);
        setPageCount(proxy.numPages);
        const extracted = await extractLiquidDocument(proxy);
        if (!mounted) return;
        setLiquidData(extracted);
        if (record.pageCount !== proxy.numPages) {
          onProgressChange(docMeta.id, currentPage, mode, proxy.numPages);
        }
      } catch (err) {
        if (!mounted) return;
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudo abrir este PDF. Comprueba que el archivo no esté dañado.'
        );
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void load();

    return () => {
      mounted = false;
      if (destroyHandle) {
        void destroyHandle();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docMeta.id]);

  // Restore saved page position on initial load or when switching mode
  const jumpToPage = useCallback((targetPage: number, targetMode: ReadMode = mode) => {
    setCurrentPage(targetPage);
    requestAnimationFrame(() => {
      if (targetMode === 'liquid') {
        const container = liquidScrollRef.current;
        if (!container) return;
        const marker = container.querySelector<HTMLElement>(`[data-liquid-page="${targetPage}"]`);
        if (marker) {
          marker.scrollIntoView({ behavior: 'auto', block: 'start' });
        } else if (targetPage <= 1) {
          container.scrollTop = 0;
        }
      } else {
        const container = originalScrollRef.current;
        if (!container) return;
        const pageEl = container.querySelector<HTMLElement>(`[data-original-page="${targetPage}"]`);
        if (pageEl) {
          pageEl.scrollIntoView({ behavior: 'auto', block: 'start' });
        }
      }
    });
  }, [mode]);

  useEffect(() => {
    if (!loading && pdfDoc && !initialScrollDoneRef.current) {
      initialScrollDoneRef.current = true;
      if (docMeta.lastPage > 1) {
        jumpToPage(docMeta.lastPage, mode);
      }
      if (onDocumentReady) {
        const timer = window.setTimeout(() => {
          onDocumentReady(docMeta.id);
        }, 160);
        return () => window.clearTimeout(timer);
      }
    }
    return undefined;
  }, [loading, pdfDoc, docMeta.id, docMeta.lastPage, jumpToPage, mode, onDocumentReady]);

  // Persist reading progress
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onProgressChange(docMeta.id, currentPage, mode);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [docMeta.id, currentPage, mode, onProgressChange]);

  const handleModeSwitch = (nextMode: ReadMode) => {
    if (nextMode === mode) return;
    onModeChange(nextMode);
    setBarsVisible(true);
    window.setTimeout(() => jumpToPage(currentPage, nextMode), 60);
  };

  const handleJumpToSection = (item: DocumentOutlineItem) => {
    if (mode === 'liquid') {
      const container = liquidScrollRef.current;
      const el = container?.querySelector<HTMLElement>(`#block-${item.id}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setCurrentPage(item.page);
        return;
      }
    }
    jumpToPage(item.page, mode);
  };

  const handleOpenSearch = () => {
    if (mode === 'original') {
      onModeChange('liquid');
    }
    setSearchOpen(true);
    setBarsVisible(true);
    window.setTimeout(() => searchInputRef.current?.focus(), 60);
  };

  const handleCloseSearch = () => {
    setSearchOpen(false);
    setSearchQuery('');
    setMatchCount(0);
    setActiveMatchIndex(0);
  };

  const stepMatch = (delta: number) => {
    if (matchCount === 0) return;
    setActiveMatchIndex((prev) => (prev + delta + matchCount) % matchCount);
  };

  const progressPct = pageCount > 0 ? Math.min(100, Math.round((currentPage / pageCount) * 100)) : 0;
  const title = cleanDisplayTitle(docMeta.name);
  const scalePercent = Math.round(preferences.fontScale * 100);

  return (
    <div className="print-scroll-reset relative h-[100dvh] w-full overflow-hidden bg-[#F6F7F9] text-[#14181F] dark:bg-[#0E1116] dark:text-[#E8ECF2] peach:bg-[#F6E7D7] peach:text-[#2E2018]">
      {/* Top reader app bar (compact 56px, auto-hides on center tap) */}
      <header
        className={`pt-safe fixed left-0 right-0 top-0 z-30 border-b border-[#14181F]/8 bg-white/92 backdrop-blur-md transition-transform duration-200 dark:border-[#E8ECF2]/8 dark:bg-[#151A22]/92 peach:border-[#7A4E33]/12 peach:bg-[#FDF4EA]/94 ${
          barsVisible || searchOpen ? 'translate-y-0' : '-translate-y-full'
        }`}
      >
        {searchOpen ? (
          <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-2 sm:px-4">
            <button
              type="button"
              onClick={handleCloseSearch}
              aria-label="Cerrar búsqueda"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#5A6475] hover:bg-[#ECEFF4] dark:text-[#939FAE] dark:hover:bg-[#1D2430]"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="relative flex flex-1 items-center">
              <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#5A6475] dark:text-[#939FAE]" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setActiveMatchIndex(0);
                }}
                placeholder="Buscar en el documento..."
                className="h-10 w-full rounded-xl bg-[#ECEFF4] pl-9 pr-3 text-sm text-[#14181F] placeholder:text-[#5A6475] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:placeholder:text-[#939FAE] dark:focus:ring-[#60A5FA]"
              />
            </div>
            {searchQuery.trim().length >= 2 && (
              <span className="font-num shrink-0 px-1 text-xs font-medium text-[#5A6475] dark:text-[#939FAE]">
                {matchCount > 0 ? `${activeMatchIndex + 1}/${matchCount}` : '0'}
              </span>
            )}
            <button
              type="button"
              onClick={() => stepMatch(-1)}
              disabled={matchCount === 0}
              aria-label="Coincidencia anterior"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#14181F] hover:bg-[#ECEFF4] disabled:opacity-35 dark:text-[#E8ECF2] dark:hover:bg-[#1D2430]"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => stepMatch(1)}
              disabled={matchCount === 0}
              aria-label="Siguiente coincidencia"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#14181F] hover:bg-[#ECEFF4] disabled:opacity-35 dark:text-[#E8ECF2] dark:hover:bg-[#1D2430]"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Limpiar búsqueda"
                className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#5A6475] hover:bg-[#ECEFF4] sm:flex dark:text-[#939FAE] dark:hover:bg-[#1D2430]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        ) : (
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-1.5 sm:px-4">
            <div className="flex min-w-0 flex-1 items-center gap-1">
              <button
                type="button"
                onClick={onBack}
                aria-label="Volver a recientes"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#14181F] transition-colors hover:bg-[#ECEFF4] dark:text-[#E8ECF2] dark:hover:bg-[#1D2430]"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="truncate text-sm font-semibold sm:text-base">{title}</h1>
            </div>

            <div className="flex shrink-0 items-center">
              <button
                type="button"
                onClick={() => onTogglePin(docMeta.id)}
                aria-label={docMeta.pinned ? 'Quitar chincheta' : 'Anclar con chincheta'}
                title={docMeta.pinned ? 'Anclado' : 'Anclar documento'}
                className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors hover:bg-[#ECEFF4] dark:hover:bg-[#1D2430] ${
                  docMeta.pinned
                    ? 'text-[#1D4ED8] dark:text-[#60A5FA]'
                    : 'text-[#5A6475] dark:text-[#939FAE]'
                }`}
              >
                <Pin className={`h-[18px] w-[18px] ${docMeta.pinned ? 'fill-current' : ''}`} />
              </button>
              <button
                type="button"
                onClick={handleOpenSearch}
                aria-label="Buscar en el PDF"
                title="Buscar"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-[#5A6475] transition-colors hover:bg-[#ECEFF4] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:bg-[#1D2430] dark:hover:text-[#E8ECF2]"
              >
                <Search className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => setOutlineOpen(true)}
                aria-label="Índice y páginas"
                title="Índice"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-[#5A6475] transition-colors hover:bg-[#ECEFF4] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:bg-[#1D2430] dark:hover:text-[#E8ECF2]"
              >
                <List className="h-[19px] w-[19px]" />
              </button>
              <button
                type="button"
                onClick={onOpenOptions}
                aria-label="Opciones"
                title="Opciones"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-[#5A6475] transition-colors hover:bg-[#ECEFF4] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:bg-[#1D2430] dark:hover:text-[#E8ECF2]"
              >
                <MoreVertical className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main reader viewport */}
      <main className="print-scroll-reset h-full w-full">
        {error ? (
          <div className="flex h-full w-full flex-col items-center justify-center px-6 text-center">
            <h2 className="text-base font-semibold">No se pudo abrir el documento</h2>
            <p className="mt-2 max-w-sm text-sm text-[#5A6475] dark:text-[#939FAE]">{error}</p>
            <button
              type="button"
              onClick={onBack}
              className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#1D4ED8] px-5 text-sm font-semibold text-white dark:bg-[#60A5FA] dark:text-[#0E1116]"
            >
              Volver a la biblioteca
            </button>
          </div>
        ) : mode === 'liquid' ? (
          <LiquidReader
            data={liquidData}
            loading={loading}
            theme={theme}
            preferences={preferences}
            searchQuery={searchQuery}
            activeMatchIndex={activeMatchIndex}
            onMatchCountChange={setMatchCount}
            onVisiblePageChange={setCurrentPage}
            onPinchScale={(nextScale) => onUpdatePreferences({ ...preferences, fontScale: nextScale })}
            onToggleBars={() => setBarsVisible((v) => !v)}
            onSwitchToOriginal={() => handleModeSwitch('original')}
            scrollContainerRef={liquidScrollRef}
          />
        ) : (
          <OriginalPdfViewer
            pdfDoc={pdfDoc}
            zoom={originalZoom}
            invertColors={theme === 'dark' && preferences.invertOriginalInDark}
            tone={preferences.tone}
            theme={theme}
            onVisiblePageChange={setCurrentPage}
            onToggleBars={() => setBarsVisible((v) => !v)}
            scrollContainerRef={originalScrollRef}
          />
        )}
      </main>

      {/* Bottom thumb-zone toolbar (compact, <= 64px content height + progress hairline) */}
      <nav
        aria-label="Controles de lectura"
        className={`pb-safe fixed bottom-0 left-0 right-0 z-30 border-t border-[#14181F]/8 bg-white/94 backdrop-blur-md transition-transform duration-200 dark:border-[#E8ECF2]/8 dark:bg-[#151A22]/94 peach:border-[#7A4E33]/12 peach:bg-[#FDF4EA]/94 ${
          barsVisible ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        {/* Reading progress hairline */}
        <div className="h-[2px] w-full bg-[#14181F]/8 dark:bg-[#E8ECF2]/8 peach:bg-[#7A4E33]/12">
          <div
            className="h-full bg-[#1D4ED8] transition-[width] duration-200 dark:bg-[#60A5FA] peach:bg-[#9A5533]"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3 sm:px-4">
          {/* Liquid vs Original segmented switcher */}
          <div className="inline-flex shrink-0 items-center rounded-xl bg-[#ECEFF4] p-1 dark:bg-[#1D2430] peach:bg-[#ECD8C5]">
            <button
              type="button"
              onClick={() => handleModeSwitch('liquid')}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'liquid'
                  ? 'bg-white text-[#1D4ED8] shadow-xs dark:bg-[#0E1116] dark:text-[#60A5FA] peach:bg-[#FDF4EA] peach:text-[#9A5533]'
                  : 'text-[#5A6475] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:text-[#E8ECF2] peach:text-[#705545] peach:hover:text-[#2E2018]'
              }`}
            >
              Fluido
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('original')}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'original'
                  ? 'bg-white text-[#1D4ED8] shadow-xs dark:bg-[#0E1116] dark:text-[#60A5FA] peach:bg-[#FDF4EA] peach:text-[#9A5533]'
                  : 'text-[#5A6475] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:text-[#E8ECF2] peach:text-[#705545] peach:hover:text-[#2E2018]'
              }`}
            >
              Original
            </button>
          </div>

          {/* Contextual controls for active reading mode */}
          {mode === 'liquid' ? (
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  onUpdatePreferences({
                    ...preferences,
                    fontScale: Math.max(0.9, Math.round((preferences.fontScale - 0.1) * 100) / 100),
                  })
                }
                aria-label="Reducir letra"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#14181F] hover:bg-[#ECEFF4] dark:text-[#E8ECF2] dark:hover:bg-[#1D2430] peach:text-[#2E2018] peach:hover:bg-[#ECD8C5]"
              >
                <Minus className="h-4 w-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => setControlsOpen(true)}
                aria-label="Abrir ajustes de letra y lectura fluida"
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-[#ECEFF4] px-3 text-xs font-semibold text-[#14181F] transition-colors hover:bg-[#DFE5EE] dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:hover:bg-[#273041] peach:bg-[#ECD8C5] peach:text-[#2E2018] peach:hover:bg-[#E2C8B0] whitespace-nowrap"
              >
                <Type className="h-4 w-4 shrink-0" />
                <span className="font-num">{scalePercent} %</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdatePreferences({
                    ...preferences,
                    fontScale: Math.min(2.4, Math.round((preferences.fontScale + 0.1) * 100) / 100),
                  })
                }
                aria-label="Agrandar letra"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#14181F] hover:bg-[#ECEFF4] dark:text-[#E8ECF2] dark:hover:bg-[#1D2430] peach:text-[#2E2018] peach:hover:bg-[#ECD8C5]"
              >
                <Plus className="h-4 w-4 shrink-0" />
              </button>
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setOriginalZoom((z) => Math.max(0.75, Math.round((z - 0.25) * 100) / 100))}
                aria-label="Alejar"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#14181F] hover:bg-[#ECEFF4] dark:text-[#E8ECF2] dark:hover:bg-[#1D2430] peach:text-[#2E2018] peach:hover:bg-[#ECD8C5]"
              >
                <Minus className="h-4 w-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => setOriginalZoom(1)}
                className="font-num min-h-[40px] shrink-0 rounded-xl px-2 text-xs font-semibold text-[#5A6475] hover:bg-[#ECEFF4] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:bg-[#1D2430] dark:hover:text-[#E8ECF2] peach:text-[#705545] peach:hover:bg-[#ECD8C5] peach:hover:text-[#2E2018] whitespace-nowrap"
              >
                {Math.round(originalZoom * 100)} %
              </button>
              <button
                type="button"
                onClick={() => setOriginalZoom((z) => Math.min(2.5, Math.round((z + 0.25) * 100) / 100))}
                aria-label="Acercar"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#14181F] hover:bg-[#ECEFF4] dark:text-[#E8ECF2] dark:hover:bg-[#1D2430] peach:text-[#2E2018] peach:hover:bg-[#ECD8C5]"
              >
                <Plus className="h-4 w-4 shrink-0" />
              </button>
              {theme === 'dark' && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePreferences({
                      ...preferences,
                      invertOriginalInDark: !preferences.invertOriginalInDark,
                    })
                  }
                  aria-label={
                    preferences.invertOriginalInDark
                      ? 'Mostrar páginas blancas originales'
                      : 'Invertir páginas para lectura nocturna'
                  }
                  title={preferences.invertOriginalInDark ? 'Fondo nocturno activo' : 'Invertir fondo'}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    preferences.invertOriginalInDark
                      ? 'bg-[#60A5FA]/15 text-[#60A5FA]'
                      : 'text-[#939FAE] hover:bg-[#1D2430] hover:text-[#E8ECF2]'
                  }`}
                >
                  <Contrast className="h-4 w-4 shrink-0" />
                </button>
              )}
            </div>
          )}

          {/* Compact page indicator */}
          <button
            type="button"
            onClick={() => setOutlineOpen(true)}
            className="font-num hidden min-h-[40px] shrink-0 items-center rounded-xl px-2.5 text-xs font-medium text-[#5A6475] hover:bg-[#ECEFF4] hover:text-[#14181F] sm:inline-flex dark:text-[#939FAE] dark:hover:bg-[#1D2430] dark:hover:text-[#E8ECF2] peach:text-[#705545] peach:hover:bg-[#ECD8C5] peach:hover:text-[#2E2018] whitespace-nowrap"
          >
            {currentPage} / {pageCount}
          </button>
        </div>
      </nav>

      {/* Bottom sheets */}
      <LiquidControlsSheet
        open={controlsOpen}
        onClose={() => setControlsOpen(false)}
        preferences={preferences}
        onChange={onUpdatePreferences}
        onReset={onResetPreferences}
      />

      <OutlineSheet
        open={outlineOpen}
        onClose={() => setOutlineOpen(false)}
        outline={liquidData?.outline ?? []}
        pageCount={pageCount}
        currentPage={currentPage}
        onJumpToSection={handleJumpToSection}
        onJumpToPage={(p) => jumpToPage(p, mode)}
      />
    </div>
  );
};
