import { useState } from 'react';
import { FolderCog, FolderInput, FolderOpen } from 'lucide-react';
import type { BookmarkNode } from '../types';
import { ancestors } from '../lib/tree';
import { errorMessage } from '../platform';
import { FolderPicker } from './FolderPicker';
import { FormError, Modal } from './ui';

export function BookmarkLibraryModal({ tree, root, onSelectRoot, onChromeImport, onClose }: { tree: BookmarkNode[]; root?: BookmarkNode; onSelectRoot: (id: string) => Promise<void>; onChromeImport: (id: string) => void; onClose: () => void }) {
  const [selected, setSelected] = useState(root?.id ?? ''); const [source, setSource] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  return <Modal title="Управление закладками" icon={<FolderCog size={22} />} onClose={onClose} locked={busy} wide className="bookmark-library-modal">
    <div className="bookmark-library-columns"><section><h3>Папка для стартовой страницы</h3><p className="muted root-description">{root ? ancestors(tree, root.id).map(node => node.title).join(' / ') : 'Папка пока не выбрана'}</p><FolderPicker tree={tree} value={selected} onChange={setSelected} /><button className="button primary" disabled={!selected || busy} onClick={() => { setBusy(true); setError(''); void onSelectRoot(selected).then(onClose).catch(error => setError(errorMessage(error))).finally(() => setBusy(false)); }}><FolderOpen size={17} />Выбрать папку</button></section>
      <section><h3>Добавить из другой папки</h3><p className="muted">Копирование в текущую папку с предпросмотром. Оригиналы останутся на месте.</p><FolderPicker tree={tree} value={source} onChange={setSource} /><button className="button" disabled={!root || !source || busy} onClick={() => { setError(''); try { onChromeImport(source); } catch (error) { setError(errorMessage(error)); } }}><FolderInput size={17} />Предпросмотр импорта</button></section></div>
    <FormError error={error} />
  </Modal>;
}
