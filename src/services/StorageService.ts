import { api, errorMessage } from '../platform';
import { DEFAULTS, type Settings } from '../types';
import { parseSettings, record, validateBackground } from '../lib/validation';

interface Snapshot { timestamp: number; settings: Settings }
const META = 'startpage.meta';
const PREFIX = 'startpage.part.';
let queue = Promise.resolve<string | null>(null);
function parseSnapshot(value: unknown): Snapshot | null {
  try {
    if (!record(value) || typeof value.timestamp !== 'number' || !Number.isFinite(value.timestamp)) return null;
    return { timestamp: value.timestamp, settings: parseSettings(value.settings) };
  } catch { return null; }
}
export const StorageService = {
  stage(settings: Settings): Promise<void> {
    return api().storage.local.set({ snapshot: { timestamp: Date.now(), settings } });
  },
  async load(): Promise<{ settings: Settings; background: string | null; rootId: string | null; rootPath: string | null; folderPaths: Record<string, string>; needsSync: boolean }> {
    const local = await api().storage.local.get(['snapshot', 'background', 'selectedRoot', 'folderPaths']);
    let saved = parseSnapshot(local.snapshot);
    let remoteTimestamp = 0;
    try {
      const sync = await api().storage.sync.get(null);
      const meta = sync[META];
      if (record(meta) && typeof meta.generation === 'string' && typeof meta.parts === 'number' && meta.parts > 0 && meta.parts <= 100) {
        const pieces = Array.from({ length: meta.parts }, (_, i) => sync[`${PREFIX}${meta.generation}.${i}`]);
        if (pieces.every(part => typeof part === 'string')) {
          const remote = parseSnapshot(JSON.parse(pieces.join('')) as unknown);
          remoteTimestamp = remote?.timestamp ?? 0;
          if (remote && (!saved || remote.timestamp > saved.timestamp)) saved = remote;
        }
      }
    } catch { /* Local snapshot remains available if sync is disabled or damaged. */ }
    const selected = record(local.selectedRoot) ? local.selectedRoot : {};
    let background: string | null = null;
    try { background = validateBackground(local.background); } catch { /* A damaged custom image falls back to mountains. */ }
    return {
      settings: saved?.settings ?? structuredClone(DEFAULTS), background,
      needsSync: !remoteTimestamp || Boolean(saved && saved.timestamp > remoteTimestamp),
      rootId: typeof selected.id === 'string' ? selected.id : null,
      rootPath: typeof selected.path === 'string' ? selected.path : null,
      folderPaths: record(local.folderPaths) ? Object.fromEntries(Object.entries(local.folderPaths).filter((entry): entry is [string, string] => typeof entry[1] === 'string')) : {},
    };
  },
  save(settings: Settings): Promise<string | null> {
    const snapshot: Snapshot = { timestamp: Date.now(), settings: structuredClone(settings) };
    const localSaved = api().storage.local.set({ snapshot });
    const write = async () => {
      await localSaved;
      try {
        const serialized = JSON.stringify(snapshot);
        // Keep each UTF-8 item below Chrome's 8192-byte limit; custom images stay local.
        if (new TextEncoder().encode(serialized).length > 44000) return 'Настройки сохранены на этом компьютере. Для синхронизации данных слишком много; используйте экспорт JSON.';
        const chars = Array.from(serialized); const generation = crypto.randomUUID();
        const pieces: Record<string, unknown> = {};
        for (let i = 0; i < chars.length; i += 1900) pieces[`${PREFIX}${generation}.${i / 1900}`] = chars.slice(i, i + 1900).join('');
        const old = await api().storage.sync.get(null);
        await api().storage.sync.set(pieces);
        await api().storage.sync.set({ [META]: { generation, parts: Object.keys(pieces).length } });
        const previous = old[META];
        // Never remove another tab/device's uncommitted generation.
        const obsolete = record(previous) && typeof previous.generation === 'string' ? Object.keys(old).filter(key => key.startsWith(`${PREFIX}${previous.generation}.`)) : [];
        if (obsolete.length) await api().storage.sync.remove(obsolete);
        return null;
      } catch (error) { return `Сохранено локально. Синхронизация Chrome пока недоступна: ${errorMessage(error)} Настройки можно перенести через JSON.`; }
    };
    queue = queue.catch(() => null).then(() => typeof navigator !== 'undefined' && navigator.locks ? navigator.locks.request('moya-startovaya-sync', write) : write());
    return queue;
  },
  saveRoot: (id: string, path: string) => api().storage.local.set({ selectedRoot: { id, path } }),
  clearRoot: () => api().storage.local.remove('selectedRoot'),
  saveFolderPaths: (paths: Record<string, string>) => api().storage.local.set({ folderPaths: paths }),
  saveBackground: (data: string | null) => data ? api().storage.local.set({ background: data }) : api().storage.local.remove('background'),
  subscribe(listener: () => void) {
    const changed = (changes: Record<string, { newValue?: unknown }>, area: string) => {
      if ((area === 'sync' && META in changes) || (area === 'local' && ('snapshot' in changes || 'background' in changes))) listener();
    };
    api().storage.onChanged.addListener(changed);
    return () => api().storage.onChanged.removeListener(changed);
  },
};
