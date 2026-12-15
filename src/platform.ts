import { messages, LocalizedError } from './i18n/messages';
import type { BookmarkNode } from './types';

interface ChromeEvent { addListener(listener: () => void): void; removeListener(listener: () => void): void }
interface StorageArea {
  get(keys?: string | string[] | null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string | string[]): Promise<void>;
}
interface ChromeApi {
  runtime: { id?: string; getURL(path: string): string };
  bookmarks: {
    getTree(): Promise<BookmarkNode[]>;
    get(id: string): Promise<BookmarkNode[]>;
    getChildren(id: string): Promise<BookmarkNode[]>;
    create(data: { parentId: string; title: string; url?: string; index?: number }): Promise<BookmarkNode>;
    update(id: string, changes: { title?: string; url?: string }): Promise<BookmarkNode>;
    move(id: string, destination: { parentId: string; index?: number }): Promise<BookmarkNode>;
    remove(id: string): Promise<void>;
    removeTree(id: string): Promise<void>;
    onCreated: ChromeEvent; onRemoved: ChromeEvent; onChanged: ChromeEvent;
    onMoved: ChromeEvent; onChildrenReordered: ChromeEvent; onImportEnded: ChromeEvent;
  };
  topSites: { get(): Promise<{ title: string; url: string }[]> };
  tabs: { create(properties: { url: string; active?: boolean }): Promise<unknown> };
  storage: {
    local: StorageArea; sync: StorageArea;
    onChanged: {
      addListener(listener: (changes: Record<string, { newValue?: unknown }>, area: string) => void): void;
      removeListener(listener: (changes: Record<string, { newValue?: unknown }>, area: string) => void): void;
    };
  };
}
export const chromeApi = (globalThis as unknown as { chrome?: ChromeApi }).chrome;
export const isExtension = Boolean(chromeApi?.runtime?.id && chromeApi.bookmarks);
export function api(): ChromeApi {
  if (!isExtension || !chromeApi) throw new LocalizedError('installExtension');
  return chromeApi;
}
export function errorMessage(error: unknown, t = messages.ru): string {
  if (error instanceof LocalizedError) return t[error.key];
  return error instanceof Error ? error.message : t.actionFailed;
}
