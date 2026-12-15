export interface BookmarkNode {
  id: string;
  parentId?: string;
  index?: number;
  title: string;
  url?: string;
  children?: BookmarkNode[];
  unmodifiable?: string;
}

export type FolderPath = { title: string; occurrence: number }[];
export interface QuickLink { id: string; title: string; url: string }
export type Language = 'ru' | 'en';
export interface Settings {
  language: Language;
  version: 1;
  rootPath: FolderPath | null;
  theme: 'dark' | 'light' | 'system';
  background: 'mountains' | 'plain' | 'custom';
  dimming: number;
  opacity: number;
  cardSize: 'compact' | 'normal' | 'large';
  quickCount: number;
  openInNewTab: boolean;
  showQuick: boolean;
  showFolders: boolean;
  view: 'grid' | 'list';
  pinned: QuickLink[];
  manual: QuickLink[];
  hidden: string[];
  quickOrder: string[];
  folderColors: Record<string, string>;
}
export interface PortableNode {
  title: string;
  url?: string;
  color?: string;
  children?: PortableNode[];
}
export interface BookmarkExport {
  format: 'moya-startovaya-bookmarks';
  version: 1;
  title: string;
  children: PortableNode[];
}
export type Notice = { id: number; message: string; error: boolean };
export const COLORS = ['#87a7f5', '#b587f5', '#51c6ab', '#f3c557', '#f28eab', '#5faaff', '#f59b69', '#a5b0c9'];
export const DEFAULTS: Settings = {
  version: 1, language: 'ru', rootPath: null, theme: 'dark', background: 'mountains',
  dimming: 0.25, opacity: 0.15, cardSize: 'normal', quickCount: 8,
  openInNewTab: true, showQuick: true, showFolders: true, view: 'grid',
  pinned: [], manual: [], hidden: [], quickOrder: [], folderColors: {},
};
