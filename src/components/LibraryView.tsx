import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  FileText,
  Folder,
  FolderOpen,
  Moon,
  MoreVertical,
  Pin,
  RotateCcw,
  Search,
  Sun,
  SunDim,
  Trash2,
  X,
} from 'lucide-react';
import type { PdfDocumentMeta, ThemeMode } from '../types';
import { cleanDisplayTitle, formatFileSize, formatRelativeDate } from '../utils/formatters';
import { FolioLogo } from './FolioLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface LibraryViewProps {
  documents: PdfDocumentMeta[];
  loading: boolean;
  theme: ThemeMode;
  importing: boolean;
  onToggleTheme: () => void;
  onOpenOptions: () => void;
  onOpenFilePicker: () => void;
  onOpenFolder: (doc: PdfDocumentMeta) => void;
  onOpenDocument: (doc: PdfDocumentMeta) => void;
  onTogglePin: (id: string) => void;
  onDeleteDocument: (id: string) => void;
  onImportFiles: (files: FileList | File[]) => void;
  onRestoreSamples: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = React.memo(({
  documents,
  loading,
  theme,
  importing,
  onToggleTheme,
  onOpenOptions,
  onOpenFilePicker,
  onOpenFolder,
  onOpenDocument,
  onTogglePin,
  onDeleteDocument,
  onImportFiles,
  onRestoreSamples,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [docToDelete, setDocToDelete] = useState<PdfDocumentMeta | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  // `documents` is already maintained sorted (pinned first, newest downloadedAt first),
  // so a single linear pass avoids redundant array allocations and sorts.
  const orderedDocs = useMemo(() => {
    if (!normalizedQuery) return documents;
    return documents.filter(
      (doc) =>
        doc.name.toLowerCase().includes(normalizedQuery) ||
        cleanDisplayTitle(doc.name).toLowerCase().includes(normalizedQuery)
    );
  }, [documents, normalizedQuery]);
  const totalFiltered = orderedDocs.length;

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onImportFiles(e.dataTransfer.files);
    }
  };

  const renderDocRow = (doc: PdfDocumentMeta, index: number) => {
    const title = cleanDisplayTitle(doc.name);
    const hasProgress = doc.lastPage > 1 && doc.pageCount > 1;
    const progressPct = hasProgress ? Math.min(100, Math.round((doc.lastPage / doc.pageCount) * 100)) : 0;

    return (
      <div
        key={doc.id}
        className="group relative flex min-h-[76px] items-center gap-3 rounded-2xl border border-[#14181F]/8 bg-white px-3.5 py-3 transition-colors hover:border-[#14181F]/16 hover:bg-[#FAFBFD] dark:border-[#E8ECF2]/8 dark:bg-[#151A22] dark:hover:border-[#E8ECF2]/16 dark:hover:bg-[#19202B] peach:border-[#7A4E33]/12 peach:bg-[#FDF4EA] peach:hover:border-[#7A4E33]/22 peach:hover:bg-[#FBF0E3]"
      >
        <button
          type="button"
          data-tour={index === 0 ? 'doc-card' : undefined}
          onClick={() => onOpenDocument(doc)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] dark:focus-visible:ring-[#60A5FA]"
        >
          <div
            className={`flex h-12 w-10 shrink-0 flex-col items-center justify-center rounded-xl transition-colors ${
              doc.pinned
                ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:bg-[#60A5FA]/14 dark:text-[#60A5FA] peach:bg-[#9A5533]/14 peach:text-[#9A5533]'
                : 'bg-[#ECEFF4] text-[#5A6475] dark:bg-[#1D2430] dark:text-[#939FAE] peach:bg-[#ECD8C5] peach:text-[#705545]'
            }`}
          >
            <FileText className="h-5 w-5" />
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[15px] font-semibold leading-snug text-[#14181F] dark:text-[#E8ECF2] peach:text-[#2E2018]">
              {title}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">
              <span className="font-num whitespace-nowrap">
                {doc.pageCount} {doc.pageCount === 1 ? 'pág.' : 'págs.'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-num whitespace-nowrap">{formatFileSize(doc.size)}</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">{formatRelativeDate(doc.downloadedAt)}</span>
              {doc.folderName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="max-w-[110px] truncate">{doc.folderName}</span>
                </>
              )}
              {hasProgress && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-num whitespace-nowrap text-[#1D4ED8] dark:text-[#60A5FA] peach:text-[#9A5533]">
                    Pág. {doc.lastPage}
                  </span>
                </>
              )}
            </div>
            {hasProgress && (
              <div className="mt-2 h-[2px] w-full max-w-[160px] overflow-hidden rounded-full bg-[#14181F]/8 dark:bg-[#E8ECF2]/8 peach:bg-[#7A4E33]/14">
                <div
                  className="h-full rounded-full bg-[#1D4ED8] dark:bg-[#60A5FA] peach:bg-[#9A5533]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}
          </div>
        </button>

        {/* Actions: Chincheta (Pin), Abrir carpeta & Eliminar */}
        <div
          data-tour={index === 0 ? 'doc-actions' : undefined}
          className="flex shrink-0 items-center"
        >
          <button
            type="button"
            onClick={() => onTogglePin(doc.id)}
            aria-label={doc.pinned ? `Desanclar ${title}` : `Anclar ${title} con chincheta`}
            title={doc.pinned ? 'Quitar chincheta' : 'Anclar arriba'}
            className={`flex h-10 w-9 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] sm:w-10 dark:focus-visible:ring-[#60A5FA] ${
              doc.pinned
                ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] hover:bg-[#1D4ED8]/16 dark:bg-[#60A5FA]/14 dark:text-[#60A5FA] dark:hover:bg-[#60A5FA]/20 peach:bg-[#9A5533]/14 peach:text-[#9A5533]'
                : 'text-[#5A6475] hover:bg-[#ECEFF4] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:bg-[#1D2430] dark:hover:text-[#E8ECF2] peach:text-[#705545] peach:hover:bg-[#ECD8C5] peach:hover:text-[#2E2018]'
            }`}
          >
            <Pin className={`h-[17px] w-[17px] ${doc.pinned ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => onOpenFolder(doc)}
            aria-label={`Abrir carpeta de ${title}`}
            title="Abrir carpeta del archivo"
            className="flex h-10 w-9 items-center justify-center rounded-xl text-[#5A6475] transition-colors hover:bg-[#ECEFF4] hover:text-[#14181F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] sm:w-10 dark:text-[#939FAE] dark:hover:bg-[#1D2430] dark:hover:text-[#E8ECF2] dark:focus-visible:ring-[#60A5FA] peach:text-[#705545] peach:hover:bg-[#ECD8C5] peach:hover:text-[#2E2018]"
          >
            <Folder className="h-[17px] w-[17px]" />
          </button>

          <button
            type="button"
            onClick={() => setDocToDelete(doc)}
            aria-label={`Eliminar ${title}`}
            title="Eliminar documento"
            className="flex h-10 w-9 items-center justify-center rounded-xl text-[#5A6475]/80 transition-colors hover:bg-[#ECEFF4] hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 sm:w-10 dark:text-[#939FAE]/80 dark:hover:bg-[#1D2430] dark:hover:text-red-400 peach:text-[#705545]/80 peach:hover:bg-[#ECD8C5] peach:hover:text-red-700"
          >
            <Trash2 className="h-[17px] w-[17px]" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className="relative min-h-[100dvh] bg-[#F6F7F9] text-[#14181F] dark:bg-[#0E1116] dark:text-[#E8ECF2] peach:bg-[#F6E7D7] peach:text-[#2E2018]"
      onDragEnter={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragActive(false);
      }}
      onDrop={handleDrop}
    >
      {/* Drag & drop overlay */}
      {dragActive && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1116]/75 p-6 backdrop-blur-sm"
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
        >
          <div className="flex w-full max-w-md flex-col items-center justify-center rounded-3xl border-2 border-dashed border-[#60A5FA] bg-[#151A22] px-8 py-14 text-center text-[#E8ECF2]">
            <FolderOpen className="h-10 w-10 text-[#60A5FA]" />
            <p className="mt-4 text-base font-semibold">Suelta tus archivos PDF aquí</p>
            <p className="mt-1 text-sm text-[#939FAE]">
              Se añadirán a tu lista de recientes para leerlos sin conexión
            </p>
          </div>
        </div>
      )}

      {/* Clean compact top bar (56px sticky) */}
      <header className="pt-safe sticky top-0 z-30 border-b border-[#14181F]/8 bg-[#F6F7F9]/92 backdrop-blur-md dark:border-[#E8ECF2]/8 dark:bg-[#0E1116]/92 peach:border-[#7A4E33]/12 peach:bg-[#F6E7D7]/94">
        {searchOpen ? (
          <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-2 sm:px-4">
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery('');
              }}
              aria-label="Cerrar búsqueda"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#5A6475] transition-colors hover:bg-[#ECEFF4] hover:text-[#14181F] dark:text-[#939FAE] dark:hover:bg-[#1D2430] dark:hover:text-[#E8ECF2]"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A6475] dark:text-[#939FAE]" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setSearchOpen(false);
                    setSearchQuery('');
                  }
                }}
                placeholder="Buscar PDF por nombre..."
                className="h-10 w-full rounded-xl bg-[#ECEFF4] pl-9 pr-9 text-sm text-[#14181F] placeholder:text-[#5A6475] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:placeholder:text-[#939FAE] dark:focus:ring-[#60A5FA]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#5A6475] hover:bg-white/60 dark:text-[#939FAE] dark:hover:bg-[#151A22]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex items-center gap-2.5 shrink-0">
              <FolioLogo className="h-7 w-7 rounded-lg shadow-xs" />
              <span className="text-xl font-bold tracking-tight whitespace-nowrap">
                FolioPDF
              </span>
            </div>

            <div data-tour="header-tools" className="flex items-center gap-1 shrink-0">
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(true);
                  window.setTimeout(() => searchInputRef.current?.focus(), 40);
                }}
                aria-label="Buscar PDF"
                title="Buscar"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#5A6475] transition-colors hover:bg-[#ECEFF4] hover:text-[#14181F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] dark:text-[#939FAE] dark:hover:bg-[#1D2430] dark:hover:text-[#E8ECF2] dark:focus-visible:ring-[#60A5FA]"
              >
                <Search className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={`Tema actual: ${theme === 'dark' ? 'Oscuro' : theme === 'light' ? 'Claro' : 'Claro-Beige'}. Toca para cambiar`}
                title={`Tema: ${theme === 'dark' ? 'Oscuro' : theme === 'light' ? 'Claro' : 'Claro-Beige'}`}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#5A6475] transition-colors hover:bg-[#ECEFF4] hover:text-[#14181F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] dark:text-[#939FAE] dark:hover:bg-[#1D2430] dark:hover:text-[#E8ECF2] dark:focus-visible:ring-[#60A5FA] peach:text-[#705545] peach:hover:bg-[#ECD8C5] peach:hover:text-[#2E2018]"
              >
                {theme === 'dark' ? (
                  <Moon className="h-5 w-5" />
                ) : theme === 'light' ? (
                  <Sun className="h-5 w-5" />
                ) : (
                  <SunDim className="h-5 w-5 text-[#9A5533]" />
                )}
              </button>
              <button
                type="button"
                data-tour="open-pdf"
                onClick={onOpenFilePicker}
                disabled={importing}
                className="hidden h-8 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 text-xs font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60 sm:inline-flex dark:bg-[#60A5FA] dark:text-[#0E1116] whitespace-nowrap shrink-0"
              >
                <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                {importing ? 'Importando...' : 'Abrir'}
              </button>
              <button
                type="button"
                onClick={onOpenOptions}
                aria-label="Opciones"
                title="Opciones"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#5A6475] transition-colors hover:bg-[#ECEFF4] hover:text-[#14181F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] dark:text-[#939FAE] dark:hover:bg-[#1D2430] dark:hover:text-[#E8ECF2] dark:focus-visible:ring-[#60A5FA]"
              >
                <MoreVertical className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main scrollable content */}
      <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-5 sm:px-6 sm:pb-16 sm:pt-7">
        <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
          Documentos recientes:
        </h1>

        {/* Document list (pinned documents stay at the top) */}
        {loading ? (
          <div className="mt-5 grid gap-3 lg:grid-cols-2">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-[76px] animate-pulse rounded-2xl border border-[#14181F]/6 bg-white dark:border-[#E8ECF2]/6 dark:bg-[#151A22] peach:border-[#7A4E33]/10 peach:bg-[#FDF4EA]"
              />
            ))}
          </div>
        ) : totalFiltered === 0 ? (
          <div className="mt-8 flex flex-col items-center justify-center rounded-3xl border border-[#14181F]/8 bg-white px-6 py-14 text-center dark:border-[#E8ECF2]/8 dark:bg-[#151A22] peach:border-[#7A4E33]/12 peach:bg-[#FDF4EA]">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ECEFF4] text-[#5A6475] dark:bg-[#1D2430] dark:text-[#939FAE] peach:bg-[#ECD8C5] peach:text-[#705545]">
              <FileText className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-semibold">
              {normalizedQuery ? 'No hay coincidencias' : 'Tu lista de recientes está vacía'}
            </h2>
            <p className="mt-1.5 max-w-sm text-sm text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">
              {normalizedQuery
                ? 'Prueba con otro término o limpia el filtro de búsqueda.'
                : 'Abre un PDF desde la carpeta Descargas de tu dispositivo para empezar a leer.'}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onOpenFilePicker}
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 text-xs font-semibold text-white transition-opacity hover:opacity-95 dark:bg-[#60A5FA] dark:text-[#0E1116] peach:bg-[#9A5533] peach:text-[#FDF4EA] whitespace-nowrap"
              >
                <FolderOpen className="h-4 w-4 shrink-0" />
                <span>Abrir PDF</span>
              </button>
              {documents.length === 0 && (
                <button
                  type="button"
                  onClick={onRestoreSamples}
                  className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#ECEFF4] px-4 text-xs font-semibold text-[#14181F] hover:bg-[#DFE5EE] dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:hover:bg-[#273041] peach:bg-[#ECD8C5] peach:text-[#2E2018] peach:hover:bg-[#E2C8B0] whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4 shrink-0" />
                  <span>Cargar ejemplos</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-5 grid gap-3 lg:grid-cols-2">
            {orderedDocs.map((doc, idx) => renderDocRow(doc, idx))}
          </div>
        )}
      </main>

      {/* Mobile thumb-zone FAB to open downloaded PDFs */}
      <button
        type="button"
        data-tour="open-pdf"
        onClick={onOpenFilePicker}
        disabled={importing}
        className="fixed bottom-5 right-4 z-40 inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white shadow-lg shadow-[#1D4ED8]/25 transition-transform active:scale-95 disabled:opacity-60 sm:hidden dark:bg-[#60A5FA] dark:text-[#0E1116] dark:shadow-black/40 peach:bg-[#9A5533] peach:text-[#FDF4EA]"
        style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
      >
        <FolderOpen className="h-4 w-4 shrink-0" />
        <span>{importing ? 'Importando...' : 'Abrir PDF'}</span>
      </button>

      {/* Delete confirmation modal */}
      {docToDelete && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px] md:items-center md:p-6"
          onClick={() => setDocToDelete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-confirm-title"
            className="animate-sheet-up w-full max-w-md rounded-t-3xl bg-white p-5 pb-safe text-[#14181F] shadow-2xl dark:bg-[#151A22] dark:text-[#E8ECF2] peach:bg-[#FDF4EA] peach:text-[#2E2018] md:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/12 text-red-600 dark:bg-red-500/18 dark:text-red-400">
                <Trash2 className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 id="delete-confirm-title" className="text-base font-semibold">
                  ¿Eliminar este archivo de recientes?
                </h2>
                <p className="mt-1 truncate text-xs font-medium text-[#14181F] dark:text-[#E8ECF2] peach:text-[#2E2018]">
                  {cleanDisplayTitle(docToDelete.name)}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">
                  Se quitará de tu lista local en FolioPDF. El archivo original en tu dispositivo no se borrará.
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDocToDelete(null)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#ECEFF4] px-4 text-xs font-semibold text-[#14181F] transition-colors hover:bg-[#DFE5EE] dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:hover:bg-[#273041] peach:bg-[#ECD8C5] peach:text-[#2E2018]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = docToDelete.id;
                  setDocToDelete(null);
                  onDeleteDocument(id);
                }}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-red-600 px-4 text-xs font-semibold text-white transition-opacity hover:opacity-95"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
