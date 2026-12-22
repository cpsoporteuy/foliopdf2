import React, { useEffect, useRef, useState } from 'react';
import type * as pdfjsLib from 'pdfjs-dist';
import type { LiquidTone, ThemeMode } from '../types';

interface OriginalPageCanvasProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  zoom: number;
  containerWidth: number;
  invertColors: boolean;
  tone: LiquidTone;
  theme: ThemeMode;
  shouldRender: boolean;
}

const OriginalPageCanvas: React.FC<OriginalPageCanvasProps> = React.memo(({
  pdfDoc,
  pageNumber,
  zoom,
  containerWidth,
  invertColors,
  tone,
  theme,
  shouldRender,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [renderedSize, setRenderedSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    if (!shouldRender) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const targetWidth = Math.max(260, Math.min(containerWidth - 24, 920)) * zoom;
        const cssScale = targetWidth / baseViewport.width;
        const viewport = page.getViewport({ scale: cssScale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        setRenderedSize({ w: Math.floor(viewport.width), h: Math.floor(viewport.height) });

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderTask = page.render({ canvasContext: ctx, viewport, canvas });
        await renderTask.promise;
      } catch {
        // Ignore cancelled render task errors on fast zoom/unmount
      }
    };

    void renderPage();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // noop
        }
      }
    };
  }, [pdfDoc, pageNumber, zoom, containerWidth, shouldRender]);

  const effectivePeach = tone === 'peach' || (tone === 'theme' && theme === 'peach');
  const usePaperTint = effectivePeach || tone === 'sepia';
  const paperBgClass =
    effectivePeach
      ? 'bg-[#F6E7D7]'
      : tone === 'sepia'
      ? 'bg-[#F4ECD8]'
      : invertColors
      ? 'bg-[#12161C]'
      : 'bg-white';

  const pageLabelClass =
    effectivePeach
      ? 'text-[#705545]'
      : tone === 'sepia'
      ? 'text-[#6E5637]'
      : 'text-[#5A6475] dark:text-[#939FAE]';

  return (
    <div
      data-original-page={pageNumber}
      className="print-page-break-avoid mx-auto flex flex-col items-center"
      style={{
        minHeight: renderedSize ? `${renderedSize.h}px` : '420px',
      }}
    >
      <div className={`overflow-hidden rounded-lg shadow-lg transition-colors duration-200 ${paperBgClass}`}>
        <canvas
          ref={canvasRef}
          className={`block ${
            usePaperTint
              ? 'mix-blend-multiply'
              : invertColors
              ? 'pdf-canvas-invert'
              : ''
          }`}
        />
      </div>
      <span className={`font-num mt-2 text-[11px] ${pageLabelClass}`}>
        Página {pageNumber}
      </span>
    </div>
  );
});

interface OriginalPdfViewerProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy | null;
  zoom: number;
  invertColors: boolean;
  tone: LiquidTone;
  theme: ThemeMode;
  onVisiblePageChange: (page: number) => void;
  onToggleBars: () => void;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
}

export const OriginalPdfViewer: React.FC<OriginalPdfViewerProps> = React.memo(({
  pdfDoc,
  zoom,
  invertColors,
  tone,
  theme,
  onVisiblePageChange,
  onToggleBars,
  scrollContainerRef,
}) => {
  const [containerWidth, setContainerWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 400
  );
  const [nearPages, setNearPages] = useState<Set<number>>(() => new Set([1, 2, 3]));
  const [forceAllForPrint, setForceAllForPrint] = useState(false);

  useEffect(() => {
    setNearPages(new Set([1, 2, 3]));
    setForceAllForPrint(false);
  }, [pdfDoc]);

  useEffect(() => {
    const onBeforePrint = () => setForceAllForPrint(true);
    window.addEventListener('beforeprint', onBeforePrint);
    return () => window.removeEventListener('beforeprint', onBeforePrint);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const updateWidth = () => setContainerWidth(el.clientWidth || window.innerWidth);
    updateWidth();

    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [scrollContainerRef]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !pdfDoc) return;

    const nodes = container.querySelectorAll<HTMLElement>('[data-original-page]');
    if (nodes.length === 0) return;

    const visibleObserver = new IntersectionObserver(
      (entries) => {
        let bestPage: number | null = null;
        let maxRatio = 0;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio > maxRatio) {
            maxRatio = entry.intersectionRatio;
            const p = Number(entry.target.getAttribute('data-original-page'));
            if (!Number.isNaN(p)) bestPage = p;
          }
        }
        if (bestPage !== null) onVisiblePageChange(bestPage);
      },
      {
        root: container,
        threshold: [0.25, 0.5, 0.75],
      }
    );

    const prefetchObserver = new IntersectionObserver(
      (entries) => {
        const toAdd: number[] = [];
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const p = Number(entry.target.getAttribute('data-original-page'));
            if (!Number.isNaN(p)) toAdd.push(p);
          }
        }
        if (toAdd.length > 0) {
          setNearPages((prev) => {
            let changed = false;
            const next = new Set(prev);
            for (const p of toAdd) {
              if (!next.has(p)) {
                next.add(p);
                changed = true;
              }
            }
            return changed ? next : prev;
          });
        }
      },
      {
        root: container,
        rootMargin: '900px 0px',
        threshold: 0,
      }
    );

    nodes.forEach((n) => {
      visibleObserver.observe(n);
      prefetchObserver.observe(n);
    });
    return () => {
      visibleObserver.disconnect();
      prefetchObserver.disconnect();
    };
  }, [pdfDoc, onVisiblePageChange, scrollContainerRef]);

  if (!pdfDoc) {
    return (
      <div className="flex h-full w-full items-center justify-center text-sm text-[#5A6475] dark:text-[#939FAE]">
        Cargando páginas del documento...
      </div>
    );
  }

  const pageNumbers = Array.from({ length: pdfDoc.numPages }, (_, i) => i + 1);

  const effectivePeach = tone === 'peach' || (tone === 'theme' && theme === 'peach');
  const viewerBgClass =
    effectivePeach
      ? 'bg-[#EBD8C4]'
      : tone === 'sepia'
      ? 'bg-[#E7DEC8]'
      : 'bg-[#E4E8EF] dark:bg-[#0A0D11]';

  return (
    <div
      ref={scrollContainerRef}
      className={`print-scroll-reset h-full w-full overflow-auto pb-28 pt-20 transition-colors duration-200 ${viewerBgClass}`}
      onClick={(e) => {
        const target = e.target as HTMLElement;
        if (target.closest('button, a, input')) return;
        onToggleBars();
      }}
    >
      <div className="flex min-w-fit flex-col gap-5 px-3">
        {pageNumbers.map((pageNum) => (
          <OriginalPageCanvas
            key={pageNum}
            pdfDoc={pdfDoc}
            pageNumber={pageNum}
            zoom={zoom}
            containerWidth={containerWidth}
            invertColors={invertColors}
            tone={tone}
            theme={theme}
            shouldRender={forceAllForPrint || nearPages.has(pageNum)}
          />
        ))}
      </div>
    </div>
  );
});
