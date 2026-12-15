// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { DEFAULTS } from '../src/types';
import { findNode, folderPaths, nodePath, pathKey } from '../src/lib/tree';
import { allNodes, events, memory, resetMock, testApi } from './platform-mock';

vi.stubGlobal('chrome', testApi);
const { NewTabPage } = await import('../src/NewTabPage');
const { Modal } = await import('../src/components/ui');
const { FolderPicker } = await import('../src/components/FolderPicker');
const { StorageService } = await import('../src/services/StorageService');
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  HTMLElement.prototype.showPopover = function () { this.setAttribute('data-popover-open', ''); };
});
beforeEach(resetMock);
afterEach(() => { cleanup(); });
function seed() {
  const settings = { ...structuredClone(DEFAULTS), rootPath: nodePath(memory.tree, '10') };
  memory.local.snapshot = { timestamp: Date.now(), settings }; return settings;
}
async function openPage() { render(<NewTabPage />); await screen.findByRole('heading', { name: 'Мои папки' }); await screen.findByRole('button', { name: /^Работа/ }); }
function menu(label: string) { fireEvent.click(screen.getByRole('button', { name: label })); }

describe('действия в интерфейсе с тестовым адаптером Chrome API', () => {
  it('меняет язык при первом запуске и создаёт папку с показанным названием', async () => {
    render(<NewTabPage />);
    fireEvent.change(await screen.findByRole('combobox', { name: 'Язык' }), { target: { value: 'en' } });
    const dialog = screen.getByRole('dialog', { name: 'Let’s get started' });
    expect(within(dialog).getByText('Create “My Start Page”')).toBeDefined();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create folder' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(testApi.bookmarks.create).toHaveBeenCalledWith({ parentId: '1', title: 'My Start Page' });
  });
  it('переводит диалоги, меню, ошибки и заголовки без переименования закладок', async () => {
    seed(); await openPage();
    const tree = structuredClone(memory.tree);
    menu('Открыть настройки');
    fireEvent.change(screen.getByRole('combobox', { name: 'Язык' }), { target: { value: 'en' } });
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toBe('My Start Page');
    menu('Reset appearance');
    cleanup(); render(<NewTabPage />);
    await screen.findByRole('heading', { name: 'My folders' });
    expect(screen.getByRole('link', { name: 'Mail' })).toBeDefined();
    expect(screen.getByRole('button', { name: /^Работа/ }).textContent).toContain('1 link');
    expect(screen.getByRole('button', { name: /^Покупки/ }).textContent).toContain('No links');
    menu('Actions for Работа');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    const confirm = screen.getByRole('dialog', { name: 'Delete folder?' });
    expect(confirm.textContent).toContain('“Работа”');
    menu('Cancel');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    menu('Add shortcut');
    fireEvent.change(screen.getByLabelText('Site address'), { target: { value: 'javascript:alert(1)' } });
    menu('Save');
    expect((await screen.findByRole('alert')).textContent).toContain('Only http:// and https://');
    expect(memory.tree).toEqual(tree);
  });
  it('первый запуск создаёт только выбранную новую папку и не меняет существующие закладки', async () => {
    const before = JSON.stringify(findNode(memory.tree, '40'));
    render(<NewTabPage />); const dialog = await screen.findByRole('dialog', { name: 'С чего начнём?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Создать папку' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(testApi.bookmarks.create).toHaveBeenCalledOnce(); expect(JSON.stringify(findNode(memory.tree, '40'))).toBe(before);
    expect(allNodes().filter(node => node.title === 'Моя стартовая')).toHaveLength(2);
  });
  it('показывает реальные ответы API, открывает вложенность в том же dialog и возвращается по крошкам', async () => {
    seed(); await openPage(); expect(testApi.topSites.get).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: /^Работа/ })); const first = await screen.findByRole('dialog', { name: 'Работа' });
    fireEvent.click(within(first).getByRole('button', { name: /^Документы/ }));
    const nested = await screen.findByRole('dialog', { name: 'Документы' }); expect(nested).toBe(first); expect(within(nested).getByRole('link', { name: 'Справка' }).getAttribute('href')).toBe('https://docs.example/');
    fireEvent.click(within(nested).getByRole('button', { name: 'На уровень выше' })); expect(screen.getAllByRole('dialog')).toHaveLength(1); expect(screen.getByRole('dialog', { name: 'Работа' })).toBe(first);
  });
  it('добавляет папку, валидирует URL и сохраняет ссылку через bookmarks API', async () => {
    seed(); await openPage(); menu('Добавить папку или ссылку'); fireEvent.click(screen.getByRole('menuitem', { name: 'Создать папку' }));
    let dialog = await screen.findByRole('dialog', { name: 'Новая папка' });
    fireEvent.change(within(dialog).getByLabelText('Название'), { target: { value: 'Новая работа' } }); fireEvent.click(within(dialog).getByRole('button', { name: 'Сохранить' }));
    await screen.findByRole('button', { name: /^Новая работа/ }); expect(allNodes().some(node => node.title === 'Новая работа')).toBe(true);
    menu('Добавить папку или ссылку'); fireEvent.click(screen.getByRole('menuitem', { name: 'Добавить ссылку' })); dialog = await screen.findByRole('dialog', { name: 'Добавить ссылку' });
    fireEvent.change(within(dialog).getByLabelText('Название'), { target: { value: 'Новый сайт' } }); fireEvent.change(within(dialog).getByLabelText('Адрес сайта'), { target: { value: 'javascript:alert(1)' } }); fireEvent.submit(dialog.querySelector('form')!);
    await waitFor(() => expect(within(dialog).getByRole('alert').textContent).toContain('Поддерживаются'));
    fireEvent.change(within(dialog).getByLabelText('Адрес сайта'), { target: { value: 'new.example' } }); fireEvent.submit(dialog.querySelector('form')!);
    await screen.findByRole('link', { name: 'Новый сайт' }); expect(allNodes().find(node => node.title === 'Новый сайт')?.url).toBe('https://new.example/');
  });
  it('обновляется после внешнего изменения в Chrome без перезагрузки страницы', async () => {
    seed(); await openPage();
    await act(async () => { findNode(memory.tree, '30')!.title = 'Заказы'; events.onChanged.emit(); });
    await screen.findByRole('button', { name: /^Заказы/ }); expect(screen.queryByRole('button', { name: /^Покупки/ })).toBeNull();
  });
  it('сортирует вниз, убирает «Переместить» и сохраняет перенос перетаскиванием', async () => {
    seed(); await openPage(); menu('Действия: Работа'); fireEvent.click(screen.getByRole('menuitem', { name: 'Опустить' }));
    await waitFor(() => expect(findNode(memory.tree, '10')!.children!.map(node => node.id)).toEqual(['30', '20']));
    menu('Действия: Работа'); expect(screen.queryByRole('menuitem', { name: 'Переместить' })).toBeNull();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: /^Покупки/ })); const dialog = await screen.findByRole('dialog', { name: 'Покупки' });
    fireEvent.drop(dialog.querySelector('.folder-content')!, { dataTransfer: { getData: (type: string) => type === 'application/x-startpage-bookmark' ? '20' : '' } });
    await waitFor(() => expect(findNode(memory.tree, '20')!.parentId).toBe('30'));
  });
  it('возвращает верхнюю панель Chrome и открывает папку вне выбранного дерева', async () => {
    seed(); await openPage(); const bar = screen.getByRole('navigation', { name: 'Панель закладок' });
    expect(within(bar).getByRole('button', { name: 'Моя стартовая' })).toBeDefined();
    fireEvent.click(within(bar).getByRole('button', { name: 'Чужие закладки' }));
    const dialog = await screen.findByRole('dialog', { name: 'Чужие закладки' });
    expect(within(dialog).getByRole('link', { name: 'Сохранить' }).getAttribute('href')).toBe('https://keep.example/');
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });
  it('управление закладками доступно сверху, а в настройках нет вкладки «Закладки»', async () => {
    seed(); await openPage(); menu('Открыть настройки'); let dialog = await screen.findByRole('dialog', { name: 'Настройки' });
    expect(within(dialog).queryByRole('button', { name: 'Закладки' })).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Оформление' })).toBeDefined();
    expect(within(dialog).getByRole('button', { name: 'Перенос данных' })).toBeDefined();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Закрыть' })); await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    menu('Управление закладками'); dialog = await screen.findByRole('dialog', { name: 'Управление закладками' });
    const selectors = within(dialog).getAllByRole('radiogroup');
    fireEvent.click(within(selectors[0]).getAllByRole('radio').find(input => (input as HTMLInputElement).value === '40')!);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Выбрать папку' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const folders = screen.getByRole('region', { name: 'Мои папки' });
    expect(within(folders).getByRole('link', { name: 'Сохранить' })).toBeDefined();
  });
  it('показывает «Почта» и управление аккаунтом без меню сервисов, настройки остаются снизу', async () => {
    seed(); await openPage(); const nav = screen.getByRole('navigation', { name: 'Почта и аккаунт' });
    expect(within(nav).queryByRole('link', { name: 'Картинки' })).toBeNull();
    expect(within(nav).getAllByRole('link').map(link => link.getAttribute('href'))).toEqual(['https://mail.google.com/', 'https://myaccount.google.com/']);
    expect(within(nav).getByRole('link', { name: 'Почта' }).getAttribute('target')).toBe('_blank');
    expect(within(nav).queryByRole('link', { name: 'Gmail' })).toBeNull();
    expect(within(nav).queryByRole('button', { name: 'Приложения Google' })).toBeNull();
    expect(nav.querySelector('iframe')).toBeNull();
    expect(within(nav).getByRole('link', { name: 'Управление аккаунтом Google' }).getAttribute('target')).toBe('_blank');
    expect(screen.queryByRole('button', { name: 'Управление папками' })).toBeNull();
    const settings = screen.getByRole('button', { name: 'Открыть настройки' });
    expect(settings.classList.contains('floating-settings')).toBe(true);
    expect(document.querySelector('.page-header')?.contains(settings)).toBe(false);
  });
  it('оставляет в папке один плюс и убирает создание из контекстных меню', async () => {
    seed(); await openPage();
    const rootPlus = within(screen.getByRole('region', { name: 'Мои папки' })).getByRole('button', { name: 'Добавить папку или ссылку' });
    expect(rootPlus.textContent).toBe('');
    expect(rootPlus.parentElement?.lastElementChild).toBe(rootPlus);
    const quickPlus = screen.getByRole('button', { name: 'Добавить быстрый сайт' }); expect(quickPlus.textContent).toBe('');
    fireEvent.click(screen.getByRole('button', { name: /^Работа/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Работа' });
    const folderPlus = within(dialog).getByRole('button', { name: 'Добавить папку или ссылку' });
    expect(folderPlus.parentElement?.lastElementChild).toBe(folderPlus);
    expect(within(dialog).getAllByRole('button', { name: 'Добавить папку или ссылку' })).toHaveLength(1);
    expect(within(dialog).queryByRole('button', { name: 'Добавить ссылку' })).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'Новая папка' })).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Действия с текущей папкой' }));
    expect(screen.queryByRole('menuitem', { name: /Добавить|Создать/ })).toBeNull();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Добавить папку или ссылку' }));
    expect(screen.getByRole('menuitem', { name: 'Добавить ссылку' })).toBeDefined();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Создать папку' }));
    const editor = await screen.findByRole('dialog', { name: 'Новая папка' });
    expect(editor.classList.contains('folder-edit-modal')).toBe(true);
    fireEvent.change(within(editor).getByLabelText('Название'), { target: { value: 'Внутри работы' } });
    fireEvent.click(within(editor).getByRole('button', { name: 'Сохранить' }));
    await within(dialog).findByRole('button', { name: /^Внутри работы/ });
    expect(allNodes().find(node => node.title === 'Внутри работы')?.parentId).toBe('20');
    fireEvent.click(within(dialog).getByRole('button', { name: /^Внутри работы/ }));
    const emptyFolder = await screen.findByRole('dialog', { name: 'Внутри работы' });
    fireEvent.click(within(emptyFolder).getByRole('button', { name: 'Показать списком' }));
    expect(within(emptyFolder).getAllByRole('button', { name: 'Добавить папку или ссылку' })).toHaveLength(1);
    fireEvent.click(within(emptyFolder).getByRole('button', { name: 'Добавить папку или ссылку' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Добавить ссылку' }));
    const linkEditor = await screen.findByRole('dialog', { name: 'Добавить ссылку' });
    fireEvent.change(within(linkEditor).getByLabelText('Название'), { target: { value: 'Вложенный сайт' } });
    fireEvent.change(within(linkEditor).getByLabelText('Адрес сайта'), { target: { value: 'nested.example' } });
    fireEvent.click(within(linkEditor).getByRole('button', { name: 'Сохранить' }));
    await within(emptyFolder).findByRole('link', { name: /^Вложенный сайт/ });
    expect(allNodes().find(node => node.title === 'Вложенный сайт')?.parentId).toBe(allNodes().find(node => node.title === 'Внутри работы')?.id);
  });
  it('не показывает промежуточные блоки и настройки по умолчанию, пока данные загружаются', async () => {
    const settings = seed(); settings.theme = 'light'; settings.showQuick = false;
    const original = StorageService.load.bind(StorageService);
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const spy = vi.spyOn(StorageService, 'load').mockImplementationOnce(async () => { await pending; return original(); });
    try {
      const page = render(<NewTabPage />);
      expect(page.container.childElementCount).toBe(0);
      await act(async () => { release(); await pending; });
      await screen.findByRole('heading', { name: 'Мои папки' });
      expect(page.container.querySelector('.theme-light')).not.toBeNull();
      expect(screen.queryByRole('region', { name: 'Часто посещаемые' })).toBeNull();
      expect(screen.queryByText('Загружаем закладки…')).toBeNull();
    } finally { spy.mockRestore(); }
  });
  it('скрывает весь раздел, возвращает его из настроек и применяет выбор вкладки ко всем ссылкам', async () => {
    seed();
    findNode(memory.tree, '1')!.children!.push({ id: '60', parentId: '1', title: 'Панель', url: 'https://bar.example/' });
    await openPage();
    menu('Скрыть часто посещаемые');
    expect(screen.queryByRole('region', { name: 'Часто посещаемые' })).toBeNull();
    cleanup(); await openPage();
    menu('Открыть настройки');
    const show = screen.getByRole('switch', { name: 'Показывать «Часто посещаемые»' }) as HTMLInputElement;
    expect(show.checked).toBe(false);
    fireEvent.click(show);
    fireEvent.click(screen.getByRole('switch', { name: 'Открывать ссылки в новой вкладке' }));
    cleanup(); await openPage();
    for (const name of ['Панель', 'Реальный ответ API в тесте', 'Почта', 'Управление аккаунтом Google', 'Поиск по картинке в Google Lens']) {
      expect(screen.getByRole('link', { name }).getAttribute('target')).toBe('_self');
    }
    fireEvent.click(screen.getByRole('button', { name: /^Работа/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Документы/ }));
    expect(screen.getByRole('link', { name: 'Справка' }).getAttribute('target')).toBe('_self');
    menu('Действия: Справка');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Открыть в новой вкладке' }));
    await waitFor(() => expect(testApi.tabs.create).toHaveBeenCalledWith({ url: 'https://docs.example/', active: true }));
  });
  it('открепление из открытого меню сохраняет изменения из другой вкладки', async () => {
    const settings = seed();
    settings.pinned = [{ id: 'a', title: 'А', url: 'https://a.example/' }];
    await openPage();
    menu('Действия: А');
    await act(async () => StorageService.stage({
      ...settings, pinned: [{ ...settings.pinned[0], title: 'Новое название' }],
      manual: [{ id: 'b', title: 'Б', url: 'https://b.example/' }],
    }));
    await screen.findByRole('link', { name: 'Б' });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Открепить' }));
    cleanup(); await openPage();
    expect(screen.queryByLabelText('Закреплено')).toBeNull();
    expect(screen.getByRole('link', { name: 'Б' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Новое название' })).toBeDefined();
  });
  it('предупреждает о переполнении и показывает откреплённую ссылку при увеличении лимита', async () => {
    const settings = seed();
    settings.quickCount = 1;
    settings.pinned = [{ id: 'a', title: 'А', url: 'https://a.example/' }, { id: 'b', title: 'Б', url: 'https://b.example/' }];
    await openPage();
    menu('Действия: А');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Открепить' }));
    expect(screen.getByText(/Все места заняты/)).toBeDefined();
    menu('Открыть настройки');
    fireEvent.change(screen.getByLabelText('Количество быстрых сайтов'), { target: { value: '2' } });
    cleanup(); await openPage();
    expect(screen.getByRole('link', { name: 'А' }).getAttribute('href')).toBe('https://a.example/');
    expect(screen.getAllByLabelText('Закреплено')).toHaveLength(1);
  });
  it('не закрепляет ссылку при редактировании предложения Chrome и сохраняет её при откреплении', async () => {
    seed(); await openPage();
    menu('Действия: Реальный ответ API в тесте');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Изменить ссылку' }));
    const dialog = screen.getByRole('dialog', { name: 'Изменить ссылку' });
    fireEvent.change(within(dialog).getByLabelText('Название'), { target: { value: 'Свой сайт' } });
    fireEvent.change(within(dialog).getByLabelText('Адрес сайта'), { target: { value: 'mine.example' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Сохранить' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    for (const action of ['Закрепить', 'Открепить']) {
      menu('Действия: Свой сайт');
      fireEvent.click(screen.getByRole('menuitem', { name: action }));
      cleanup(); await openPage();
      expect(screen.getByRole('link', { name: /^Свой сайт/ }).getAttribute('href')).toBe('https://mine.example/');
      expect(Boolean(screen.queryByLabelText('Закреплено'))).toBe(action === 'Закрепить');
      expect(screen.queryByRole('link', { name: 'Реальный ответ API в тесте' })).toBeNull();
    }
  });
  it('открывает ссылки в новых вкладках и показывает «Нет ссылок»', async () => {
    seed(); await openPage(); expect(screen.getByRole('button', { name: /^Покупки/ }).textContent).toContain('Нет ссылок');
    expect(screen.getByRole('link', { name: 'Реальный ответ API в тесте' }).getAttribute('target')).toBe('_blank');
    fireEvent.click(screen.getByRole('button', { name: /^Работа/ }));
    const work = await screen.findByRole('dialog', { name: 'Работа' });
    fireEvent.click(within(work).getByRole('button', { name: /^Документы/ }));
    const docs = await screen.findByRole('dialog', { name: 'Документы' });
    expect(within(docs).getByRole('link', { name: 'Справка' }).getAttribute('target')).toBe('_blank');
    fireEvent.click(within(docs).getByRole('button', { name: 'Действия: Справка' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Открыть в новой вкладке' }));
    await waitFor(() => expect(testApi.tabs.create).toHaveBeenCalledWith({ url: 'https://docs.example/', active: true }));
  });
  it('не удаляет папку до подтверждения', async () => {
    seed(); await openPage(); menu('Действия: Работа'); fireEvent.click(screen.getByRole('menuitem', { name: 'Удалить' }));
    const dialog = await screen.findByRole('dialog', { name: 'Удалить папку?' }); expect(testApi.bookmarks.removeTree).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Удалить' })); await waitFor(() => expect(findNode(memory.tree, '20')).toBeUndefined()); expect(findNode(memory.tree, '40')).toBeDefined();
  });
  it('сохраняет тему после размонтирования страницы', async () => {
    seed(); await openPage(); menu('Открыть настройки'); const dialog = await screen.findByRole('dialog', { name: 'Настройки' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Светлая' })); await waitFor(() => expect((memory.local.snapshot as { settings: { theme: string } }).settings.theme).toBe('light'));
    cleanup(); render(<NewTabPage />); await screen.findByRole('button', { name: /^Работа/ }); expect(document.querySelector('.theme-light')).not.toBeNull();
  });
  it('восстанавливает цвет и выбранный root после переименования при закрытой стартовой', async () => {
    const settings = seed(); const oldPaths = folderPaths(memory.tree); settings.folderColors[oldPaths['20']] = '#f3c557';
    memory.local.folderPaths = oldPaths; memory.local.selectedRoot = { id: '10', path: JSON.stringify(settings.rootPath) };
    findNode(memory.tree, '20')!.title = 'Переименована'; findNode(memory.tree, '10')!.title = 'Мой root';
    render(<NewTabPage />); const button = await screen.findByRole('button', { name: /^Переименована/ });
    expect(button.querySelector('.folder-icon')?.getAttribute('style')).toContain('#f3c557');
    await waitFor(() => expect((memory.local.snapshot as { settings: typeof settings }).settings.rootPath).toEqual(nodePath(memory.tree, '10')));
    expect((memory.local.snapshot as { settings: typeof settings }).settings.folderColors[pathKey(memory.tree, '20')]).toBe('#f3c557');
  });
  it('не закрывает и не скрывает заблокированное окно при Escape', async () => {
    const onClose = vi.fn(); const { rerender } = render(<Modal title="Тест" locked onClose={onClose}><p>Содержимое</p></Modal>);
    const dialog = screen.getByRole('dialog'); fireEvent(dialog, new Event('cancel', { cancelable: true })); expect(dialog.className).not.toContain('closing'); expect(onClose).not.toHaveBeenCalled();
    rerender(<Modal title="Тест" onClose={onClose}><p>Содержимое</p></Modal>); fireEvent(dialog, new Event('cancel', { cancelable: true })); await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });
  it('два выбора папок не объединяются в одну группу radio', () => {
    function Pickers() { const [a, setA] = useState('10'); const [b, setB] = useState('20'); return <><FolderPicker tree={memory.tree} value={a} onChange={setA} /><FolderPicker tree={memory.tree} value={b} onChange={setB} /></>; }
    render(<Pickers />); const groups = screen.getAllByRole('radiogroup');
    expect(within(groups[0]).getAllByRole('radio')[0].getAttribute('name')).not.toBe(within(groups[1]).getAllByRole('radio')[0].getAttribute('name'));
    expect(document.querySelectorAll('input:checked')).toHaveLength(2);
  });
});
