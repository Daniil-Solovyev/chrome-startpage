import type { MouseEvent } from 'react';
import type { BookmarkNode } from '../types';
import { BookmarkCard, type MoveHandler } from './BookmarkCard';
import { EmptyState } from './ui';

export interface FolderContentProps {
  node: BookmarkNode; view: 'grid' | 'list'; colorFor: (node: BookmarkNode) => string;
  onOpen: (id: string) => void; onMenu: (event: MouseEvent, node: BookmarkNode) => void;
  onMove: MoveHandler;
}
export function FolderGrid({ node, view, colorFor, onOpen, onMenu, onMove }: FolderContentProps) {
  const folders = (node.children ?? []).filter(child => !child.url);
  const sites = (node.children ?? []).filter(child => child.url);
  const card = (child: BookmarkNode) => <BookmarkCard key={child.id} node={child} color={colorFor(child)} onOpen={onOpen} onMenu={onMenu} onMove={onMove} list={view === 'list'} />;
  const empty = !folders.length && !sites.length;
  return <div className={`folder-content${empty ? ' is-empty' : ''}`} onDragOver={event => { if (event.dataTransfer.types.includes('application/x-startpage-bookmark')) event.preventDefault(); }}
    onDrop={event => { event.preventDefault(); const id = event.dataTransfer.getData('application/x-startpage-bookmark'); if (id) onMove(id, node.id); }}>
    {folders.length > 0 && <div className={`folder-grid ${view === 'list' ? 'list-view' : ''}`}>{folders.map(card)}</div>}
    {sites.length > 0 && <div className="subsection-heading"><h3>Ссылки</h3></div>}
    {empty && <EmptyState title="В этой папке пока пусто"><p>Нажмите плюс справа сверху, чтобы добавить ссылку или создать папку.</p></EmptyState>}
    {sites.length > 0 && <div className={`sites-grid ${view === 'list' ? 'list-view' : ''}`}>{sites.map(card)}</div>}
    <div className="drop-hint">Перетащите сюда, чтобы переместить в «{node.title || 'Без названия'}»</div>
  </div>;
}
