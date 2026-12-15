import { api } from '../platform';
import type { BookmarkNode, PortableNode } from '../types';
import { canMove, chromeMoveIndex } from '../lib/tree';
import { canonicalUrl, normalizeBookmarkUrl } from '../lib/urls';

export const BookmarkService = {
  getTree: () => api().bookmarks.getTree(),
  async create(parentId: string, title: string, url?: string) {
    return api().bookmarks.create({ parentId, title: title.trim(), ...(url ? { url: normalizeBookmarkUrl(url) } : {}) });
  },
  async edit(node: BookmarkNode, title: string, url?: string) {
    if (node.parentId === '0' || node.unmodifiable) throw new Error('Эту папку Chrome нельзя изменять.');
    return api().bookmarks.update(node.id, { title: title.trim(), ...(url ? { url: normalizeBookmarkUrl(url) } : {}) });
  },
  async remove(node: BookmarkNode) {
    if (!node.parentId || node.parentId === '0' || node.unmodifiable) throw new Error('Эту папку Chrome нельзя удалить.');
    if (node.url) await api().bookmarks.remove(node.id); else await api().bookmarks.removeTree(node.id);
  },
  async move(id: string, parentId: string, beforeId?: string, after = false) {
    const tree = await this.getTree();
    if (!canMove(tree, id, parentId)) throw new Error('Нельзя переместить папку в себя или свою подпапку.');
    const siblings = await api().bookmarks.getChildren(parentId);
    const index = chromeMoveIndex(siblings, id, beforeId, after);
    await api().bookmarks.move(id, { parentId, index });
  },
  subscribe(listener: () => void) {
    const b = api().bookmarks;
    let timer: ReturnType<typeof setTimeout>;
    const changed = () => { clearTimeout(timer); timer = setTimeout(listener, 60); };
    const events = [b.onCreated, b.onRemoved, b.onChanged, b.onMoved, b.onChildrenReordered, b.onImportEnded];
    events.forEach(event => event.addListener(changed));
    return () => { clearTimeout(timer); events.forEach(event => event.removeListener(changed)); };
  },
  async importNodes(parentId: string, nodes: PortableNode[], setColor: (id: string, color: string) => void): Promise<number> {
    let created = 0;
    const walk = async (target: string, items: PortableNode[]) => {
      const children = await api().bookmarks.getChildren(target);
      for (const item of items) {
        if (item.url) {
          const url = normalizeBookmarkUrl(item.url);
          if (children.some(node => node.url && canonicalUrl(node.url) === canonicalUrl(url))) continue;
          const node = await this.create(target, item.title, url); children.push(node); created++;
        } else {
          let folder = children.find(node => !node.url && node.title === item.title);
          if (!folder) { folder = await this.create(target, item.title); children.push(folder); created++; }
          if (item.color) setColor(folder.id, item.color);
          await walk(folder.id, item.children ?? []);
        }
      }
    };
    await walk(parentId, nodes); return created;
  },
};
