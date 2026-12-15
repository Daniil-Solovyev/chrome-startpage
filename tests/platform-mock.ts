import { vi } from 'vitest';
import type { BookmarkNode } from '../src/types';
import { findNode, flatten } from '../src/lib/tree';

class TestEvent<T extends unknown[] = []> {
  listeners = new Set<(...args: T) => void>();
  addListener = (listener: (...args: T) => void) => { this.listeners.add(listener); };
  removeListener = (listener: (...args: T) => void) => { this.listeners.delete(listener); };
  emit = (...args: T) => { this.listeners.forEach(listener => listener(...args)); };
}
export const events = { onCreated: new TestEvent(), onRemoved: new TestEvent(), onChanged: new TestEvent(), onMoved: new TestEvent(), onChildrenReordered: new TestEvent(), onImportEnded: new TestEvent() };
export const storageChanged = new TestEvent<[Record<string, { newValue?: unknown }>, string]>();
export const memory: { tree: BookmarkNode[]; local: Record<string, unknown>; sync: Record<string, unknown>; nextId: number } = { tree: [], local: {}, sync: {}, nextId: 100 };
function area(name: 'local' | 'sync') {
  return {
    get: vi.fn(async (keys?: string | string[] | null) => structuredClone(keys == null ? memory[name] : Object.fromEntries((typeof keys === 'string' ? [keys] : keys).filter(key => key in memory[name]).map(key => [key, memory[name][key]])))),
    set: vi.fn(async (items: Record<string, unknown>) => {
      Object.assign(memory[name], structuredClone(items));
      storageChanged.emit(Object.fromEntries(Object.entries(items).map(([key, newValue]) => [key, { newValue }])), name);
    }),
    remove: vi.fn(async (keys: string | string[]) => { for (const key of typeof keys === 'string' ? [keys] : keys) delete memory[name][key]; }),
  };
}
export const testApi = {
  runtime: { id: 'test-only-extension', getURL: (path: string) => `chrome-extension://test-only-extension/${path}` },
  topSites: { get: vi.fn(async () => [{ title: 'Реальный ответ API в тесте', url: 'https://visited.example/' }]) },
  tabs: { create: vi.fn(async () => ({})) },
  storage: { local: area('local'), sync: area('sync'), onChanged: storageChanged },
  bookmarks: {
    ...events,
    getTree: vi.fn(async () => structuredClone(memory.tree)),
    get: vi.fn(async (id: string) => structuredClone([findNode(memory.tree, id)!])),
    getChildren: vi.fn(async (id: string) => structuredClone(findNode(memory.tree, id)?.children ?? [])),
    create: vi.fn(async (data: { parentId: string; title: string; url?: string }) => {
      const parent = findNode(memory.tree, data.parentId); if (!parent) throw new Error('Папка не найдена');
      const node = { ...data, id: String(memory.nextId++), ...(data.url ? {} : { children: [] }) };
      (parent.children ?? (parent.children = [])).push(node); events.onCreated.emit(); return structuredClone(node);
    }),
    update: vi.fn(async (id: string, changes: { title?: string; url?: string }) => { const node = findNode(memory.tree, id); if (!node) throw new Error('Закладка удалена'); Object.assign(node, changes); events.onChanged.emit(); return structuredClone(node); }),
    move: vi.fn(async (id: string, dest: { parentId: string; index?: number }) => {
      const node = findNode(memory.tree, id)!; const parent = findNode(memory.tree, node.parentId!)!; const target = findNode(memory.tree, dest.parentId)!;
      const oldIndex = parent.children!.findIndex(child => child.id === id); let index = dest.index ?? target.children!.length;
      if (parent === target && index > oldIndex) index--;
      parent.children!.splice(oldIndex, 1); target.children!.splice(index, 0, node); node.parentId = target.id; events.onMoved.emit(); return structuredClone(node);
    }),
    remove: vi.fn(async (id: string) => { const node = findNode(memory.tree, id)!; const parent = findNode(memory.tree, node.parentId!)!; parent.children = parent.children!.filter(child => child.id !== id); events.onRemoved.emit(); }),
    removeTree: vi.fn(async (id: string) => { const node = findNode(memory.tree, id)!; const parent = findNode(memory.tree, node.parentId!)!; parent.children = parent.children!.filter(child => child.id !== id); events.onRemoved.emit(); }),
  },
};
export function resetMock() {
  memory.tree = [{ id: '0', title: '', children: [
    { id: '1', parentId: '0', title: 'Панель закладок', children: [
      { id: '10', parentId: '1', title: 'Моя стартовая', children: [
        { id: '20', parentId: '10', title: 'Работа', children: [
          { id: '21', parentId: '20', title: 'Документы', children: [{ id: '22', parentId: '21', title: 'Справка', url: 'https://docs.example/' }] },
        ] },
        { id: '30', parentId: '10', title: 'Покупки', children: [] },
      ] },
      { id: '40', parentId: '1', title: 'Чужие закладки', children: [{ id: '41', parentId: '40', title: 'Сохранить', url: 'https://keep.example/' }] },
    ] },
    { id: '2', parentId: '0', title: 'Другие закладки', children: [] },
  ] }];
  memory.local = {}; memory.sync = {}; memory.nextId = 100;
  Object.values(events).forEach(event => event.listeners.clear()); storageChanged.listeners.clear();
  vi.clearAllMocks();
}
export const allNodes = () => flatten(memory.tree);
