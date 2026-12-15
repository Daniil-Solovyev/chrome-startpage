import { useMessages } from '../i18n';
import { List, LayoutGrid, MoreHorizontal } from 'lucide-react';
import type { MouseEvent } from 'react';
import { ancestors } from '../lib/tree';
import type { BookmarkNode } from '../types';
import { Breadcrumbs } from './Breadcrumbs';
import { FolderGrid, type FolderContentProps } from './FolderGrid';
import { AddTile, FolderIcon, IconButton, Modal } from './ui';

export function FolderModal({ tree, rootId, onClose, onAdd, ...props }: FolderContentProps & { tree: BookmarkNode[]; rootId: string; onClose: () => void; onChangeView: () => void; onAdd: (event: MouseEvent) => void }) {
  const t = useMessages();
  const path = ancestors(tree, props.node.id); const rootIndex = path.findIndex(node => node.id === rootId);
  return <Modal title={props.node.title || t.untitled} icon={<FolderIcon color={props.colorFor(props.node)} small />} onClose={onClose} wide className="folder-modal">
    <div className="folder-toolbar">
      <Breadcrumbs path={rootIndex >= 0 ? path.slice(rootIndex) : path} onNavigate={props.onOpen} onMove={props.onMove} colorFor={props.colorFor} />
      <IconButton label={props.view === 'grid' ? t.listView : t.gridView} onClick={props.onChangeView}>{props.view === 'grid' ? <List size={19} /> : <LayoutGrid size={19} />}</IconButton><IconButton label={t.folderActions} onClick={event => props.onMenu(event, props.node)}><MoreHorizontal size={19} /></IconButton><AddTile label={t.addItem} onClick={onAdd} />
    </div>
    <div key={props.node.id} className="folder-contents-transition"><FolderGrid {...props} /></div>
  </Modal>;
}
