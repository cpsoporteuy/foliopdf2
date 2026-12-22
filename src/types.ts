export type ThemeMode = 'dark' | 'light' | 'peach';

export type ReadMode = 'liquid' | 'original';

export type LiquidFontFamily = 'sans' | 'serif';

export type LiquidTone = 'theme' | 'peach' | 'sepia' | 'soft-dark';

export type LiquidAlign = 'left' | 'justify';

export interface PdfDocumentMeta {
  id: string;
  name: string;
  size: number;
  pageCount: number;
  downloadedAt: number;
  lastOpenedAt: number;
  pinned: boolean;
  lastPage: number;
  lastMode: ReadMode;
  category?: string;
  folderName?: string;
  isSample?: boolean;
}

export interface PdfDocumentRecord extends PdfDocumentMeta {
  data: ArrayBuffer;
}

export interface LiquidPreferences {
  defaultMode: ReadMode;
  fontScale: number; // 0.9 to 2.4 (maps to readable px size)
  lineHeight: number; // 1.35 to 2.1
  paragraphSpacing: number; // 0.6 to 1.6 (em)
  fontFamily: LiquidFontFamily;
  align: LiquidAlign;
  tone: LiquidTone;
  invertOriginalInDark: boolean;
}

export type ReflowBlockType = 'h1' | 'h2' | 'h3' | 'p' | 'li' | 'page-break';

export interface ReflowBlock {
  id: string;
  type: ReflowBlockType;
  text: string;
  page: number;
  listMarker?: string;
  sourceFontSize?: number;
}

export interface DocumentOutlineItem {
  id: string;
  text: string;
  level: 1 | 2 | 3;
  page: number;
}

export interface LiquidDocumentData {
  blocks: ReflowBlock[];
  outline: DocumentOutlineItem[];
  medianFontSize: number;
  hasExtractableText: boolean;
  totalChars: number;
}
