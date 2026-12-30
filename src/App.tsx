import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, ExternalLink, Folder, FolderOpen, Printer, X } from 'lucide-react';
import { LibraryView } from './components/LibraryView';
import { OfflineBanner } from './components/OfflineBanner';
import { WelcomeSplash } from './components/WelcomeSplash';
import type { LiquidPreferences, PdfDocumentMeta, ReadMode, ThemeMode } from './types';
import { cleanDisplayTitle } from './utils/formatters';

const ReaderView = lazy(() =>
  import('./components/ReaderView').then((m) => ({ default: m.ReaderView }))
);
const SettingsSheet = lazy(() =>
  import('./components/SettingsSheet').then((m) => ({ default: m.SettingsSheet }))
);
const OnboardingBubbles = lazy(() =>
  import('./components/OnboardingBubbles').then((m) => ({ default: m.OnboardingBubbles }))
);
import {
  deleteDocument,
  getDocumentById,
  initializeLibrary,
  restoreSampleLibrary,
  saveDocument,
  sortDocuments,
  updateDocumentMeta,
} from './utils/pdfStorage';

const THEME_STORAGE_KEY = 'folio-theme';
const LIQUID_PREFS_KEY = 'folio-liquid-prefs';
const ONBOARDING_STORAGE_KEY = 'folio-onboarding-v1';

const DEFAULT_LIQUID_PREFS: LiquidPreferences = {
  defaultMode: 'liquid',
  fontScale: 1.15,
  lineHeight: 1.65,
  paragraphSpacing: 1.05,
  fontFamily: 'sans',
  align: 'left',
  tone: 'theme',
  invertOriginalInDark: true,
};

function readInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'peach') return saved;
    return 'dark';
  } catch {
    return 'dark';
  }
}

function readInitialLiquidPrefs(): LiquidPreferences {
  try {
    const raw = localStorage.getItem(LIQUID_PREFS_KEY);
    if (!raw) return DEFAULT_LIQUID_PREFS;
    const parsed = JSON.parse(raw) as Partial<LiquidPreferences>;
    return {
      ...DEFAULT_LIQUID_PREFS,
      ...parsed,
    };
  } catch {
    return DEFAULT_LIQUID_PREFS;
  }
}

function readInitialOnboarding(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_STORAGE_KEY) !== 'done';
  } catch {
    return true;
  }
}

interface LaunchParamsLike {
  files?: Array<{ getFile: () => Promise<File> }>;
}

interface LaunchQueueLike {
  setConsumer: (consumer: (params: LaunchParamsLike) => void) => void;
}

interface DirectoryEntryLike {
  kind: 'file' | 'directory';
  name: string;
  getFile?: () => Promise<File>;
}

interface DirectoryHandleLike {
  name: string;
  values: () => AsyncIterable<DirectoryEntryLike>;
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [liquidPrefs, setLiquidPrefs] = useState<LiquidPreferences>(readInitialLiquidPrefs);
  const [documents, setDocuments] = useState<PdfDocumentMeta[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [importing, setImporting] = useState(false);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [activeReadMode, setActiveReadMode] = useState<ReadMode>('liquid');
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [showWelcome, setShowWelcome] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(readInitialOnboarding);
  const [toast, setToast] = useState<string | null>(null);
  const [printFallback, setPrintFallback] = useState<{
    id: string;
    name: string;
    url: string;
  } | null>(null);
  const [folderModal, setFolderModal] = useState<{
    doc: PdfDocumentMeta | null;
    url: string | null;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingPrintDocIdRef = useRef<string | null>(null);
  const printCheckTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const documentsRef = useRef(documents);

  useEffect(() => {
    documentsRef.current = documents;
  }, [documents]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast((prev) => (prev === message ? null : prev));
    }, 2400);
  }, []);

  // Sync Tailwind .dark / .peach classes & Android status bar theme-color
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'peach');
    if (theme === 'dark') {
      root.classList.add('dark');
    } else if (theme === 'peach') {
      root.classList.add('peach');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute(
        'content',
        theme === 'dark' ? '#0E1116' : theme === 'peach' ? '#F6E7D7' : '#F6F7F9'
      );
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Persist Liquid Mode typography preferences
  useEffect(() => {
    try {
      localStorage.setItem(LIQUID_PREFS_KEY, JSON.stringify(liquidPrefs));
    } catch {
      // ignore storage errors
    }
  }, [liquidPrefs]);

  // Load IndexedDB library on mount
  useEffect(() => {
    let mounted = true;
    initializeLibrary()
      .then((docs) => {
        if (mounted) setDocuments(docs);
      })
      .catch(() => {
        if (mounted) showToast('No se pudo cargar la biblioteca local');
      })
      .finally(() => {
        if (mounted) setLoadingLibrary(false);
      });

    return () => {
      mounted = false;
    };
  }, [showToast]);

  const handleImportFiles = useCallback(
    async (fileList: FileList | File[], openImmediately = false, folderNameOverride?: string) => {
      const files = Array.from(fileList).filter(
        (file) => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
      );

      if (files.length === 0) {
        showToast('Selecciona un archivo PDF válido');
        return;
      }

      setImporting(true);
      let firstImportedId: string | null = null;
      const addedMetas: PdfDocumentMeta[] = [];

      try {
        const { getPdfPageCount } = await import('./utils/pdfEngine');
        for (const file of files) {
          const buffer = await file.arrayBuffer();
          let pageCount = 1;
          try {
            pageCount = await getPdfPageCount(buffer);
          } catch {
            // Keep default 1 and let ReaderView display diagnostic if invalid
          }
          const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
          const inferredFolder =
            folderNameOverride ||
            (relPath && relPath.includes('/') ? relPath.split('/').slice(0, -1).pop() : undefined);
          const now = Date.now();
          const id = `doc-${now}-${Math.random().toString(36).slice(2, 8)}`;
          const record = {
            id,
            name: file.name,
            size: buffer.byteLength,
            pageCount,
            downloadedAt: file.lastModified || now,
            lastOpenedAt: now,
            pinned: false,
            lastPage: 1,
            lastMode: liquidPrefs.defaultMode,
            ...(inferredFolder ? { folderName: inferredFolder } : {}),
            data: buffer,
          };

          await saveDocument(record);
          const { data: _data, ...meta } = record;
          addedMetas.push(meta);
          if (!firstImportedId) firstImportedId = id;
        }

        if (addedMetas.length > 0) {
          setDocuments((prev) => sortDocuments([...addedMetas, ...prev]));
        }

        if (addedMetas.length === 1) {
          showToast('PDF guardado en recientes');
        } else if (addedMetas.length > 1) {
          showToast(`${addedMetas.length} archivos PDF añadidos`);
        }

        if ((openImmediately || files.length === 1) && firstImportedId) {
          setActiveReadMode(liquidPrefs.defaultMode);
          setActiveDocId(firstImportedId);
        }
      } catch {
        showToast('No se pudo importar el archivo PDF');
      } finally {
        setImporting(false);
      }
    },
    [liquidPrefs.defaultMode, showToast]
  );

  // Support Android/Chrome PWA File Handling API (open PDFs directly with FolioPDF)
  useEffect(() => {
    const win = window as unknown as { launchQueue?: LaunchQueueLike };
    if (!win.launchQueue) return;
    win.launchQueue.setConsumer((params) => {
      if (!params.files || params.files.length === 0) return;
      Promise.all(params.files.map((handle) => handle.getFile()))
        .then((files) => {
          if (files.length > 0) void handleImportFiles(files, true);
        })
        .catch(() => {
          showToast('No se pudo abrir el PDF recibido');
        });
    });
  }, [handleImportFiles, showToast]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : prev === 'light' ? 'peach' : 'dark';
      const label =
        next === 'dark' ? 'Modo oscuro' : next === 'light' ? 'Modo claro' : 'Modo claro-beige';
      showToast(label);
      return next;
    });
  }, [showToast]);

  const handleTogglePin = useCallback(
    async (id: string) => {
      const target = documents.find((d) => d.id === id);
      if (!target) return;
      const nextPinned = !target.pinned;
      setDocuments((prev) =>
        sortDocuments(prev.map((doc) => (doc.id === id ? { ...doc, pinned: nextPinned } : doc)))
      );
      await updateDocumentMeta(id, { pinned: nextPinned });
      showToast(nextPinned ? 'Anclado con chincheta' : 'Chincheta quitada');
    },
    [documents, showToast]
  );

  const handleOpenDocument = useCallback((doc: PdfDocumentMeta) => {
    const now = Date.now();
    setDocuments((prev) =>
      prev.map((item) => (item.id === doc.id ? { ...item, lastOpenedAt: now } : item))
    );
    void updateDocumentMeta(doc.id, { lastOpenedAt: now });
    setActiveReadMode(doc.lastMode);
    setActiveDocId(doc.id);
  }, []);

  const handleProgressChange = useCallback(
    (id: string, page: number, mode: ReadMode, pageCount?: number) => {
      const target = documentsRef.current.find((doc) => doc.id === id);
      if (
        !target ||
        (target.lastPage === page &&
          target.lastMode === mode &&
          (!pageCount || target.pageCount === pageCount))
      ) {
        return;
      }
      setDocuments((prev) =>
        prev.map((doc) =>
          doc.id === id
            ? {
                ...doc,
                lastPage: page,
                lastMode: mode,
                pageCount: pageCount ?? doc.pageCount,
              }
            : doc
        )
      );
      void updateDocumentMeta(id, {
        lastPage: page,
        lastMode: mode,
        ...(pageCount ? { pageCount } : {}),
      });
    },
    []
  );

  const handleDeleteDocument = useCallback(
    async (id: string) => {
      setDocuments((prev) => prev.filter((doc) => doc.id !== id));
      if (activeDocId === id) setActiveDocId(null);
      if (pendingPrintDocIdRef.current === id) pendingPrintDocIdRef.current = null;
      await deleteDocument(id);
      showToast('Documento quitado de recientes');
    },
    [activeDocId, showToast]
  );

  const handleRestoreSamples = useCallback(async () => {
    const restored = await restoreSampleLibrary();
    setDocuments(restored);
    showToast('Documentos de ejemplo cargados');
  }, [showToast]);

  const activeDoc = useMemo(
    () => (activeDocId ? documents.find((d) => d.id === activeDocId) ?? null : null),
    [activeDocId, documents]
  );
  const totalStorageBytes = useMemo(
    () => documents.reduce((sum, doc) => sum + doc.size, 0),
    [documents]
  );

  const handleOpenFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void handleImportFiles(e.target.files);
      e.target.value = '';
    }
  };

  useEffect(() => {
    return () => {
      if (printFallback?.url) {
        URL.revokeObjectURL(printFallback.url);
      }
    };
  }, [printFallback]);

  useEffect(() => {
    return () => {
      if (folderModal?.url) {
        URL.revokeObjectURL(folderModal.url);
      }
    };
  }, [folderModal]);

  useEffect(() => {
    return () => {
      if (printCheckTimerRef.current !== null) {
        window.clearTimeout(printCheckTimerRef.current);
      }
    };
  }, []);

  const handleOpenFolder = useCallback(
    async (doc?: PdfDocumentMeta) => {
      const win = window as unknown as {
        showDirectoryPicker?: (opts?: {
          id?: string;
          mode?: 'read' | 'readwrite';
          startIn?: string;
        }) => Promise<DirectoryHandleLike>;
      };

      if (typeof win.showDirectoryPicker === 'function') {
        try {
          const dirHandle = await win.showDirectoryPicker({
            id: 'folio-pdf-folder',
            mode: 'read',
            startIn: 'downloads',
          });
          const pdfFiles: File[] = [];
          for await (const entry of dirHandle.values()) {
            if (
              entry.kind === 'file' &&
              entry.name.toLowerCase().endsWith('.pdf') &&
              entry.getFile
            ) {
              pdfFiles.push(await entry.getFile());
            }
          }

          if (pdfFiles.length > 0) {
            const existingNames = new Set(documents.map((d) => d.name.toLowerCase()));
            const newFiles = pdfFiles.filter((f) => !existingNames.has(f.name.toLowerCase()));
            if (newFiles.length > 0) {
              await handleImportFiles(newFiles, false, dirHandle.name);
            } else {
              showToast(`Carpeta "${dirHandle.name}" · ${pdfFiles.length} PDF`);
            }
          } else {
            showToast(`No hay PDFs en "${dirHandle.name}"`);
          }
          return;
        } catch (err) {
          if ((err as Error)?.name === 'AbortError') return;
          // Fall through to folder location sheet if blocked (e.g. iframe or unsupported context)
        }
      }

      // Fallback when native directory picker is unavailable or blocked
      let downloadUrl: string | null = null;
      if (doc) {
        try {
          const record = await getDocumentById(doc.id);
          if (record) {
            const blob = new Blob([record.data], { type: 'application/pdf' });
            downloadUrl = URL.createObjectURL(blob);
          }
        } catch {
          downloadUrl = null;
        }
      }
      setFolderModal({ doc: doc ?? null, url: downloadUrl });
    },
    [documents, handleImportFiles, showToast]
  );

  const openPrintFallbackForDoc = useCallback(
    async (doc: PdfDocumentMeta) => {
      try {
        const record = await getDocumentById(doc.id);
        if (!record) {
          showToast('No se pudo preparar el PDF para imprimir');
          return;
        }
        const blob = new Blob([record.data], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        setPrintFallback({ id: doc.id, name: record.name, url });
      } catch {
        showToast('No se pudo preparar el PDF para imprimir');
      }
    },
    [showToast]
  );

  const attemptSyncPrint = useCallback(
    (doc: PdfDocumentMeta) => {
      if (printCheckTimerRef.current !== null) {
        window.clearTimeout(printCheckTimerRef.current);
        printCheckTimerRef.current = null;
      }

      let beforePrintFired = false;
      const onBeforePrint = () => {
        beforePrintFired = true;
      };
      window.addEventListener('beforeprint', onBeforePrint, { once: true });

      const start = performance.now();
      let printThrew = false;
      try {
        window.print();
      } catch {
        printThrew = true;
      }
      const elapsed = performance.now() - start;

      if (!printThrew && (beforePrintFired || elapsed > 50)) {
        window.removeEventListener('beforeprint', onBeforePrint);
        return;
      }

      // Allow a brief tick for browsers that dispatch beforeprint asynchronously;
      // if silently blocked (e.g., sandboxed iframe), open a reliable PDF print/download fallback.
      printCheckTimerRef.current = window.setTimeout(() => {
        printCheckTimerRef.current = null;
        window.removeEventListener('beforeprint', onBeforePrint);
        if (!beforePrintFired) {
          void openPrintFallbackForDoc(doc);
        }
      }, 120);
    },
    [openPrintFallbackForDoc]
  );

  const handlePrint = useCallback(() => {
    if (!activeDoc) return;
    attemptSyncPrint(activeDoc);
  }, [activeDoc, attemptSyncPrint]);

  const handleSelectDocToPrint = useCallback(
    (doc: PdfDocumentMeta) => {
      pendingPrintDocIdRef.current = doc.id;
      handleOpenDocument(doc);
    },
    [handleOpenDocument]
  );

  const handleReaderDocumentReady = useCallback(
    (docId: string) => {
      if (pendingPrintDocIdRef.current !== docId) return;
      pendingPrintDocIdRef.current = null;
      const targetDoc = documents.find((d) => d.id === docId);
      if (targetDoc) {
        attemptSyncPrint(targetDoc);
      }
    },
    [attemptSyncPrint, documents]
  );

  const handleShare = useCallback(async () => {
    if (activeDoc) {
      try {
        const record = await getDocumentById(activeDoc.id);
        if (!record) {
          showToast('No se pudo preparar el PDF');
          return;
        }
        const file = new File([record.data], record.name, { type: 'application/pdf' });
        const nav = navigator as Navigator & {
          canShare?: (data: ShareData) => boolean;
        };

        if (nav.share && (!nav.canShare || nav.canShare({ files: [file] }))) {
          await nav.share({
            title: cleanDisplayTitle(record.name),
            files: [file],
          });
          return;
        }

        // Fallback: download the PDF file directly so the user can share it anywhere
        const blobUrl = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = record.name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(blobUrl);
        showToast('PDF descargado para compartir');
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          showToast('No se pudo compartir este documento');
        }
      }
      return;
    }

    // No active PDF open: share FolioPDF app link
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'FolioPDF',
          text: 'Lector de PDF para Android con modo oscuro y lectura fluida ampliable.',
          url: window.location.href,
        });
        return;
      }
      await navigator.clipboard.writeText(window.location.href);
      showToast('Enlace de FolioPDF copiado');
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        showToast('No se pudo compartir en este navegador');
      }
    }
  }, [activeDoc, showToast]);

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        onChange={handleFileInputChange}
        className="hidden"
      />

      {activeDoc ? (
        <Suspense
          fallback={
            <div className="flex h-[100dvh] w-full items-center justify-center bg-[#F6F7F9] text-xs text-[#5A6475] dark:bg-[#0E1116] dark:text-[#939FAE] peach:bg-[#F6E7D7] peach:text-[#705545]">
              Cargando lector...
            </div>
          }
        >
          <ReaderView
            docMeta={activeDoc}
            theme={theme}
            mode={activeReadMode}
            onModeChange={setActiveReadMode}
            preferences={liquidPrefs}
            onUpdatePreferences={setLiquidPrefs}
            onResetPreferences={() => setLiquidPrefs(DEFAULT_LIQUID_PREFS)}
            onOpenOptions={() => setOptionsOpen(true)}
            onTogglePin={(id) => void handleTogglePin(id)}
            onProgressChange={handleProgressChange}
            onBack={() => {
              pendingPrintDocIdRef.current = null;
              setActiveDocId(null);
            }}
            onDocumentReady={handleReaderDocumentReady}
          />
        </Suspense>
      ) : (
        <LibraryView
          documents={documents}
          loading={loadingLibrary}
          theme={theme}
          importing={importing}
          onToggleTheme={handleToggleTheme}
          onOpenOptions={() => setOptionsOpen(true)}
          onOpenFilePicker={handleOpenFilePicker}
          onOpenFolder={(doc) => void handleOpenFolder(doc)}
          onOpenDocument={handleOpenDocument}
          onTogglePin={(id) => void handleTogglePin(id)}
          onDeleteDocument={(id) => void handleDeleteDocument(id)}
          onImportFiles={(files) => void handleImportFiles(files)}
          onRestoreSamples={() => void handleRestoreSamples()}
        />
      )}

      {optionsOpen && (
        <Suspense fallback={null}>
          <SettingsSheet
            open={optionsOpen}
            onClose={() => setOptionsOpen(false)}
            theme={theme}
            onSetTheme={setTheme}
            preferences={liquidPrefs}
            onUpdatePreferences={setLiquidPrefs}
            onResetPreferences={() => {
              setLiquidPrefs(DEFAULT_LIQUID_PREFS);
              showToast('Preferencias restablecidas');
            }}
            hasActiveDoc={!!activeDoc}
            activeMode={activeReadMode}
            onChangeActiveMode={setActiveReadMode}
            onOpenFilePicker={handleOpenFilePicker}
            onOpenFolder={() => void handleOpenFolder(activeDoc ?? undefined)}
            onPrint={handlePrint}
            onSelectDocToPrint={handleSelectDocToPrint}
            onShare={() => void handleShare()}
            documents={documents}
            totalStorageBytes={totalStorageBytes}
            onRestoreSamples={() => void handleRestoreSamples()}
            onStartTour={() => {
              setActiveDocId(null);
              setShowOnboarding(true);
            }}
          />
        </Suspense>
      )}

      {printFallback && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px] md:items-center md:p-6"
          onClick={() => setPrintFallback(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Imprimir PDF"
            className="animate-sheet-up w-full max-w-lg rounded-t-3xl bg-white p-5 pb-safe text-[#14181F] shadow-2xl dark:bg-[#151A22] dark:text-[#E8ECF2] peach:bg-[#FDF4EA] peach:text-[#2E2018] md:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECEFF4] text-[#1D4ED8] dark:bg-[#1D2430] dark:text-[#60A5FA] peach:bg-[#ECD8C5] peach:text-[#9A5533]">
                  <Printer className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold">Imprimir documento</h2>
                  <p className="truncate text-xs text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">
                    {cleanDisplayTitle(printFallback.name)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPrintFallback(null)}
                aria-label="Cerrar"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#5A6475] hover:bg-[#ECEFF4] dark:text-[#939FAE] dark:hover:bg-[#1D2430] peach:text-[#705545] peach:hover:bg-[#ECD8C5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">
              Esta vista previa restringe la ventana de impresión directa. Abre el PDF en una pestaña del navegador para imprimirlo o descárgalo en tu dispositivo.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <a
                href={printFallback.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  window.setTimeout(() => setPrintFallback(null), 150);
                }}
                className="inline-flex min-h-[44px] min-w-0 items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-95 dark:bg-[#60A5FA] dark:text-[#0E1116] peach:bg-[#9A5533] peach:text-[#FDF4EA] whitespace-nowrap"
              >
                <ExternalLink className="h-4 w-4 shrink-0" />
                <span>Abrir PDF para imprimir</span>
              </a>
              <a
                href={printFallback.url}
                download={printFallback.name}
                onClick={() => {
                  window.setTimeout(() => setPrintFallback(null), 150);
                }}
                className="inline-flex min-h-[44px] min-w-0 items-center justify-center gap-2 rounded-xl bg-[#ECEFF4] px-4 py-2.5 text-xs font-semibold text-[#14181F] transition-colors hover:bg-[#DFE5EE] dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:hover:bg-[#273041] peach:bg-[#ECD8C5] peach:text-[#2E2018] peach:hover:bg-[#E2C8B0] whitespace-nowrap"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>Descargar PDF</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {folderModal && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px] md:items-center md:p-6"
          onClick={() => setFolderModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Carpeta del archivo"
            className="animate-sheet-up w-full max-w-lg rounded-t-3xl bg-white p-5 pb-safe text-[#14181F] shadow-2xl dark:bg-[#151A22] dark:text-[#E8ECF2] peach:bg-[#FDF4EA] peach:text-[#2E2018] md:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECEFF4] text-[#1D4ED8] dark:bg-[#1D2430] dark:text-[#60A5FA] peach:bg-[#ECD8C5] peach:text-[#9A5533]">
                  <Folder className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold">Carpeta del archivo</h2>
                  <p className="truncate text-xs text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">
                    {folderModal.doc ? cleanDisplayTitle(folderModal.doc.name) : 'Carpeta local de PDFs'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFolderModal(null)}
                aria-label="Cerrar"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#5A6475] hover:bg-[#ECEFF4] dark:text-[#939FAE] dark:hover:bg-[#1D2430] peach:text-[#705545] peach:hover:bg-[#ECD8C5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 rounded-xl bg-[#F6F7F9] px-3.5 py-2.5 text-sm dark:bg-[#0E1116] peach:bg-[#F6E7D7]">
              <span className="text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">Carpeta: </span>
              <span className="font-medium">
                {folderModal.doc?.folderName ||
                  (folderModal.doc?.isSample
                    ? 'Biblioteca de ejemplo'
                    : 'Descargas')}
              </span>
            </div>

            <div className={`mt-4 grid gap-2 ${folderModal.doc && folderModal.url ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
              <button
                type="button"
                onClick={() => {
                  setFolderModal(null);
                  handleOpenFilePicker();
                }}
                className="inline-flex min-h-[44px] min-w-0 items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-95 dark:bg-[#60A5FA] dark:text-[#0E1116] peach:bg-[#9A5533] peach:text-[#FDF4EA] whitespace-nowrap"
              >
                <FolderOpen className="h-4 w-4 shrink-0" />
                <span>Explorar carpetas</span>
              </button>
              {folderModal.doc && folderModal.url && (
                <a
                  href={folderModal.url}
                  download={folderModal.doc.name}
                  onClick={() => {
                    window.setTimeout(() => setFolderModal(null), 150);
                  }}
                  className="inline-flex min-h-[44px] min-w-0 items-center justify-center gap-2 rounded-xl bg-[#ECEFF4] px-4 py-2.5 text-xs font-semibold text-[#14181F] transition-colors hover:bg-[#DFE5EE] dark:bg-[#1D2430] dark:text-[#E8ECF2] dark:hover:bg-[#273041] peach:bg-[#ECD8C5] peach:text-[#2E2018] peach:hover:bg-[#E2C8B0] whitespace-nowrap"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span>Guardar en Descargas</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {showWelcome && <WelcomeSplash onComplete={() => setShowWelcome(false)} />}

      {!showWelcome &&
        !loadingLibrary &&
        showOnboarding &&
        !activeDoc &&
        !optionsOpen &&
        !printFallback &&
        !folderModal && (
          <Suspense fallback={null}>
            <OnboardingBubbles
              onComplete={() => {
                setShowOnboarding(false);
                try {
                  localStorage.setItem(ONBOARDING_STORAGE_KEY, 'done');
                } catch {
                  // ignore storage errors
                }
              }}
            />
          </Suspense>
        )}

      <OfflineBanner />

      {toast && (
        <div
          role="status"
          className="no-print animate-toast-in pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#14181F] px-4 py-2.5 text-xs font-medium text-white shadow-xl dark:bg-[#E8ECF2] dark:text-[#0E1116]"
        >
          <span className="whitespace-nowrap">{toast}</span>
        </div>
      )}
    </>
  );
}
