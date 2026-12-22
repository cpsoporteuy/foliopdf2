import React, { useEffect, useMemo, useRef } from 'react';
import { FileText } from 'lucide-react';
import type { LiquidDocumentData, LiquidPreferences, ReflowBlock, ThemeMode } from '../types';

interface LiquidReaderProps {
  data: LiquidDocumentData | null;
  loading: boolean;
  theme: ThemeMode;
  preferences: LiquidPreferences;
  searchQuery: string;
  activeMatchIndex: number;
  onMatchCountChange: (count: number) => void;
  onVisiblePageChange: (page: number) => void;
  onPinchScale: (nextScale: number) => void;
  onToggleBars: () => void;
  onSwitchToOriginal: () => void;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
}

interface HighlightPart {
  text: string;
  isMatch: boolean;
  matchIdx?: number;
}

function splitForHighlights(
  text: string,
  regex: RegExp | null,
  runningIndex: { value: number }
): HighlightPart[] {
  if (!regex) return [{ text, isMatch: false }];

  const segments = text.split(regex);
  const parts: HighlightPart[] = [];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (!seg) continue;
    if (i % 2 === 1) {
      parts.push({ text: seg, isMatch: true, matchIdx: runningIndex.value++ });
    } else {
      parts.push({ text: seg, isMatch: false });
    }
  }
  return parts;
}

export const LiquidReader: React.FC<LiquidReaderProps> = React.memo(({
  data,
  loading,
  theme,
  preferences,
  searchQuery,
  activeMatchIndex,
  onMatchCountChange,
  onVisiblePageChange,
  onPinchScale,
  onToggleBars,
  onSwitchToOriginal,
  scrollContainerRef,
}) => {
  const pinchStartRef = useRef<{ distance: number; scale: number } | null>(null);
  const activeMatchElRef = useRef<HTMLElement | null>(null);
  const matchCountRef = useRef(0);

  const isPeach = preferences.tone === 'peach' || (preferences.tone === 'theme' && theme === 'peach');

  // Surface tone styles
  const toneClasses = useMemo(() => {
    if (isPeach) {
      return 'bg-[#F6E7D7] text-[#2E2018]';
    }
    if (preferences.tone === 'sepia') {
      return 'bg-[#F4ECD8] text-[#2C2113]';
    }
    if (preferences.tone === 'soft-dark') {
      return 'bg-[#11151B] text-[#DCE1E8]';
    }
    return 'bg-[#F6F7F9] text-[#14181F] dark:bg-[#0E1116] dark:text-[#E8ECF2]';
  }, [isPeach, preferences.tone]);

  const mutedTextClass = useMemo(() => {
    if (isPeach) return 'text-[#705545]';
    if (preferences.tone === 'sepia') return 'text-[#6E5637]';
    if (preferences.tone === 'soft-dark') return 'text-[#8B96A5]';
    return 'text-[#5A6475] dark:text-[#939FAE]';
  }, [isPeach, preferences.tone]);

  const dividerClass = useMemo(() => {
    if (isPeach) return 'border-[#7A4E33]/18';
    if (preferences.tone === 'sepia') return 'border-[#785A32]/18';
    if (preferences.tone === 'soft-dark') return 'border-[#E8ECF2]/10';
    return 'border-[#14181F]/10 dark:border-[#E8ECF2]/10';
  }, [isPeach, preferences.tone]);

  // Precompute highlight tokens & total matches with a single compiled RegExp
  const renderedBlocks = useMemo(() => {
    if (!data) return [];
    const trimmed = searchQuery.trim();
    const regex =
      trimmed.length >= 2
        ? new RegExp(`(${trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi')
        : null;
    const counter = { value: 0 };
    const result = data.blocks.map((block) => {
      if (block.type === 'page-break') {
        return { block, parts: [] as HighlightPart[] };
      }
      return {
        block,
        parts: splitForHighlights(block.text, regex, counter),
      };
    });
    matchCountRef.current = counter.value;
    return result;
  }, [data, searchQuery]);

  useEffect(() => {
    onMatchCountChange(matchCountRef.current);
  }, [renderedBlocks, onMatchCountChange]);

  // Scroll active match into view
  useEffect(() => {
    if (searchQuery.trim().length >= 2 && activeMatchElRef.current) {
      activeMatchElRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeMatchIndex, searchQuery]);

  // Track visible page via IntersectionObserver
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !data) return;

    const markers = container.querySelectorAll<HTMLElement>('[data-liquid-page]');
    if (markers.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestPage: number | null = null;
        let bestTop = Infinity;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const top = Math.abs(entry.boundingClientRect.top - 80);
            if (top < bestTop) {
              bestTop = top;
              const pageAttr = Number(entry.target.getAttribute('data-liquid-page'));
              if (!Number.isNaN(pageAttr)) bestPage = pageAttr;
            }
          }
        }
        if (bestPage !== null) {
          onVisiblePageChange(bestPage);
        }
      },
      {
        root: container,
        rootMargin: '-60px 0px -65% 0px',
        threshold: [0, 0.1],
      }
    );

    markers.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [data, onVisiblePageChange, scrollContainerRef]);

  // Touch pinch-to-scale font size on Android
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartRef.current = {
        distance: Math.hypot(dx, dy),
        scale: preferences.fontScale,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / pinchStartRef.current.distance;
      const next = Math.min(2.4, Math.max(0.9, Math.round(pinchStartRef.current.scale * ratio * 20) / 20));
      if (next !== preferences.fontScale) {
        onPinchScale(next);
      }
    }
  };

  const handleTouchEnd = () => {
    pinchStartRef.current = null;
  };

  const renderParts = (parts: HighlightPart[]) =>
    parts.map((part, i) => {
      if (!part.isMatch) return <React.Fragment key={i}>{part.text}</React.Fragment>;
      const isActive = part.matchIdx === activeMatchIndex;
      return (
        <mark
          key={i}
          ref={isActive ? activeMatchElRef : null}
          className={`rounded-sm px-0.5 transition-colors ${
            isActive
              ? 'bg-[#2563EB] text-white dark:bg-[#60A5FA] dark:text-[#0E1116]'
              : 'bg-amber-300/70 text-[#14181F] dark:bg-amber-400/35 dark:text-[#E8ECF2]'
          }`}
        >
          {part.text}
        </mark>
      );
    });

  const basePx = 16 * preferences.fontScale;
  const fontClass = preferences.fontFamily === 'serif' ? 'font-reading-serif' : 'font-reading-sans';
  const alignClass = preferences.align === 'justify' ? 'text-justify hyphens-auto' : 'text-left';

  if (loading) {
    return (
      <div className={`flex h-full w-full items-center justify-center px-6 ${toneClasses}`}>
        <div className="w-full max-w-md space-y-4">
          <div className="h-6 w-2/3 animate-pulse rounded-lg bg-current/10" />
          <div className="h-4 w-full animate-pulse rounded-lg bg-current/8" />
          <div className="h-4 w-11/12 animate-pulse rounded-lg bg-current/8" />
          <div className="h-4 w-4/5 animate-pulse rounded-lg bg-current/8" />
          <p className={`pt-2 text-center text-xs ${mutedTextClass}`}>
            Adaptando el texto del PDF para lectura fluida...
          </p>
        </div>
      </div>
    );
  }

  if (!data || !data.hasExtractableText) {
    return (
      <div className={`flex h-full w-full items-center justify-center px-6 text-center ${toneClasses}`}>
        <div className="max-w-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-current/8">
            <FileText className="h-6 w-6 opacity-70" />
          </div>
          <h3 className="mt-4 text-base font-semibold">Este PDF parece ser una imagen escaneada</h3>
          <p className={`mt-2 text-sm leading-relaxed ${mutedTextClass}`}>
            No se detectó texto seleccionable para reorganizarlo en modo fluido. Puedes leerlo con total nitidez en la vista original.
          </p>
          <button
            type="button"
            onClick={onSwitchToOriginal}
            className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#1D4ED8] px-5 text-sm font-semibold text-white transition-opacity hover:opacity-95 dark:bg-[#60A5FA] dark:text-[#0E1116]"
          >
            Ver documento original
          </button>
        </div>
      </div>
    );
  }

  const renderBlock = (block: ReflowBlock, parts: HighlightPart[]) => {
    const gapStyle = { marginBottom: `${preferences.paragraphSpacing}em` };

    switch (block.type) {
      case 'page-break':
        return (
          <div
            key={block.id}
            data-liquid-page={block.page}
            className={`my-10 flex items-center gap-4 border-t pt-4 ${dividerClass}`}
          >
            <span className={`font-num text-xs font-medium ${mutedTextClass}`}>{block.text}</span>
          </div>
        );

      case 'h1':
        return (
          <h1
            key={block.id}
            id={`block-${block.id}`}
            data-liquid-page={block.page}
            style={{
              fontSize: `${Math.min(basePx * 1.48, 48)}px`,
              lineHeight: 1.25,
              marginTop: '1.15em',
              marginBottom: '0.55em',
              textWrap: 'balance',
            }}
            className="font-bold tracking-tight"
          >
            {renderParts(parts)}
          </h1>
        );

      case 'h2':
        return (
          <h2
            key={block.id}
            id={`block-${block.id}`}
            data-liquid-page={block.page}
            style={{
              fontSize: `${Math.min(basePx * 1.22, 38)}px`,
              lineHeight: 1.32,
              marginTop: '1.1em',
              marginBottom: '0.45em',
              textWrap: 'balance',
            }}
            className="font-semibold tracking-tight"
          >
            {renderParts(parts)}
          </h2>
        );

      case 'h3':
        return (
          <h3
            key={block.id}
            id={`block-${block.id}`}
            data-liquid-page={block.page}
            style={{
              fontSize: `${Math.min(basePx * 1.08, 32)}px`,
              lineHeight: 1.4,
              marginTop: '0.9em',
              marginBottom: '0.35em',
            }}
            className="font-semibold"
          >
            {renderParts(parts)}
          </h3>
        );

      case 'li':
        return (
          <div
            key={block.id}
            data-liquid-page={block.page}
            style={{
              fontSize: `${basePx}px`,
              lineHeight: preferences.lineHeight,
              marginBottom: `${Math.max(0.4, preferences.paragraphSpacing * 0.55)}em`,
            }}
            className={`flex gap-3 pl-1 ${alignClass}`}
          >
            <span className={`font-num shrink-0 select-none ${mutedTextClass}`}>
              {block.listMarker ?? '•'}
            </span>
            <p className="min-w-0 flex-1 break-words">{renderParts(parts)}</p>
          </div>
        );

      default:
        return (
          <p
            key={block.id}
            data-liquid-page={block.page}
            style={{
              fontSize: `${basePx}px`,
              lineHeight: preferences.lineHeight,
              ...gapStyle,
            }}
            className={`break-words ${alignClass}`}
          >
            {renderParts(parts)}
          </p>
        );
    }
  };

  return (
    <div
      ref={scrollContainerRef}
      className={`print-scroll-reset h-full w-full overflow-y-auto overflow-x-hidden transition-colors duration-200 ${toneClasses}`}
      onClick={(e) => {
        const selection = window.getSelection();
        if (selection && selection.toString().length > 0) return;
        const target = e.target as HTMLElement;
        if (target.closest('button, a, input, mark')) return;
        onToggleBars();
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <article
        className={`mx-auto w-full max-w-[68ch] px-5 pb-28 pt-20 sm:px-8 md:pb-28 md:pt-24 ${fontClass}`}
        data-liquid-page={1}
      >
        {renderedBlocks.map(({ block, parts }) => renderBlock(block, parts))}
        <div className={`mt-14 border-t pt-6 text-center text-xs ${dividerClass} ${mutedTextClass}`}>
          Fin del documento
        </div>
      </article>
    </div>
  );
});
