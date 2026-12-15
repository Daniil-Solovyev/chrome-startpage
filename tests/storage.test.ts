import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS } from '../src/types';
import { memory, resetMock, testApi } from './platform-mock';

vi.stubGlobal('chrome', testApi);
const { StorageService } = await import('../src/services/StorageService');
const syncSet = testApi.storage.sync.set.getMockImplementation()!;
beforeEach(() => { resetMock(); testApi.storage.sync.set.mockReset().mockImplementation(syncSet); });
afterEach(() => { testApi.storage.sync.set.mockReset().mockImplementation(syncSet); });
const deferred = () => { let resolve!: () => void; const promise = new Promise<void>(done => { resolve = done; }); return { promise, resolve }; };

describe('устойчивое сохранение настроек', () => {
  it('синхронизирует язык и сообщает об ошибке синхронизации на этом языке', async () => {
    const settings = { ...structuredClone(DEFAULTS), language: 'en' as const };
    expect(await StorageService.save(settings)).toBeNull();
    memory.local = {};
    expect((await StorageService.load()).settings.language).toBe('en');
    testApi.storage.sync.set.mockRejectedValueOnce(new Error('quota'));
    expect(await StorageService.save(settings)).toContain('Saved locally');
  });
  it('разбивает Unicode-данные на элементы менее 8192 байт и собирает их обратно', async () => {
    const settings = structuredClone(DEFAULTS);
    for (let i = 0; i < 40; i++) settings.folderColors[JSON.stringify([{ title: `${'Папка'.repeat(25)}${i}`, occurrence: 0 }])] = '#87a7f5';
    expect(await StorageService.save(settings)).toBeNull();
    for (const [key, value] of Object.entries(memory.sync)) expect(new TextEncoder().encode(key + JSON.stringify(value)).length).toBeLessThan(8192);
    memory.local = {}; expect((await StorageService.load()).settings).toEqual(settings);
  });
  it('оставляет локальную копию при ошибке sync', async () => {
    testApi.storage.sync.set.mockRejectedValueOnce(new Error('quota'));
    const settings = { ...structuredClone(DEFAULTS), theme: 'light' as const };
    expect(await StorageService.save(settings)).toContain('Сохранено локально');
    expect((await StorageService.load()).settings.theme).toBe('light');
  });
  it('не удаляет чужое незавершённое поколение при очистке', async () => {
    memory.sync['startpage.meta'] = { generation: 'committed', parts: 1 };
    memory.sync['startpage.part.committed.0'] = '{}'; memory.sync['startpage.part.foreign.0'] = 'still-writing';
    await StorageService.save(structuredClone(DEFAULTS));
    expect(memory.sync['startpage.part.foreign.0']).toBe('still-writing'); expect(memory.sync['startpage.part.committed.0']).toBeUndefined();
  });
  it('не повреждает поколение при отложенных одновременных записях двух вкладок', async () => {
    // Two module instances model independent new-tab queues; the first part write is deliberately paused.
    vi.resetModules(); const first = (await import('../src/services/StorageService')).StorageService;
    vi.resetModules(); const second = (await import('../src/services/StorageService')).StorageService;
    expect(first).not.toBe(second);
    const written = deferred(); const release = deferred(); const originalSet = syncSet;
    let paused = false;
    testApi.storage.sync.set.mockImplementation(async items => {
      await originalSet(items);
      if (!paused && Object.keys(items).some(key => key.startsWith('startpage.part.'))) { paused = true; written.resolve(); await release.promise; }
    });
    const a = first.save({ ...structuredClone(DEFAULTS), theme: 'light' });
    const firstResult = await Promise.race([written.promise.then(() => 'parts-ready'), a]);
    expect(firstResult).toBe('parts-ready');
    const b = second.save(structuredClone(DEFAULTS));
    // Web Locks intentionally hold B until A finishes; without Web Locks B interleaves.
    if (typeof navigator !== 'undefined' && navigator.locks) release.resolve();
    await b; release.resolve(); await a;
    const meta = memory.sync['startpage.meta'] as { generation: string; parts: number };
    const parts = Array.from({ length: meta.parts }, (_, i) => memory.sync[`startpage.part.${meta.generation}.${i}`]);
    expect(parts.every(part => typeof part === 'string')).toBe(true); expect(JSON.parse(parts.join('')).settings.version).toBe(1);
    testApi.storage.sync.set.mockImplementation(originalSet);
  });
  it('при превышении объёма сохраняет данные локально и объясняет ограничение', async () => {
    const settings = structuredClone(DEFAULTS); settings.hidden = Array.from({ length: 1000 }, (_, i) => `https://example.com/${i}/${'a'.repeat(70)}`);
    expect(await StorageService.save(settings)).toContain('сохранены на этом компьютере'); expect((await StorageService.load()).settings.hidden).toHaveLength(1000);
  });
});
