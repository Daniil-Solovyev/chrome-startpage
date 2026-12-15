import { useMessages } from '../i18n';
import { useState } from 'react';
import { Upload, Folder, Link } from 'lucide-react';
import type { BookmarkExport, BookmarkNode, PortableNode, Settings } from '../types';
import { importPlan } from '../lib/tree';
import { errorMessage } from '../platform';
import { FormError, Modal } from './ui';

export type ImportData = { kind: 'settings'; settings: Settings; background: string | null } | { kind: 'bookmarks'; data: BookmarkExport };
export function ImportModal({ incoming, destination, onApply, onClose }: { incoming: ImportData; destination?: BookmarkNode; onApply: () => Promise<void>; onClose: () => void }) {
  const t = useMessages();
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const plan = incoming.kind === 'bookmarks' ? importPlan(destination?.children ?? [], incoming.data.children) : null;
  return <Modal title={t.importPreview} icon={<Upload size={22} />} locked={busy} onClose={onClose} wide className="import-modal">
    {incoming.kind === 'settings' ? <><p className="muted">{t.replaceSettings}</p><dl className="import-summary"><div><dt>{t.unpinnedCount}</dt><dd>{incoming.settings.manual.length}</dd></div><div><dt>{t.pinnedCount}</dt><dd>{incoming.settings.pinned.length}</dd></div><div><dt>{t.hiddenCount}</dt><dd>{incoming.settings.hidden.length}</dd></div><div><dt>{t.folderColors}</dt><dd>{Object.keys(incoming.settings.folderColors).length}</dd></div><div><dt>{t.customBackground}</dt><dd>{incoming.background ? t.yes : t.no}</dd></div></dl><p className="small-note">{t.missingFolderHint}</p></> : <><p className="muted">{t.importInto(destination?.title ?? t.folderNotSelected)}</p><dl className="import-summary"><div><dt>{t.newFolders}</dt><dd>{plan?.folders}</dd></div><div><dt>{t.newLinks}</dt><dd>{plan?.links}</dd></div><div><dt>{t.matches}</dt><dd>{plan?.duplicates}</dd></div></dl><div className="import-tree"><PreviewNodes nodes={incoming.data.children} /></div><p className="small-note">{t.mergeHint}</p></>}
    <FormError error={error} /><div className="form-actions"><button className="button" disabled={busy} onClick={onClose}>{t.cancel}</button><button className="button primary" disabled={busy || (incoming.kind === 'bookmarks' && !destination)} onClick={() => { setBusy(true); setError(''); void onApply().then(onClose).catch(error => setError(t.partialImport(errorMessage(error, t)))).finally(() => setBusy(false)); }}>{busy ? t.importing : t.applyImport}</button></div>
  </Modal>;
}
function PreviewNodes({ nodes }: { nodes: PortableNode[] }) {
  const t = useMessages();
  return <ul>{nodes.slice(0, 200).map((node, index) => <li key={index}>{node.url ? <span title={node.url}><Link size={14} />{node.title || node.url}</span> : <details><summary><Folder size={15} />{node.title || t.untitled}<small>{node.children?.length ?? 0}</small></summary><PreviewNodes nodes={node.children ?? []} /></details>}</li>)}{nodes.length > 200 && <li className="muted">{t.moreItems(nodes.length - 200)}</li>}</ul>;
}
