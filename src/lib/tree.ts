import type { BookmarkNode, FolderPath, PortableNode } from '../types';
import { canonicalUrl } from './urls';

export function flatten(nodes: BookmarkNode[]): BookmarkNode[] {
  const result: BookmarkNode[] = [];
  const stack = [...nodes].reverse();
  while (stack.length) { const node = stack.pop()!; result.push(node); stack.push(...(node.children ?? []).slice().reverse()); }
  return result;
}
export function findNode(nodes: BookmarkNode[], id: string | null): BookmarkNode | undefined {
  return id ? flatten(nodes).find(node => node.id === id) : undefined;
}
export function countLinks(node: Pick<BookmarkNode, 'url' | 'children'> | PortableNode): number {
  let count = 0;
  const stack = [node];
  while (stack.length) { const item = stack.pop()!; if (item.url) count++; else stack.push(...(item.children ?? [])); }
  return count;
}
export function collectLinks(node: BookmarkNode): BookmarkNode[] {
  return flatten(node.children ?? []).filter(item => item.url);
}
export function canMove(nodes: BookmarkNode[], id: string, parentId: string): boolean {
  const node = findNode(nodes, id);
  const parent = findNode(nodes, parentId);
  return Boolean(node && node.parentId && node.parentId !== '0' && !node.unmodifiable && parent && !parent.url && parent.id !== '0' && !parent.unmodifiable && !flatten([node]).some(child => child.id === parentId));
}
export function ancestors(nodes: BookmarkNode[], id: string): BookmarkNode[] {
  const map = new Map(flatten(nodes).map(node => [node.id, node]));
  const path: BookmarkNode[] = [];
  let current = map.get(id);
  const visited = new Set<string>();
  while (current && current.id !== '0' && !visited.has(current.id)) {
    visited.add(current.id); path.unshift(current); current = current.parentId ? map.get(current.parentId) : undefined;
  }
  return path;
}
export function nodePath(nodes: BookmarkNode[], id: string): FolderPath {
  return ancestors(nodes, id).map(node => {
    const parent = findNode(nodes, node.parentId ?? null);
    const same = (parent?.children ?? nodes).filter(child => !child.url && child.title === node.title);
    return { title: node.title, occurrence: Math.max(0, same.findIndex(child => child.id === node.id)) };
  });
}
export function resolvePath(nodes: BookmarkNode[], path: FolderPath | null): BookmarkNode | undefined {
  if (!path?.length) return undefined;
  let children = nodes[0]?.id === '0' ? nodes[0].children ?? [] : nodes;
  let current: BookmarkNode | undefined;
  for (const part of path) {
    current = children.filter(node => !node.url && node.title === part.title)[part.occurrence];
    if (!current) return undefined;
    children = current.children ?? [];
  }
  return current;
}
export const pathKey = (nodes: BookmarkNode[], id: string): string => JSON.stringify(nodePath(nodes, id));
export function folderPaths(nodes: BookmarkNode[]): Record<string, string> {
  const result: Record<string, string> = {};
  const stack: { children: BookmarkNode[]; path: FolderPath }[] = [{ children: nodes[0]?.id === '0' ? nodes[0].children ?? [] : nodes, path: [] }];
  while (stack.length) {
    const { children, path } = stack.pop()!; const occurrences = new Map<string, number>();
    for (const node of children) {
      if (node.url) continue;
      const occurrence = occurrences.get(node.title) ?? 0; occurrences.set(node.title, occurrence + 1);
      const childPath = [...path, { title: node.title, occurrence }];
      result[node.id] = JSON.stringify(childPath); stack.push({ children: node.children ?? [], path: childPath });
    }
  }
  return result;
}
export function remapColors(previousPaths: Record<string, string>, currentPaths: Record<string, string>, colors: Record<string, string>): Record<string, string> {
  const result = { ...colors }; const assignments: [string, string][] = [];
  for (const [id, key] of Object.entries(previousPaths)) {
    if (colors[key]) { delete result[key]; if (currentPaths[id]) assignments.push([currentPaths[id], colors[key]]); }
  }
  for (const [key, color] of assignments) result[key] = color;
  return result;
}
export function rebaseColors(colors: Record<string, string>, from: FolderPath, to: FolderPath): Record<string, string> {
  const result = { ...colors }; const prefix = JSON.stringify(from);
  for (const [key, color] of Object.entries(colors)) {
    try {
      const path: unknown = JSON.parse(key);
      if (Array.isArray(path) && JSON.stringify(path.slice(0, from.length)) === prefix) {
        delete result[key]; result[JSON.stringify([...to, ...path.slice(from.length)])] = color;
      }
    } catch { /* Ignore obsolete or malformed metadata; bookmark contents are unaffected. */ }
  }
  return result;
}
export function chromeMoveIndex(siblings: BookmarkNode[], sourceId: string, beforeId?: string, after = false): number {
  const originalIndex = siblings.findIndex(node => node.id === sourceId);
  const remaining = siblings.filter(node => node.id !== sourceId);
  const position = beforeId ? remaining.findIndex(node => node.id === beforeId) : -1;
  const destination = position < 0 ? remaining.length : position + (after ? 1 : 0);
  // Chrome interprets the destination against the tree BEFORE removal of the source.
  return originalIndex >= 0 && originalIndex <= destination ? destination + 1 : destination;
}
export function linkCountLabel(count: number): string {
  if (count === 0) return 'Нет ссылок';
  const last = count % 10; const tens = count % 100;
  return `${count} ${tens >= 11 && tens <= 14 ? 'ссылок' : last === 1 ? 'ссылка' : last >= 2 && last <= 4 ? 'ссылки' : 'ссылок'}`;
}
export function portableNodes(nodes: BookmarkNode[], tree: BookmarkNode[], colors: Record<string, string>): PortableNode[] {
  return nodes.map(node => node.url ? { title: node.title, url: node.url } : {
    title: node.title, color: colors[pathKey(tree, node.id)], children: portableNodes(node.children ?? [], tree, colors),
  });
}
export function importPlan(existing: BookmarkNode[], incoming: PortableNode[]): { folders: number; links: number; duplicates: number } {
  const result = { folders: 0, links: 0, duplicates: 0 };
  // A mutable virtual tree also accounts for duplicates inside the imported file.
  const virtual: BookmarkNode[] = structuredClone(existing);
  const walk = (dest: BookmarkNode[], source: PortableNode[]) => {
    for (const item of source) {
      if (item.url) {
        if (dest.some(node => node.url && canonicalUrl(node.url) === canonicalUrl(item.url!))) result.duplicates++;
        else { result.links++; dest.push({ id: '', title: item.title, url: item.url }); }
      } else {
        let match = dest.find(node => !node.url && node.title === item.title);
        if (match) result.duplicates++;
        else { result.folders++; match = { id: '', title: item.title, children: [] }; dest.push(match); }
        walk(match.children ?? (match.children = []), item.children ?? []);
      }
    }
  };
  walk(virtual, incoming); return result;
}
