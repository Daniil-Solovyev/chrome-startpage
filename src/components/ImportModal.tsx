import { useState } from 'react';
import { Upload, Folder, Link } from 'lucide-react';
import type { BookmarkExport, BookmarkNode, PortableNode, Settings } from '../types';
import { importPlan } from '../lib/tree';
import { errorMessage } from '../platform';
import { FormError, Modal } from './ui';

export type ImportData = { kind: 'settings'; settings: Settings; background: string | null } | { kind: 'bookmarks'; data: BookmarkExport };
export function ImportModal({ incoming, destination, onApply, onClose }: { incoming: ImportData; destination?: BookmarkNode; onApply: () => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const plan = incoming.kind === 'bookmarks' ? importPlan(destination?.children ?? [], incoming.data.children) : null;
  return <Modal title="Предпросмотр импорта" icon={<Upload size={22} />} locked={busy} onClose={onClose} wide className="import-modal">
    {incoming.kind === 'settings' ? <><p className="muted">Текущие настройки будут заменены. Закладки Chrome сохранятся.</p><dl className="import-summary"><div><dt>Сайтов без закрепления</dt><dd>{incoming.settings.manual.length}</dd></div><div><dt>Закреплённых сайтов</dt><dd>{incoming.settings.pinned.length}</dd></div><div><dt>Скрытых сайтов</dt><dd>{incoming.settings.hidden.length}</dd></div><div><dt>Цветов папок</dt><dd>{Object.keys(incoming.settings.folderColors).length}</dd></div><div><dt>Свой фон</dt><dd>{incoming.background ? 'Есть' : 'Нет'}</dd></div></dl><p className="small-note">Если корневая папка не найдётся на этом компьютере, её можно будет выбрать заново.</p></> : <><p className="muted">В папку «{destination?.title ?? 'папка не выбрана'}» будут добавлены:</p><dl className="import-summary"><div><dt>Новых папок</dt><dd>{plan?.folders}</dd></div><div><dt>Новых ссылок</dt><dd>{plan?.links}</dd></div><div><dt>Совпадений для объединения</dt><dd>{plan?.duplicates}</dd></div></dl><div className="import-tree"><PreviewNodes nodes={incoming.data.children} /></div><p className="small-note">Совпадающие папки объединяются. Одинаковые ссылки в одной папке пропускаются. Импорт не удаляет существующие закладки.</p></>}
    <FormError error={error} /><div className="form-actions"><button className="button" disabled={busy} onClick={onClose}>Отмена</button><button className="button primary" disabled={busy || (incoming.kind === 'bookmarks' && !destination)} onClick={() => { setBusy(true); setError(''); void onApply().then(onClose).catch(error => setError(`${errorMessage(error)} Уже добавленные элементы сохранены; повторный импорт пропустит совпадения.`)).finally(() => setBusy(false)); }}>{busy ? 'Импортируем…' : 'Применить импорт'}</button></div>
  </Modal>;
}
function PreviewNodes({ nodes }: { nodes: PortableNode[] }) {
  return <ul>{nodes.slice(0, 200).map((node, index) => <li key={index}>{node.url ? <span title={node.url}><Link size={14} />{node.title || node.url}</span> : <details><summary><Folder size={15} />{node.title || 'Без названия'}<small>{node.children?.length ?? 0}</small></summary><PreviewNodes nodes={node.children ?? []} /></details>}</li>)}{nodes.length > 200 && <li className="muted">И ещё {nodes.length - 200} элементов; они также будут импортированы.</li>}</ul>;
}
