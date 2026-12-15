import { describe, expect, it } from 'vitest';
import { canMove, chromeMoveIndex, countLinks, findNode, folderPaths, importPlan, linkCountLabel, nodePath, remapColors, resolvePath } from '../src/lib/tree';
import { canonicalUrl, normalizeBookmarkUrl, normalizeUrl, searchTarget } from '../src/lib/urls';
import { parseBookmarks, parseSettings, validateBackground } from '../src/lib/validation';
import { saveQuickLink, toggleQuickPin, visibleQuickLinks } from '../src/lib/quickLinks';
import { DEFAULTS, type BookmarkNode } from '../src/types';
import { messages } from '../src/i18n/messages';

const tree: BookmarkNode[] = [{ id: '0', title: '', children: [
  { id: '1', parentId: '0', title: 'Панель закладок', children: [
    { id: '3', parentId: '1', title: 'Работа', children: [
      { id: '4', parentId: '3', title: 'Пример', url: 'https://example.com/' },
      { id: '5', parentId: '3', title: 'Документы', children: [{ id: '6', parentId: '5', title: 'Справка', url: 'https://example.org/' }] },
    ] },
    { id: '7', parentId: '1', title: 'Работа', children: [] },
  ] },
  { id: '2', parentId: '0', title: 'Другие закладки', children: [] },
] }];

describe('дерево закладок', () => {
  it('считает ссылки рекурсивно и корректно обрабатывает пустую папку', () => {
    expect(countLinks(findNode(tree, '3')!)).toBe(2); expect(countLinks(findNode(tree, '7')!)).toBe(0);
  });
  it('обрабатывает глубокую вложенность без ограничения числа уровней', () => {
    let node: BookmarkNode = { id: 'link', title: '', url: 'https://example.com/' };
    for (let i = 0; i < 1500; i++) node = { id: String(i), title: '', children: [node] };
    expect(countLinks(node)).toBe(1); expect(findNode([node], 'link')?.url).toBe('https://example.com/');
  });
  it.each([['3', '3'], ['3', '5'], ['3', '6'], ['1', '2'], ['3', '0']])('не допускает некорректный перенос %s → %s', (id, target) => expect(canMove(tree, id, target)).toBe(false));
  it('разрешает перенос в другую папку', () => { expect(canMove(tree, '4', '5')).toBe(true); expect(canMove(tree, '3', '2')).toBe(true); });
  it('учитывает индексы Chrome до удаления исходного элемента при сортировке', () => {
    const siblings = ['a', 'b', 'c'].map(id => ({ id, title: id }));
    expect(chromeMoveIndex(siblings, 'a', 'b', true)).toBe(2);
    expect(chromeMoveIndex(siblings, 'c', 'a')).toBe(0);
    expect(chromeMoveIndex(siblings, 'a')).toBe(3);
    expect(chromeMoveIndex(siblings, 'other', 'b')).toBe(1);
  });
  it('различает одноимённые папки по пути при переносе настроек', () => {
    expect(resolvePath(tree, nodePath(tree, '7'))?.id).toBe('7');
    expect(resolvePath(tree, nodePath(tree, '5'))?.id).toBe('5');
    const otherIds = JSON.parse(JSON.stringify(tree).replaceAll('"7"', '"77"')) as BookmarkNode[];
    expect(resolvePath(otherIds, nodePath(tree, '7'))?.id).toBe('77');
  });
  it('переносит цвета вместе с ID при перестановке одноимённых папок', () => {
    const old = folderPaths(tree); const changed = structuredClone(tree);
    findNode(changed, '1')!.children!.reverse(); const next = folderPaths(changed);
    expect(remapColors(old, next, { [old['3']]: '#ff0000', [old['7']]: '#00ff00' })).toEqual({ [next['3']]: '#ff0000', [next['7']]: '#00ff00' });
  });
  it('планирует объединение и исключает дубли из самого файла', () => {
    const plan = importPlan(findNode(tree, '3')!.children!, [
      { title: 'Другой заголовок', url: 'https://example.com/#section' },
      { title: 'Документы', children: [{ title: 'Новая', url: 'https://new.example/' }, { title: 'Дубль', url: 'https://new.example/' }] },
      { title: 'Новая папка', children: [] },
    ]);
    expect(plan).toEqual({ folders: 1, links: 1, duplicates: 3 });
  });
  it.each([[0, 'Нет ссылок'], [1, '1 ссылка'], [2, '2 ссылки'], [5, '5 ссылок'], [11, '11 ссылок'], [21, '21 ссылка'], [112, '112 ссылок']])('склоняет количество %s', (count, expected) => expect(linkCountLabel(count as number)).toBe(expected));
});

describe('адреса и поиск', () => {
  it.each([['example.com', 'https://example.com/'], ['https://EXAMPLE.com/a', 'https://example.com/a'], ['localhost:3000', 'https://localhost:3000/'], ['http://127.0.0.1:8080', 'http://127.0.0.1:8080/'], ['пример.рф', 'https://xn--e1afmkfd.xn--p1ai/']])('нормализует %s', (input, expected) => expect(normalizeUrl(input)).toBe(expected));
  it.each(['', 'не адрес', 'javascript:alert(1)', 'data:text/html,x', 'file:///tmp/a', 'ftp://example.com', 'https://', 'https://a:b@example.com', 'example'])('отклоняет неверный или небезопасный адрес %s', input => expect(() => normalizeUrl(input)).toThrow());
  it('различает запрос, адрес и пустую строку', () => {
    expect(searchTarget('')).toBeNull(); expect(searchTarget('example.com/path')).toBe('https://example.com/path');
    expect(searchTarget('как создать папку')).toBe(`https://www.google.com/search?q=${encodeURIComponent('как создать папку')}`);
    expect(() => searchTarget('javascript:alert(1)')).toThrow();
  });
  it('удаляет fragment для поиска дубликатов', () => expect(canonicalUrl('https://EXAMPLE.com/#part')).toBe('https://example.com'));
  it.each(['chrome://bookmarks/', 'file:///tmp/example.pdf', 'ftp://example.com/', 'mailto:hello@example.com', 'about:blank'])('сохраняет нативный адрес закладки при экспорте/импорте %s', url => {
    expect(normalizeBookmarkUrl(url)).toBe(url);
    expect(parseBookmarks({ format: 'moya-startovaya-bookmarks', version: 1, children: [{ title: 'Закладка', url }] }).children[0].url).toBe(url);
  });
});

describe('импорт и быстрые сайты', () => {
  it('поддерживает оба языка и старые настройки без языка', () => {
    expect(parseSettings({ version: 1 }).language).toBe('ru');
    expect(parseSettings({ version: 1, language: 'other' }).language).toBe('ru');
    expect(parseSettings({ version: 1, language: 'en' }).language).toBe('en');
    expect(parseSettings({ version: 1 }, 'en').language).toBe('en');
    expect(parseSettings({ version: 1, language: 'ru' }, 'en').language).toBe('ru');
  });
  it('переводит счётчики и все сообщения английского словаря', () => {
    expect([0, 1, 2, 11, 21].map(messages.en.linkCount)).toEqual(['No links', '1 link', '2 links', '11 links', '21 links']);
    expect(Object.keys(messages.en).sort()).toEqual(Object.keys(messages.ru).sort());
    for (const value of Object.values(messages.en)) {
      const text = typeof value === 'string' ? value : String(value);
      expect(text).not.toMatch(/[а-яё]/i);
      expect(text.trim()).not.toBe('');
    }
  });
  it('сохраняет старые закрепления и оставляет сайт при откреплении без ответа topSites', () => {
    const site = { id: 'p', title: 'Старый сайт', url: 'https://saved.example/' };
    const settings = parseSettings({ version: 1, pinned: [site], quickCount: 1 });
    expect(settings.openInNewTab).toBe(true);
    const [pin] = visibleQuickLinks(settings, []);
    expect(pin.pinned).toBe(true);
    const next = parseSettings({ ...settings, ...toggleQuickPin(settings, pin) });
    expect(next.pinned).toEqual([]);
    expect(visibleQuickLinks(next, [])).toEqual([{ ...site, pinned: false }]);
  });
  it('проверяет вручную добавленные сайты и убирает дубли между списками', () => {
    const site = { title: 'А', url: 'https://a.example/' };
    const settings = parseSettings({ version: 1, pinned: [site], manual: [site, { title: 'Б', url: 'b.example' }] });
    expect(settings.manual).toHaveLength(1);
    expect(visibleQuickLinks(settings, [{ title: 'Дубль', url: 'https://b.example/#x' }]).map(item => item.title)).toEqual(['А', 'Б']);
    expect(() => parseSettings({ version: 1, manual: [{ title: 'Х', url: 'javascript:alert(1)' }] })).toThrow();
    expect(() => saveQuickLink(settings, { ...site, id: 'other' })).toThrow('уже сохранён');
  });
  it('при редактировании сохраняет закрепление, порядок и скрывает прежний адрес', () => {
    const site = { id: 'p', title: 'А', url: 'https://a.example/' };
    const settings = { ...DEFAULTS, pinned: [site], quickOrder: ['https://a.example'], hidden: ['https://b.example'] };
    const edited = { ...site, title: 'Б', url: 'https://b.example/' };
    const next = { ...settings, ...saveQuickLink(settings, edited, site) };
    expect(next.quickOrder).toEqual(['https://b.example']);
    expect(visibleQuickLinks(next, [site])).toEqual([{ ...edited, pinned: true }]);
  });
  it('проверяет версию, URL и структуру импорта до записи', () => {
    expect(() => parseBookmarks({ format: 'other', children: [] })).toThrow();
    expect(() => parseBookmarks({ format: 'moya-startovaya-bookmarks', version: 1, children: [{ title: 'X', url: 'javascript:alert(1)' }] })).toThrow();
    expect(parseBookmarks({ format: 'moya-startovaya-bookmarks', version: 1, children: [{ title: 'Папка', children: [] }] }).children).toHaveLength(1);
  });
  it('восстанавливает безопасные настройки и убирает дубли закреплений', () => {
    const settings = parseSettings({ ...DEFAULTS, dimming: 999, pinned: [{ title: 'A', url: 'example.com' }, { title: 'B', url: 'https://example.com/#a' }] });
    expect(settings.dimming).toBe(DEFAULTS.dimming); expect(settings.pinned).toHaveLength(1);
    expect(() => parseSettings({ version: 9 })).toThrow();
  });
  it('отклоняет SVG и произвольные адреса вместо локального растрового фона', () => {
    expect(validateBackground(null)).toBeNull(); expect(() => validateBackground('https://example.com/image.jpg')).toThrow(); expect(() => validateBackground('data:image/svg+xml;base64,AAA=')).toThrow();
  });
  it('приоритет закреплений, скрытие и исключение дублей работают с реальными topSites', () => {
    const settings = { ...structuredClone(DEFAULTS), quickCount: 2, pinned: [{ id: 'p', title: 'Закреплено', url: 'https://p.example/' }], hidden: ['https://hidden.example'] };
    const sites = [{ title: 'Скрыто', url: 'https://hidden.example/' }, { title: 'Дубль', url: 'https://p.example/#x' }, { title: 'Обычный', url: 'https://normal.example/' }];
    expect(visibleQuickLinks(settings, sites).map(item => item.title)).toEqual(['Закреплено', 'Обычный']);
  });
  it('сохраняет приоритет выбора закреплений даже после ручной сортировки', () => {
    const settings = { ...structuredClone(DEFAULTS), quickCount: 1, pinned: [{ id: 'p', title: 'Закреплено', url: 'https://p.example/' }], quickOrder: ['https://normal.example', 'https://p.example'] };
    expect(visibleQuickLinks(settings, [{ title: 'Обычный', url: 'https://normal.example/' }])[0].pinned).toBe(true);
  });
});
