import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { DocumentOutlineItem, LiquidDocumentData, ReflowBlock } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface LoadedPdfHandle {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  destroy: () => Promise<void>;
}

export async function loadPdfDocument(data: ArrayBuffer): Promise<LoadedPdfHandle> {
  // Clone the buffer so transferring it to the PDF.js worker never detaches caller memory
  const copy = new Uint8Array(data.slice(0));
  const loadingTask = pdfjsLib.getDocument({ data: copy });
  const pdfDoc = await loadingTask.promise;
  return {
    pdfDoc,
    destroy: () => loadingTask.destroy(),
  };
}

export async function getPdfPageCount(data: ArrayBuffer): Promise<number> {
  const handle = await loadPdfDocument(data);
  const count = handle.pdfDoc.numPages;
  await handle.destroy();
  return count;
}

interface RawTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
  isBold: boolean;
}

interface GroupedLine {
  y: number;
  text: string;
  fontSize: number;
  isBold: boolean;
  x: number;
}

function weightedMedian(values: { size: number; weight: number }[]): number {
  if (values.length === 0) return 11;
  const sorted = [...values].sort((a, b) => a.size - b.size);
  const totalWeight = sorted.reduce((acc, v) => acc + v.weight, 0);
  let cumulative = 0;
  for (const item of sorted) {
    cumulative += item.weight;
    if (cumulative >= totalWeight / 2) {
      return item.size;
    }
  }
  return sorted[Math.floor(sorted.length / 2)].size;
}

function simpleMedian(nums: number[]): number {
  if (nums.length === 0) return 14;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

const BOLD_FONT_RE = /bold|black|heavy|semibold|demi|f2/i;
const BOLD_STYLE_RE = /bold/i;
const PUNCT_START_RE = /^[.,;:!?%)\]]/;
const MULTI_SPACE_RE = /\s{2,}/g;
const BULLET_LIST_RE = /^([•▪◦‣\-–—*])\s+(.*)$/;
const NUM_LIST_RE = /^(\d{1,2}[.)])\s+(.*)$/;
const HYPHEN_END_RE = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]-$/;
const LOWER_START_RE = /^[a-záéíóúüñ]/;
const HEADING_END_PUNCT_RE = /[.,;]$/;
const SENTENCE_END_RE = /[.!?:"»]$/;

function parseListPrefix(text: string): { marker: string; body: string } | null {
  const bulletMatch = text.match(BULLET_LIST_RE);
  if (bulletMatch) {
    return { marker: '•', body: bulletMatch[2].trim() };
  }
  const numMatch = text.match(NUM_LIST_RE);
  if (numMatch) {
    return { marker: numMatch[1], body: numMatch[2].trim() };
  }
  return null;
}

function joinLineText(prev: string, next: string): string {
  const trimmedPrev = prev.trimEnd();
  const trimmedNext = next.trimStart();
  if (!trimmedPrev) return trimmedNext;
  if (!trimmedNext) return trimmedPrev;

  // De-hyphenate wrapped Spanish/English words across line breaks
  if (HYPHEN_END_RE.test(trimmedPrev) && LOWER_START_RE.test(trimmedNext)) {
    return trimmedPrev.slice(0, -1) + trimmedNext;
  }
  return `${trimmedPrev} ${trimmedNext}`;
}

function yieldToMain(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

export async function extractLiquidDocument(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  maxPages = 80
): Promise<LiquidDocumentData> {
  const numPages = Math.min(pdfDoc.numPages, maxPages);
  const pagesLines: { page: number; lines: GroupedLine[] }[] = [];
  const sizeSamples: { size: number; weight: number }[] = [];
  let totalChars = 0;

  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    if (pageNum > 1 && pageNum % 6 === 1) {
      await yieldToMain();
    }
    const page = await pdfDoc.getPage(pageNum);
    const content = await page.getTextContent();
    const styles = (content.styles ?? {}) as Record<string, { fontFamily?: string }>;
    const rawItems: RawTextItem[] = [];

    for (const raw of content.items) {
      if (!('str' in raw)) continue;
      const text = raw.str;
      if (!text || !text.trim()) continue;

      const t = raw.transform as number[];
      const fontSize = Math.max(6, Math.round(Math.hypot(t[0], t[1]) * 10) / 10 || raw.height || 11);
      const fontName = raw.fontName || '';
      const styleFamily = styles[fontName]?.fontFamily || '';
      const isBold = BOLD_FONT_RE.test(fontName) || BOLD_STYLE_RE.test(styleFamily);

      rawItems.push({
        str: text,
        x: t[4],
        y: t[5],
        width: raw.width || 0,
        fontSize,
        isBold,
      });

      const trimmedLen = text.trim().length;
      if (trimmedLen > 0) {
        sizeSamples.push({ size: fontSize, weight: trimmedLen });
        totalChars += trimmedLen;
      }
    }

    // Group items by baseline Y coordinate
    rawItems.sort((a, b) => {
      if (Math.abs(a.y - b.y) > Math.max(a.fontSize, b.fontSize) * 0.45) {
        return b.y - a.y;
      }
      return a.x - b.x;
    });

    const lines: GroupedLine[] = [];
    for (const item of rawItems) {
      const lastLine = lines[lines.length - 1];
      const tolerance = Math.max(item.fontSize, lastLine?.fontSize ?? item.fontSize) * 0.42;

      if (lastLine && Math.abs(lastLine.y - item.y) <= tolerance) {
        const needsSpace =
          !lastLine.text.endsWith(' ') &&
          !item.str.startsWith(' ') &&
          !PUNCT_START_RE.test(item.str);
        lastLine.text = `${lastLine.text}${needsSpace ? ' ' : ''}${item.str}`;
        lastLine.fontSize = Math.max(lastLine.fontSize, item.fontSize);
        lastLine.isBold = lastLine.isBold && item.isBold;
      } else {
        lines.push({
          y: item.y,
          text: item.str.trim(),
          fontSize: item.fontSize,
          isBold: item.isBold,
          x: item.x,
        });
      }
    }

    const cleanedLines: GroupedLine[] = [];
    for (const l of lines) {
      const normalized = l.text.replace(MULTI_SPACE_RE, ' ').trim();
      if (normalized.length > 0) {
        l.text = normalized;
        cleanedLines.push(l);
      }
    }

    pagesLines.push({ page: pageNum, lines: cleanedLines });
  }

  const medianFontSize = weightedMedian(sizeSamples);
  const blocks: ReflowBlock[] = [];
  const outline: DocumentOutlineItem[] = [];
  let blockCounter = 0;

  for (const { page, lines } of pagesLines) {
    if (page > 1) {
      blocks.push({
        id: `pb-${page}`,
        type: 'page-break',
        text: `Página ${page}`,
        page,
      });
    }

    if (lines.length === 0) continue;

    // Determine normal line spacing for this page
    const gaps: number[] = [];
    for (let i = 1; i < lines.length; i++) {
      const gap = lines[i - 1].y - lines[i].y;
      if (gap > 4 && gap < medianFontSize * 3.5) {
        gaps.push(gap);
      }
    }
    const typicalGap = simpleMedian(gaps);
    const paraBreakThreshold = Math.max(typicalGap * 1.28, medianFontSize * 1.68);

    let pendingParagraph: { text: string; page: number; size: number } | null = null;

    const flushParagraph = () => {
      if (pendingParagraph && pendingParagraph.text.trim()) {
        blocks.push({
          id: `b-${++blockCounter}`,
          type: 'p',
          text: pendingParagraph.text.trim(),
          page: pendingParagraph.page,
          sourceFontSize: pendingParagraph.size,
        });
      }
      pendingParagraph = null;
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const prevLine = i > 0 ? lines[i - 1] : null;
      const gapFromPrev = prevLine ? prevLine.y - line.y : 0;

      const listInfo = parseListPrefix(line.text);
      const ratio = line.fontSize / medianFontSize;
      const looksLikeHeading1 =
        (ratio >= 1.42 && line.text.length <= 130) || (ratio >= 1.28 && line.isBold && line.text.length <= 100);
      const looksLikeHeading2 =
        !looksLikeHeading1 &&
        ((ratio >= 1.16 && line.text.length <= 120) ||
          (line.isBold && line.text.length <= 95 && !HEADING_END_PUNCT_RE.test(line.text) && gapFromPrev >= typicalGap * 0.9));

      if (looksLikeHeading1) {
        flushParagraph();
        const id = `h-${++blockCounter}`;
        blocks.push({ id, type: 'h1', text: line.text, page, sourceFontSize: line.fontSize });
        outline.push({ id, text: line.text, level: 1, page });
        continue;
      }

      if (looksLikeHeading2 && !listInfo) {
        flushParagraph();
        const id = `h-${++blockCounter}`;
        blocks.push({ id, type: 'h2', text: line.text, page, sourceFontSize: line.fontSize });
        outline.push({ id, text: line.text, level: 2, page });
        continue;
      }

      if (listInfo) {
        flushParagraph();
        blocks.push({
          id: `li-${++blockCounter}`,
          type: 'li',
          text: listInfo.body,
          listMarker: listInfo.marker,
          page,
          sourceFontSize: line.fontSize,
        });
        continue;
      }

      // Check whether to continue current paragraph or start a new one
      const shouldStartNew =
        !pendingParagraph ||
        gapFromPrev > paraBreakThreshold ||
        (prevLine && prevLine.fontSize / medianFontSize >= 1.15) ||
        (pendingParagraph.text.length > 0 && SENTENCE_END_RE.test(pendingParagraph.text) && gapFromPrev > typicalGap * 1.12);

      if (shouldStartNew) {
        flushParagraph();
        pendingParagraph = { text: line.text, page, size: line.fontSize };
      } else if (pendingParagraph) {
        pendingParagraph.text = joinLineText(pendingParagraph.text, line.text);
      }
    }

    flushParagraph();
  }

  return {
    blocks,
    outline,
    medianFontSize,
    hasExtractableText: totalChars >= 12,
    totalChars,
  };
}
