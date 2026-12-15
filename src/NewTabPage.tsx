import { messages, MessagesContext } from './i18n';
import { useCallback, useEffect, useLayoutEffect, useState, type CSSProperties, type MouseEvent } from 'react';
import { ArrowDown, ArrowUp, Check, ExternalLink, FolderPlus, LayoutGrid, List, Pencil, Pin, PinOff, Plus, Settings as SettingsIcon, Trash2, EyeOff, AlertCircle } from 'lucide-react';
import { Header } from './components/Header';
import { BookmarkBar } from './components/BookmarkBar';
import { BookmarkLibraryModal } from './components/BookmarkLibraryModal';
import { GoogleSearch } from './components/GoogleSearch';
import { QuickLinks } from './components/QuickLinks';
import { FolderGrid } from './components/FolderGrid';
import { FolderModal } from './components/FolderModal';
import { ContextMenu, type MenuItem } from './components/ContextMenu';
import { EditModal } from './components/EditModal';
import { ConfirmModal } from './components/ConfirmModal';
import { OnboardingModal } from './components/OnboardingModal';
import { SettingsModal } from './components/SettingsModal';
import { ImportModal, type ImportData } from './components/ImportModal';
import { AddTile, EmptyState, IconButton, LinkTarget } from './components/ui';
import { useStartPage } from './hooks/useStartPage';
import { api, errorMessage, isExtension } from './platform';
import { BookmarkService } from './services/BookmarkService';
import type { StartPageState } from './services/StartPageService';
import type { BookmarkNode, QuickLink, Settings } from './types';
import { ancestors, collectLinks, countLinks, findNode, flatten, pathKey, portableNodes } from './lib/tree';
import { canonicalUrl, safeBookmarkHref } from './lib/urls';
import { downloadJson, readJson } from './lib/files';
import { parseBookmarks, parseSettings, record, validateBackground } from './lib/validation';
import { saveQuickLink, toggleQuickPin, visibleQuickLinks } from './lib/quickLinks';

type Editor = { type: 'folder' | 'link' | 'quick'; parentId?: string; node?: BookmarkNode; quick?: QuickLink };
type Menu = { x: number; y: number } & ({ items: MenuItem[] } | { quickKey: string });
type Confirmation = { title: string; message: string; confirmLabel: string; danger?: boolean; onConfirm: () => Promise<void> };
export function NewTabPage({ initial }: { initial?: StartPageState } = {}) {
  const app = useStartPage(initial);
  const { settings, update, tree, root, ready, notify } = app;
  const t = messages[settings.language];
  useLayoutEffect(() => {
    document.documentElement.lang = settings.language;
    document.title = t.appName;
  }, [settings.language, t]);
  const [folderId, setFolderId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [incoming, setIncoming] = useState<ImportData | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const active = findNode(tree, folderId);
  const modalRootId = active && root && flatten([root]).some(node => node.id === active.id) ? root.id : active ? ancestors(tree, active.id)[0]?.id ?? active.id : '';
  const run = async (action: () => Promise<void>, message?: string) => {
    try { await action(); if (message) notify(message); } catch (error) { notify(errorMessage(error, t), true); }
  };
  const openMenu = (event: MouseEvent, content: MenuItem[] | { quickKey: string }) => {
    event.preventDefault(); const r = event.currentTarget.getBoundingClientRect();
    setMenu({ x: event.clientX || r.left, y: event.clientY || r.bottom, ...(Array.isArray(content) ? { items: content } : content) });
  };
  const openFolder = (id: string) => { setMenu(null); setFolderId(id); };
  const add = (type: 'folder' | 'link', parentId?: string) => {
    if (!isExtension) { notify(t.installForBookmarks, true); return; }
    if (!parentId && !root) { setOnboardingDismissed(false); return; }
    setEditor({ type, parentId: parentId ?? root?.id });
  };
  const move = (source: string, parent: string, before?: string, after?: boolean) => {
    void run(async () => { await BookmarkService.move(source, parent, before, after); await app.refresh(); }, t.moved);
  };
  const openAll = (node: BookmarkNode) => {
    const urls = collectLinks(node).map(item => item.url!).filter(url => /^https?:\/\//i.test(url));
    const action = async () => { for (const url of urls) await api().tabs.create({ url, active: false }); notify(t.tabsOpened(urls.length)); };
    if (urls.length > 10) setConfirmation({ title: t.openAllQuestion, message: t.openAllMessage(urls.length), confirmLabel: t.openTabs, onConfirm: action });
    else void run(action);
  };
  const bookmarkMenu = (event: MouseEvent, node: BookmarkNode) => {
    const editable = node.parentId !== '0' && !node.unmodifiable;
    const siblings = findNode(tree, node.parentId ?? null)?.children ?? [];
    const group = siblings.filter(child => Boolean(child.url) === Boolean(node.url));
    const position = group.findIndex(child => child.id === node.id);
    const items: MenuItem[] = [{ label: node.url ? t.openNewTab : t.openFolder, icon: <ExternalLink size={16} />, action: () => { if (node.url) { void run(async () => { if (!safeBookmarkHref(node.url!)) throw new Error(t.cannotOpen); await api().tabs.create({ url: node.url!, active: true }); }); } else openFolder(node.id); } }];
    if (!node.url && countLinks(node)) items.push({ label: t.openAll, icon: <ExternalLink size={16} />, action: () => openAll(node) });
    if (editable) {
      items.push({ label: node.url ? t.editLink : t.nameAndColor, icon: <Pencil size={16} />, action: () => setEditor({ type: node.url ? 'link' : 'folder', node }) });
      if (position > 0 && node.parentId) items.push({ label: t.moveUp, icon: <ArrowUp size={16} />, action: () => move(node.id, node.parentId!, group[position - 1].id) });
      if (position >= 0 && position < group.length - 1 && node.parentId) items.push({ label: t.moveDown, icon: <ArrowDown size={16} />, action: () => move(node.id, node.parentId!, group[position + 1].id, true) });
      items.push({ label: t.delete, icon: <Trash2 size={16} />, danger: true, action: () => setConfirmation({ title: node.url ? t.deleteLinkQuestion : t.deleteFolderQuestion, message: node.url ? t.deleteLinkMessage(node.title) : t.deleteFolderMessage(node.title, countLinks(node)), confirmLabel: t.delete, danger: true, onConfirm: async () => { await BookmarkService.remove(node); await app.refresh(); notify(t.deleted); } }) });
    }
    openMenu(event, items);
  };
  const updateQuick = (link: QuickLink, patch: Partial<Settings>, message: string) => {
    update(patch);
    const key = canonicalUrl(link.url);
    const visible = visibleQuickLinks({ ...settings, ...patch }, []).some(item => canonicalUrl(item.url) === key);
    notify(visible ? message : t.allSlotsPinned(message));
  };
  // Another tab can change the list while this menu is open.
  const quickMenuItems = (key: string) => {
    const links = visibleQuickLinks(settings, app.topSites);
    const index = links.findIndex(item => canonicalUrl(item.url) === key);
    if (!settings.showQuick || index === -1) return null;
    const link = links[index];
    const items: MenuItem[] = [
      { label: t.editLink, icon: <Pencil size={16} />, action: () => setEditor({ type: 'quick', quick: link }) },
      { label: link.pinned ? t.unpin : t.pin, icon: link.pinned ? <PinOff size={16} /> : <Pin size={16} />, action: () => {
        updateQuick(link, toggleQuickPin(settings, link), link.pinned ? t.unpinned : t.pinnedNotice);
      } },
    ];
    const reorder = (delta: number) => { const order = links.map(item => canonicalUrl(item.url)); [order[index], order[index + delta]] = [order[index + delta], order[index]]; update({ quickOrder: order }); };
    if (index > 0) items.push({ label: t.earlier, icon: <ArrowUp size={16} />, action: () => reorder(-1) });
    if (index < links.length - 1) items.push({ label: t.later, icon: <ArrowDown size={16} />, action: () => reorder(1) });
    items.push({ label: t.hideSite, icon: <EyeOff size={16} />, action: () => { update({ hidden: [...new Set([...settings.hidden, key])] }); notify(t.siteHidden); } });
    return items;
  };
  const menuItems = menu && ('quickKey' in menu ? quickMenuItems(menu.quickKey) : menu.items);
  useEffect(() => { if (menu && !menuItems) closeMenu(); }, [menu, menuItems, closeMenu]);
  const saveEditor = async (value: { title: string; url?: string; color?: string }) => {
    if (!editor) return;
    if (editor.type === 'quick') {
      const link = { id: editor.quick?.id ?? crypto.randomUUID(), title: value.title, url: value.url! };
      updateQuick(link, saveQuickLink(settings, link, editor.quick), t.siteSaved);
      return;
    }
    let id: string;
    if (editor.node) { await BookmarkService.edit(editor.node, value.title, value.url); id = editor.node.id; }
    else { if (!editor.parentId) throw new Error(t.selectRoot); id = (await BookmarkService.create(editor.parentId, value.title, value.url)).id; }
    if (value.color) await app.setColor(id, value.color); else await app.refresh();
    notify(t.bookmarkSaved);
  };
  const exportData = (type: 'settings' | 'bookmarks') => {
    if (type === 'settings') downloadJson('moya-startovaya-settings.json', { format: 'moya-startovaya-settings', version: 1, settings, customBackground: app.background });
    else if (root) downloadJson('moya-startovaya-bookmarks.json', { format: 'moya-startovaya-bookmarks', version: 1, title: root.title, children: portableNodes(root.children ?? [], tree, settings.folderColors) });
    notify(t.downloadReady);
  };
  const importFile = async (file: File) => {
    const value = await readJson(file);
    if (record(value) && value.format === 'moya-startovaya-settings' && value.version === 1) setIncoming({ kind: 'settings', settings: parseSettings(value.settings, settings.language), background: validateBackground(value.customBackground) });
    else { if (!root) throw new Error(t.needRootForImport); setIncoming({ kind: 'bookmarks', data: parseBookmarks(value, settings.language) }); }
  };
  const applyImport = async () => {
    if (!incoming) return;
    if (incoming.kind === 'settings') {
      await app.changeBackground(incoming.background);
      await app.applySettings({ ...incoming.settings, background: incoming.settings.background === 'custom' && !incoming.background ? 'mountains' : incoming.settings.background });
      setFolderId(null); setOnboardingDismissed(false);
    } else {
      if (!root) throw new Error(t.destinationMissing);
      const colors: Record<string, string> = {};
      await BookmarkService.importNodes(root.id, incoming.data.children, (id, color) => { colors[id] = color; });
      const nextTree = await app.refresh();
      update(prev => ({ ...prev, folderColors: { ...prev.folderColors, ...Object.fromEntries(Object.entries(colors).map(([id, color]) => [pathKey(nextTree, id), color])) } }));
    }
    notify(incoming.kind === 'settings' ? messages[incoming.settings.language].importDone : t.importDone);
  };
  const openAddMenu = (event: MouseEvent, node: BookmarkNode) => openMenu(event, [{ label: t.addLink, icon: <Plus size={16} />, action: () => add('link', node.id) }, { label: t.createFolder, icon: <FolderPlus size={16} />, action: () => add('folder', node.id) }]);
  const contentProps = (node: BookmarkNode) => ({ node, view: settings.view, colorFor: app.colorFor, onOpen: openFolder, onMenu: bookmarkMenu, onMove: move });
  const style = { '--dimming': settings.dimming, '--surface-opacity': settings.opacity, ...(settings.background === 'custom' && app.background ? { '--custom-background': `url("${app.background}")` } : {}) } as CSSProperties;
  if (!ready) return null;
  return <MessagesContext.Provider value={t}>
  <LinkTarget.Provider value={settings.openInNewTab ? '_blank' : '_self'}>
  <div className={`start-page theme-${settings.theme} background-${settings.background} size-${settings.cardSize}`} style={style}>
    <div className="wallpaper" aria-hidden="true" />
    <BookmarkBar tree={tree} onOpen={openFolder} onMenu={bookmarkMenu} onManage={() => setLibraryOpen(true)} colorFor={app.colorFor} />
    <Header />
    <main className="page-main"><GoogleSearch notify={notify} />
      {!isExtension && <p className="preview-notice">{t.preview}</p>}
      {app.fatal && <div className="error-panel" role="alert"><AlertCircle size={20} /><p>{app.fatal}</p><button className="button" onClick={() => window.location.reload()}>{t.retry}</button></div>}
      <>
        {settings.showQuick && <QuickLinks settings={settings} topSites={app.topSites} update={update} onHide={() => {
          update({ showQuick: false });
          notify(t.quickHidden);
        }} onAdd={() => { if (isExtension) setEditor({ type: 'quick' }); else notify(t.installFirst, true); }} onMenu={(event, link) => openMenu(event, { quickKey: canonicalUrl(link.url) })} />}
        {settings.showFolders && <section className="folders-section" aria-labelledby="folders-title"><div className="section-heading"><h2 id="folders-title">{t.myFolders}</h2><div className="section-actions"><IconButton label={settings.view === 'grid' ? t.listView : t.gridView} onClick={() => update({ view: settings.view === 'grid' ? 'list' : 'grid' })}>{settings.view === 'grid' ? <List size={21} /> : <LayoutGrid size={20} />}</IconButton>{root && <AddTile label={t.addItem} onClick={event => openAddMenu(event, root)} />}</div></div>
          {root ? <FolderGrid {...contentProps(root)} /> : <EmptyState title={t.organizeBookmarks}><p>{t.chooseOrCreate}</p><button className="button primary" onClick={() => { if (isExtension) setOnboardingDismissed(false); else notify(t.loadDist, true); }}><FolderPlus size={17} />{t.setupFolders}</button></EmptyState>}
        </section>}
      </>
    </main>
    <IconButton label={t.openSettings} className="floating-settings icon-button glass" onClick={() => setSettingsOpen(true)}><SettingsIcon size={20} /></IconButton>
    <div className="notices" aria-live="polite" aria-atomic="false">{app.notices.map(notice => <div key={notice.id} className={`toast glass ${notice.error ? 'toast-error' : ''}`} role={notice.error ? 'alert' : 'status'}>{notice.error ? <AlertCircle size={18} /> : <Check size={18} />}<span>{notice.message}</span></div>)}</div>
    {active && !active.url && <FolderModal {...contentProps(active)} tree={tree} rootId={modalRootId} onClose={() => setFolderId(null)} onAdd={event => openAddMenu(event, active)} onChangeView={() => update({ view: settings.view === 'grid' ? 'list' : 'grid' })} />}
    {settingsOpen && <SettingsModal settings={settings} update={update} root={root} background={app.background} changeBackground={app.changeBackground} onExport={exportData} onImport={importFile} onClose={() => setSettingsOpen(false)} />}
    {libraryOpen && <BookmarkLibraryModal tree={tree} root={root} onSelectRoot={async id => { await app.selectRoot(id); setFolderId(null); }} onChromeImport={id => {
      const source = findNode(tree, id);
      if (!source || !root) throw new Error(t.chooseImportFolder);
      if (flatten([source]).some(node => node.id === root.id)) throw new Error(t.invalidImportFolder);
      setIncoming({ kind: 'bookmarks', data: { format: 'moya-startovaya-bookmarks', version: 1, title: source.title, children: portableNodes(source.children ?? [], tree, settings.folderColors) } });
    }} onClose={() => setLibraryOpen(false)} />}
    {ready && !app.fatal && isExtension && !root && !onboardingDismissed && <OnboardingModal tree={tree} language={settings.language} onLanguageChange={language => update({ language })} missing={Boolean(settings.rootPath)} onSelect={app.selectRoot} onCreate={async () => {
      const base = tree[0]?.children?.find(node => node.id === '1') ?? tree[0]?.children?.find(node => !node.url && !node.unmodifiable);
      if (!base) throw new Error(t.noDefaultFolder);
      const created = await BookmarkService.create(base.id, t.appName);
      await app.refresh(); await app.selectRoot(created.id);
    }} onClose={() => setOnboardingDismissed(true)} />}
    {editor && <EditModal key={editor.node?.id ?? editor.quick?.id ?? `${editor.type}-${editor.parentId}`} type={editor.type} initial={editor.node ? { title: editor.node.title, url: editor.node.url, color: app.colorFor(editor.node) } : editor.quick} onSave={saveEditor} onClose={() => setEditor(null)} />}
    {confirmation && <ConfirmModal {...confirmation} onClose={() => setConfirmation(null)} />}
    {incoming && <ImportModal incoming={incoming} destination={root} onApply={applyImport} onClose={() => setIncoming(null)} />}
    {menu && menuItems && <ContextMenu x={menu.x} y={menu.y} items={menuItems} onClose={closeMenu} />}
  </div>
  </LinkTarget.Provider>
  </MessagesContext.Provider>;
}
