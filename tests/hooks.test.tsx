// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { DEFAULTS } from '../src/types';
import { nodePath } from '../src/lib/tree';
import { memory, resetMock, storageChanged, testApi } from './platform-mock';

vi.stubGlobal('chrome', testApi);
const { useStartPage } = await import('../src/hooks/useStartPage');
const { StorageService } = await import('../src/services/StorageService');
const { loadStartPage, prepareStartPage } = await import('../src/services/StartPageService');
type Saved = Awaited<ReturnType<typeof StorageService.load>>;
beforeAll(() => {});
beforeEach(() => { resetMock(); memory.local.snapshot = { timestamp: Date.now(), settings: { ...structuredClone(DEFAULTS), rootPath: nodePath(memory.tree, '10') } }; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
function deferred<T>() { let resolve!: (value: T) => void; const promise = new Promise<T>(done => { resolve = done; }); return { promise, resolve }; }

describe('согласованность состояния вкладки', () => {
  it('начинает первый рендер с готовыми данными и сохранённой темой без повторной загрузки', async () => {
    await StorageService.stage({ ...structuredClone(DEFAULTS), rootPath: nodePath(memory.tree, '10'), theme: 'light', background: 'plain', view: 'list' });
    const initial = await loadStartPage();
    testApi.bookmarks.getTree.mockClear(); testApi.topSites.get.mockClear();
    const frames: { ready: boolean; theme: string; root: string | undefined; sites: number }[] = [];
    const { result } = renderHook(() => {
      const state = useStartPage(initial);
      frames.push({ ready: state.ready, theme: state.settings.theme, root: state.root?.id, sites: state.topSites.length });
      return state;
    });
    expect(frames[0]).toEqual({ ready: true, theme: 'light', root: '10', sites: initial.topSites.length });
    expect(result.current.settings.view).toBe('list');
    await waitFor(() => expect(memory.local.selectedRoot).toBeDefined());
    expect(testApi.bookmarks.getTree).not.toHaveBeenCalled(); expect(testApi.topSites.get).not.toHaveBeenCalled();
  });
  it('завершение стартовой записи не отменяет уже выбранные настройки', async () => {
    const initial = await loadStartPage(); const pending = deferred<void>();
    vi.spyOn(StorageService, 'saveFolderPaths').mockReturnValueOnce(pending.promise);
    const { result } = renderHook(() => useStartPage(initial));
    act(() => result.current.update({ theme: 'light' }));
    await act(async () => { pending.resolve(); await pending.promise; });
    expect(result.current.settings.theme).toBe('light');
  });
  it('первый показ ожидает декодирования фона, но ошибка картинки не блокирует страницу', async () => {
    const pending = deferred<void>(); const decode = vi.fn().mockReturnValueOnce(pending.promise).mockRejectedValueOnce(new Error('image'));
    vi.spyOn(globalThis, 'Image').mockImplementation(function () { return { src: '', decode } as unknown as HTMLImageElement; });
    let prepared = false;
    const ready = prepareStartPage().then(value => { prepared = true; return value; });
    await waitFor(() => expect(decode).toHaveBeenCalledOnce());
    expect(prepared).toBe(false);
    pending.resolve(); expect((await ready).rootId).toBe('10');
    expect((await prepareStartPage()).rootId).toBe('10');
    await StorageService.stage({ ...structuredClone(DEFAULTS), background: 'plain' });
    await prepareStartPage(); expect(decode).toHaveBeenCalledTimes(2);
  });
  it('очищает старый root при импорте отсутствующего пути', async () => {
    const { result } = renderHook(useStartPage); await waitFor(() => expect(result.current.root?.id).toBe('10'));
    await act(async () => { await result.current.applySettings({ ...structuredClone(DEFAULTS), rootPath: [{ title: 'Папка с другого ПК', occurrence: 0 }] }); });
    expect(result.current.root).toBeUndefined(); expect(memory.local.selectedRoot).toBeUndefined();
  });
  it('из двух внешних отложенных ответов применяет последний запрос', async () => {
    const { result } = renderHook(useStartPage); await waitFor(() => expect(result.current.ready).toBe(true));
    const saved = await StorageService.load(); const first = deferred<Saved>(); const second = deferred<Saved>();
    vi.spyOn(StorageService, 'load').mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    act(() => { storageChanged.emit({ 'startpage.meta': {} }, 'sync'); storageChanged.emit({ 'startpage.meta': {} }, 'sync'); });
    await act(async () => { second.resolve({ ...saved, settings: { ...saved.settings, theme: 'light' } }); await second.promise; });
    await act(async () => { first.resolve(saved); await first.promise; });
    expect(result.current.settings.theme).toBe('light');
  });
  it('устаревший внешний ответ не заменяет более новое действие пользователя', async () => {
    const { result } = renderHook(useStartPage); await waitFor(() => expect(result.current.ready).toBe(true));
    const saved = await StorageService.load(); const pending = deferred<Saved>();
    vi.spyOn(StorageService, 'load').mockReturnValueOnce(pending.promise);
    act(() => storageChanged.emit({ 'startpage.meta': {} }, 'sync'));
    act(() => result.current.update({ theme: 'light' }));
    await act(async () => { pending.resolve(saved); await pending.promise; });
    expect(result.current.settings.theme).toBe('light');
  });
});
