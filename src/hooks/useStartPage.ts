import { messages, LocalizedError } from '../i18n/messages';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULTS, COLORS, type BookmarkNode, type Notice, type Settings } from '../types';
import { BookmarkService } from '../services/BookmarkService';
import { StorageService } from '../services/StorageService';
import { loadStartPage, type StartPageState } from '../services/StartPageService';
import { errorMessage, isExtension } from '../platform';
import { findNode, folderPaths, nodePath, pathKey, rebaseColors, remapColors, resolvePath } from '../lib/tree';

export function useStartPage(initial?: StartPageState) {
  const [settings, setSettings] = useState<Settings>(() => initial?.settings ?? structuredClone(DEFAULTS));
  const [tree, setTree] = useState<BookmarkNode[]>(() => initial?.tree ?? []);
  const [rootId, setRootId] = useState<string | null>(() => initial?.rootId ?? null);
  const [background, setBackground] = useState<string | null>(() => initial?.background ?? null);
  const [topSites, setTopSites] = useState<{ title: string; url: string }[]>(() => initial?.topSites ?? []);
  const [ready, setReady] = useState(Boolean(initial) || !isExtension);
  const [fatal, setFatal] = useState(initial?.fatal ?? '');
  const [notices, setNotices] = useState<Notice[]>([]);
  const settingsRef = useRef(settings); const treeRef = useRef(tree); const rootRef = useRef(rootId);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const revision = useRef(0); const storageRequest = useRef(0);
  const refreshQueue = useRef<Promise<BookmarkNode[]>>(Promise.resolve([]));
  const noticeTimers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const notify = useCallback((message: string, error = false) => {
    const id = Date.now() + Math.random();
    setNotices(prev => [...prev.slice(-2), { id, message, error }]);
    const timer = setTimeout(() => { setNotices(prev => prev.filter(notice => notice.id !== id)); noticeTimers.current.delete(timer); }, error ? 9000 : 4500);
    noticeTimers.current.add(timer);
  }, []);
  const update = useCallback((patch: Partial<Settings> | ((prev: Settings) => Settings)) => {
    const next = typeof patch === 'function' ? patch(settingsRef.current) : { ...settingsRef.current, ...patch };
    revision.current++;
    settingsRef.current = next; setSettings(next);
    if (!isExtension) return;
    // Save locally immediately; debounce only sync writes (including range sliders).
    void StorageService.stage(next).catch(error => notify(errorMessage(error, messages[settingsRef.current.language]), true));
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void StorageService.save(settingsRef.current).then(warning => { if (warning) notify(warning, true); }).catch(error => notify(errorMessage(error, messages[settingsRef.current.language]), true));
    }, 600);
  }, [notify]);
  const refresh = useCallback(() => {
    const operation = async () => {
    const next = await BookmarkService.getTree();
    const previous = treeRef.current;
    treeRef.current = next; setTree(next);
    const root = findNode(next, rootRef.current);
    if (rootRef.current && (!root || root.url)) { rootRef.current = null; setRootId(null); }
    const current = settingsRef.current;
    const paths = folderPaths(next);
    const colors = remapColors(folderPaths(previous), paths, current.folderColors);
    const newPath = root ? nodePath(next, root.id) : current.rootPath;
    if (JSON.stringify(colors) !== JSON.stringify(current.folderColors) || JSON.stringify(newPath) !== JSON.stringify(current.rootPath)) update({ folderColors: colors, rootPath: newPath });
    if (root) await StorageService.saveRoot(root.id, JSON.stringify(newPath));
    await StorageService.saveFolderPaths(paths);
      return next;
    };
    const pending = refreshQueue.current.catch(() => treeRef.current).then(operation);
    refreshQueue.current = pending;
    return pending;
  }, [update]);
  useEffect(() => {
    if (!isExtension) return;
    let cancelled = false; let unsubBookmarks = () => {}; let unsubStorage = () => {};
    const hydrate = async () => {
      try {
        const loaded = initial ?? await loadStartPage();
        if (cancelled) return;
        if (loaded.fatal) { setFatal(loaded.fatal); return; }
        treeRef.current = loaded.tree; setTree(loaded.tree);
        const paths = folderPaths(loaded.tree);
        settingsRef.current = loaded.settings; setSettings(loaded.settings);
        rootRef.current = loaded.rootId; setRootId(loaded.rootId);
        setBackground(loaded.background); setTopSites(loaded.topSites);
        if (loaded.topSitesFailed) notify(messages[loaded.settings.language].topSitesFailed, true);
        const beforeStartupSave = revision.current;
        unsubBookmarks = BookmarkService.subscribe(() => { void refresh().catch(error => notify(errorMessage(error, messages[settingsRef.current.language]), true)); });
        unsubStorage = StorageService.subscribe(() => {
          const before = revision.current; const request = ++storageRequest.current;
          void StorageService.load().then(incoming => {
            if (cancelled) return;
            if (before !== revision.current || request !== storageRequest.current) return;
            if (JSON.stringify(incoming.settings) !== JSON.stringify(settingsRef.current)) {
              settingsRef.current = incoming.settings; setSettings(incoming.settings);
              const currentNode = findNode(treeRef.current, rootRef.current);
              const selectedRoot = currentNode && JSON.stringify(nodePath(treeRef.current, currentNode.id)) === JSON.stringify(incoming.settings.rootPath) ? currentNode : resolvePath(treeRef.current, incoming.settings.rootPath);
              rootRef.current = selectedRoot?.id ?? null; setRootId(selectedRoot?.id ?? null);
            }
            setBackground(incoming.background);
          }).catch(error => notify(errorMessage(error, messages[settingsRef.current.language]), true));
        });
        await StorageService.saveFolderPaths(paths);
        if (cancelled) return;
        const unchanged = () => beforeStartupSave === revision.current && settingsRef.current === loaded.settings && rootRef.current === loaded.rootId;
        if (loaded.rootId && unchanged()) await StorageService.saveRoot(loaded.rootId, JSON.stringify(loaded.settings.rootPath));
        if (!cancelled && loaded.needsSync && unchanged()) update(loaded.settings);
      } catch (error) { if (!cancelled) setFatal(errorMessage(error, messages[settingsRef.current.language])); }
      finally { if (!cancelled) setReady(true); }
    };
    void hydrate();
    return () => { cancelled = true; unsubBookmarks(); unsubStorage(); };
  }, [initial, notify, refresh, update]);
  useEffect(() => () => { clearTimeout(saveTimer.current); noticeTimers.current.forEach(clearTimeout); }, []);
  const selectRoot = async (id: string) => {
    const node = findNode(treeRef.current, id);
    if (!node || node.url || node.id === '0') throw new LocalizedError('chooseAvailableFolder');
    const path = nodePath(treeRef.current, id);
    const colors = !rootRef.current && settingsRef.current.rootPath ? rebaseColors(settingsRef.current.folderColors, settingsRef.current.rootPath, path) : settingsRef.current.folderColors;
    rootRef.current = id; setRootId(id);
    await StorageService.saveRoot(id, JSON.stringify(path)); update({ rootPath: path, folderColors: colors });
  };
  const applySettings = async (next: Settings) => {
    const root = resolvePath(treeRef.current, next.rootPath);
    rootRef.current = root?.id ?? null; setRootId(root?.id ?? null);
    if (root) await StorageService.saveRoot(root.id, JSON.stringify(next.rootPath)); else await StorageService.clearRoot();
    update(next);
  };
  const colorFor = (node: BookmarkNode) => settings.folderColors[pathKey(tree, node.id)] ?? COLORS[Math.max(0, (findNode(tree, node.parentId ?? null)?.children ?? []).filter(child => !child.url).findIndex(child => child.id === node.id)) % COLORS.length];
  const setColor = async (id: string, color: string) => {
    const nodes = await refresh();
    update(prev => ({ ...prev, folderColors: { ...prev.folderColors, [pathKey(nodes, id)]: color } }));
  };
  const changeBackground = async (data: string | null) => {
    await StorageService.saveBackground(data); setBackground(data); update({ background: data ? 'custom' : 'mountains' });
  };
  return { settings, update, applySettings, tree, root: findNode(tree, rootId), selectRoot, background, changeBackground, topSites, ready, fatal, notices, notify, refresh, colorFor, setColor };
}
