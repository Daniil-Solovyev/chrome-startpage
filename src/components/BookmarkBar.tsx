import { useMessages } from '../i18n';
import { FolderCog } from 'lucide-react';
import type { MouseEvent } from 'react';
import type { BookmarkNode } from '../types';
import { safeBookmarkHref } from '../lib/urls';
import { Favicon, FolderIcon, IconButton, SiteLink } from './ui';

export function BookmarkBar({ tree, onOpen, onMenu, onManage, colorFor }: { tree: BookmarkNode[]; onOpen: (id: string) => void; onMenu: (event: MouseEvent, node: BookmarkNode) => void; onManage: () => void; colorFor: (node: BookmarkNode) => string }) {
  const t = useMessages();
  const roots = tree[0]?.children ?? [];
  const bar = roots.find(node => node.id === '1') ?? roots.find(node => !node.url && !node.unmodifiable);
  const other = roots.filter(node => node.id !== bar?.id && !node.url && node.children?.length);
  const entries = [...(bar?.children ?? []), ...other];
  return <nav className="bookmark-bar glass" aria-label={t.bookmarksBar}>
    <div className="bookmark-bar-items">{entries.map(node => node.url ? <SiteLink key={node.id} className="bookmark-bar-item" href={safeBookmarkHref(node.url) ?? '#'} onClick={event => { if (!safeBookmarkHref(node.url!)) { event.preventDefault(); onMenu(event, node); } }} onContextMenu={event => { event.preventDefault(); onMenu(event, node); }} title={`${node.title}\n${node.url}`}><Favicon url={node.url} title={node.title} /><span>{node.title || node.url}</span></SiteLink> : <button key={node.id} className="bookmark-bar-item" title={node.title} onClick={() => onOpen(node.id)} onContextMenu={event => { event.preventDefault(); onMenu(event, node); }}><FolderIcon small color={colorFor(node)} /><span>{node.title || t.untitled}</span></button>)}
      {!entries.length && <span className="bookmark-bar-empty">{t.barEmpty}</span>}
    </div>
    <IconButton label={t.manageBookmarks} onClick={onManage}><FolderCog size={18} /></IconButton>
  </nav>;
}
