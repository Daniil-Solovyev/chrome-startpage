import { useId, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { ancestors, flatten } from '../lib/tree';
import type { BookmarkNode } from '../types';
import { FolderIcon } from './ui';

export function FolderPicker({ tree, value, onChange, excluded = [] }: { tree: BookmarkNode[]; value: string; onChange: (id: string) => void; excluded?: string[] }) {
  const [query, setQuery] = useState('');
  const groupId = useId();
  const folders = useMemo(() => flatten(tree).filter(node => !node.url && node.id !== '0' && !node.unmodifiable).map(node => ({ node, path: ancestors(tree, node.id).map(item => item.title || 'Без названия').join(' / ') })), [tree]);
  const options = folders.filter(item => item.path.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru')));
  return <div className="folder-picker"><label className="picker-search"><Search size={17} /><input aria-label="Найти папку" placeholder="Найти папку…" value={query} onChange={event => setQuery(event.target.value)} /></label>
    <div className="folder-options" role="radiogroup" aria-label="Папка назначения">{options.map(({ node, path }) => <label key={node.id} className={`folder-option ${value === node.id ? 'selected' : ''} ${excluded.includes(node.id) ? 'disabled' : ''}`} title={path}><input type="radio" name={groupId} value={node.id} checked={value === node.id} disabled={excluded.includes(node.id)} onChange={() => onChange(node.id)} /><FolderIcon small /><span>{path}</span></label>)}{!options.length && <p className="muted">Папки не найдены.</p>}</div>
  </div>;
}
