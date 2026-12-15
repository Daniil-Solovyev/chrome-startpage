import { useMessages } from '../i18n';
import { useState, type DragEvent, type MouseEvent } from 'react';
import { MoreHorizontal } from 'lucide-react';
import type { BookmarkNode } from '../types';
import { countLinks } from '../lib/tree';
import { safeBookmarkHref } from '../lib/urls';
import { Favicon, FolderIcon, IconButton, SiteLink } from './ui';

export type MoveHandler = (sourceId: string, parentId: string, beforeId?: string, after?: boolean) => void;
export function BookmarkCard({ node, color, onOpen, onMenu, onMove, list = false }: {
  node: BookmarkNode; color: string; onOpen: (id: string) => void;
  onMenu: (event: MouseEvent, node: BookmarkNode) => void; onMove: MoveHandler; list?: boolean;
}) {
  const t = useMessages();
  const [drop, setDrop] = useState<'before' | 'inside' | 'after' | null>(null);
  const dragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes('application/x-startpage-bookmark')) return;
    event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'move';
    const r = event.currentTarget.getBoundingClientRect();
    const ratio = list ? (event.clientY - r.top) / r.height : (event.clientX - r.left) / r.width;
    setDrop(!node.url && ratio > 0.25 && ratio < 0.75 ? 'inside' : ratio < 0.5 ? 'before' : 'after');
  };
  return <div className={`bookmark-card ${node.url ? 'site-card' : 'folder-card'} glass ${drop ? `drop-${drop}` : ''}`} data-bookmark-id={node.id} draggable={node.parentId !== '0' && !node.unmodifiable}
    onDragStart={event => { event.dataTransfer.setData('application/x-startpage-bookmark', node.id); event.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => setDrop(null)}
    onDragOver={dragOver} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDrop(null); }}
    onDrop={event => { event.preventDefault(); event.stopPropagation(); const source = event.dataTransfer.getData('application/x-startpage-bookmark'); if (source && source !== node.id) { if (drop === 'inside') onMove(source, node.id); else if (node.parentId) onMove(source, node.parentId, node.id, drop === 'after'); } setDrop(null); }}
    onContextMenu={event => { event.preventDefault(); onMenu(event, node); }}>
    {node.url ? <SiteLink className="bookmark-main" href={safeBookmarkHref(node.url) ?? '#'} onClick={event => { if (!safeBookmarkHref(node.url!)) { event.preventDefault(); onMenu(event, node); } }} title={`${node.title}\n${node.url}${safeBookmarkHref(node.url) ? '' : '\n' + t.unsupportedLinkHint}`}><Favicon url={node.url} title={node.title} /><span className="bookmark-text"><span className="bookmark-title">{node.title || node.url}</span>{list && <span className="bookmark-count">{new URL(node.url).hostname}</span>}</span></SiteLink>
      : <button className="bookmark-main" onClick={() => onOpen(node.id)} title={node.title}><FolderIcon color={color} /><span className="bookmark-text"><span className="bookmark-title">{node.title || t.untitled}</span><span className="bookmark-count">{t.linkCount(countLinks(node))}</span></span></button>}
    <IconButton className="icon-button card-menu" label={t.actionsFor(node.title || t.untitled)} onClick={event => onMenu(event, node)}><MoreHorizontal size={14} /></IconButton>
  </div>;
}
