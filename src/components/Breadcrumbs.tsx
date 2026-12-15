import { useMessages } from '../i18n';
import { ArrowLeft, ChevronRight, Home } from 'lucide-react';
import type { BookmarkNode } from '../types';
import type { MoveHandler } from './BookmarkCard';
import { FolderIcon, IconButton } from './ui';

export function Breadcrumbs({ path, onNavigate, onMove, colorFor }: { path: BookmarkNode[]; onNavigate: (id: string) => void; onMove: MoveHandler; colorFor: (node: BookmarkNode) => string }) {
  const t = useMessages();
  return <nav className="breadcrumbs" aria-label={t.folderPath}>{path.length > 1 && <IconButton label={t.upOneLevel} onClick={() => onNavigate(path[path.length - 2].id)}><ArrowLeft size={19} /></IconButton>}
    {path.map((node, index) => <span key={node.id} className="crumb-wrap">{index > 0 && <ChevronRight size={15} />}<button aria-current={index === path.length - 1 ? 'location' : undefined} onClick={() => onNavigate(node.id)} title={node.title}
      onDragOver={event => { if (event.dataTransfer.types.includes('application/x-startpage-bookmark')) event.preventDefault(); }} onDrop={event => { event.preventDefault(); const id = event.dataTransfer.getData('application/x-startpage-bookmark'); if (id) onMove(id, node.id); }}>
      {index === 0 ? <Home size={15} /> : <FolderIcon color={colorFor(node)} small />}<span>{node.title || t.untitled}</span>
    </button></span>)}
  </nav>;
}
