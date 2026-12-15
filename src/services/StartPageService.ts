import { api, errorMessage, isExtension } from '../platform';
import { DEFAULTS, type BookmarkNode, type Settings } from '../types';
import { findNode, folderPaths, nodePath, remapColors, resolvePath } from '../lib/tree';
import { BookmarkService } from './BookmarkService';
import { StorageService } from './StorageService';

export interface StartPageState {
  settings: Settings;
  tree: BookmarkNode[];
  rootId: string | null;
  background: string | null;
  topSites: { title: string; url: string }[];
  needsSync: boolean;
  topSitesFailed: boolean;
  fatal: string;
}

export async function loadStartPage(): Promise<StartPageState> {
  const empty: StartPageState = { settings: structuredClone(DEFAULTS), tree: [], rootId: null, background: null, topSites: [], needsSync: false, topSitesFailed: false, fatal: '' };
  if (!isExtension) return empty;
  try {
    let topSitesFailed = false;
    const [tree, saved, topSites] = await Promise.all([
      BookmarkService.getTree(), StorageService.load(),
      api().topSites.get().catch(() => { topSitesFailed = true; return []; }),
    ]);
    const selected = saved.rootPath === JSON.stringify(saved.settings.rootPath) ? findNode(tree, saved.rootId) : undefined;
    const root = (selected && !selected.url ? selected : undefined) ?? resolvePath(tree, saved.settings.rootPath);
    const settings = { ...saved.settings, rootPath: root ? nodePath(tree, root.id) : saved.settings.rootPath, folderColors: remapColors(saved.folderPaths, folderPaths(tree), saved.settings.folderColors) };
    return { settings, tree, rootId: root?.id ?? null, background: saved.background, topSites, needsSync: saved.needsSync || JSON.stringify(settings) !== JSON.stringify(saved.settings), topSitesFailed, fatal: '' };
  } catch (error) {
    return { ...empty, fatal: errorMessage(error) };
  }
}

export async function prepareStartPage(): Promise<StartPageState> {
  const state = await loadStartPage();
  if (state.settings.background !== 'plain') {
    const image = new Image();
    image.src = state.settings.background === 'custom' && state.background ? state.background : new URL('mountains.jpg', document.baseURI).href;
    try { await image.decode(); } catch { /* A missing background must not block the page. */ }
  }
  return state;
}
