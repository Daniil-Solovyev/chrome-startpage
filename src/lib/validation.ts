import { messages, LocalizedError } from '../i18n/messages';
import { DEFAULTS, type BookmarkExport, type FolderPath, type PortableNode, type Settings, type Language } from '../types';
import { canonicalUrl, normalizeBookmarkUrl, normalizeUrl } from './urls';

export const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max = 2000): v is string => typeof v === 'string' && v.length <= max;
const number = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
export const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[\da-f]{6}$/i.test(v);
function folderPath(v: unknown): v is FolderPath {
  return Array.isArray(v) && v.every(part => record(part) && text(part.title) && Number.isSafeInteger(part.occurrence) && (part.occurrence as number) >= 0);
}
export function parseSettings(value: unknown, fallbackLanguage: Language = 'ru'): Settings {
  if (!record(value) || value.version !== 1) throw new LocalizedError('settingsVersion');
  const result = structuredClone(DEFAULTS);
  result.language = value.language === 'en' || value.language === 'ru' ? value.language : fallbackLanguage;
  if (value.rootPath !== null && value.rootPath !== undefined && !folderPath(value.rootPath)) throw new LocalizedError('invalidRoot');
  result.rootPath = folderPath(value.rootPath) ? value.rootPath : null;
  if (['dark', 'light', 'system'].includes(String(value.theme))) result.theme = value.theme as Settings['theme'];
  if (['mountains', 'plain', 'custom'].includes(String(value.background))) result.background = value.background as Settings['background'];
  if (['compact', 'normal', 'large'].includes(String(value.cardSize))) result.cardSize = value.cardSize as Settings['cardSize'];
  if (value.view === 'list') result.view = 'list';
  if (number(value.dimming, 0, 0.85)) result.dimming = value.dimming;
  if (number(value.opacity, 0.05, 0.9)) result.opacity = value.opacity;
  if (number(value.quickCount, 1, 24) && Number.isInteger(value.quickCount)) result.quickCount = value.quickCount;
  for (const key of ['openInNewTab', 'showQuick', 'showFolders'] as const) if (typeof value[key] === 'boolean') result[key] = value[key];
  const seen = new Set<string>();
  for (const group of ['pinned', 'manual'] as const) {
    const links = value[group];
    if (!Array.isArray(links)) continue;
    for (const item of links) {
      if (!record(item) || !text(item.title, 300) || !text(item.url, 8000)) throw new LocalizedError('invalidShortcut');
      const url = normalizeUrl(item.url); const key = canonicalUrl(url);
      if (!seen.has(key)) { result[group].push({ id: text(item.id, 100) ? item.id : key, title: item.title, url }); seen.add(key); }
    }
  }
  for (const key of ['hidden', 'quickOrder'] as const) {
    const list = value[key];
    if (Array.isArray(list) && list.every(item => text(item, 8000))) result[key] = [...new Set(list as string[])];
  }
  if (record(value.folderColors)) {
    result.folderColors = Object.fromEntries(Object.entries(value.folderColors).filter((entry): entry is [string, string] => entry[0].startsWith('[') && entry[0].length <= 20000 && isColor(entry[1])));
  }
  return result;
}
export function parseBookmarks(value: unknown, language: Language = 'ru'): BookmarkExport {
  if (!record(value) || value.format !== 'moya-startovaya-bookmarks' || value.version !== 1 || !Array.isArray(value.children)) {
    throw new LocalizedError('bookmarksFormat');
  }
  let size = 0;
  const walk = (items: unknown[]): PortableNode[] => items.map(item => {
    if (++size > 100000) throw new LocalizedError('tooManyItems');
    if (!record(item) || !text(item.title)) throw new LocalizedError('invalidTitle');
    if (typeof item.url === 'string') return { title: item.title, url: normalizeBookmarkUrl(item.url) };
    if (!Array.isArray(item.children)) throw new LocalizedError('missingContents');
    return { title: item.title, children: walk(item.children), ...(isColor(item.color) ? { color: item.color } : {}) };
  });
  return { format: 'moya-startovaya-bookmarks', version: 1, title: text(value.title) ? value.title : messages[language].importTitle, children: walk(value.children) };
}
export function validateBackground(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== 'string' || value.length > 6_000_000 || !/^data:image\/(?:png|jpeg|webp);base64,[a-z\d+/=\r\n]+$/i.test(value)) {
    throw new LocalizedError('invalidBackground');
  }
  return value;
}
