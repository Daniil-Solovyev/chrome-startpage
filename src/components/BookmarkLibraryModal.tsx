import { useMessages } from '../i18n';
import { useState } from 'react';
import { FolderCog, FolderInput, FolderOpen } from 'lucide-react';
import type { BookmarkNode } from '../types';
import { ancestors } from '../lib/tree';
import { errorMessage } from '../platform';
import { FolderPicker } from './FolderPicker';
import { FormError, Modal } from './ui';

export function BookmarkLibraryModal({ tree, root, onSelectRoot, onChromeImport, onClose }: { tree: BookmarkNode[]; root?: BookmarkNode; onSelectRoot: (id: string) => Promise<void>; onChromeImport: (id: string) => void; onClose: () => void }) {
  const t = useMessages();
  const [selected, setSelected] = useState(root?.id ?? ''); const [source, setSource] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  return <Modal title={t.manageBookmarks} icon={<FolderCog size={22} />} onClose={onClose} locked={busy} wide className="bookmark-library-modal">
    <div className="bookmark-library-columns"><section><h3>{t.startFolder}</h3><p className="muted root-description">{root ? ancestors(tree, root.id).map(node => node.title).join(' / ') : t.noFolder}</p><FolderPicker tree={tree} value={selected} onChange={setSelected} /><button className="button primary" disabled={!selected || busy} onClick={() => { setBusy(true); setError(''); void onSelectRoot(selected).then(onClose).catch(error => setError(errorMessage(error, t))).finally(() => setBusy(false)); }}><FolderOpen size={17} />{t.chooseFolder}</button></section>
      <section><h3>{t.addFromFolder}</h3><p className="muted">{t.copyPreview}</p><FolderPicker tree={tree} value={source} onChange={setSource} /><button className="button" disabled={!root || !source || busy} onClick={() => { setError(''); try { onChromeImport(source); } catch (error) { setError(errorMessage(error, t)); } }}><FolderInput size={17} />{t.importPreview}</button></section></div>
    <FormError error={error} />
  </Modal>;
}
