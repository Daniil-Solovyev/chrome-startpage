import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

// Only a fresh disposable browser profile is used. Production source contains no fixtures or API mocks.
const profile = await mkdtemp(join(tmpdir(), 'moya-extension-test-'));
const evidence = process.env.QA_OUTPUT || join(tmpdir(), 'moya-extension-evidence');
await mkdir(evidence, { recursive: true });
const extensionPath = resolve('dist');
let context;
const errors = [];
async function launch(folderHeading = 'Мои папки') {
  const systemChrome = process.env.CHROME_PATH;
  context = await chromium.launchPersistentContext(profile, {
    ...(systemChrome ? { executablePath: systemChrome } : { channel: 'chromium' }),
    headless: !process.env.QA_HEADED, viewport: { width: 1440, height: 900 },
    ignoreDefaultArgs: ['--disable-extensions'],
    args: systemChrome ? ['--enable-unsafe-extension-debugging'] : [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  });
  const page = context.pages()[0] ?? await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.addInitScript(() => {
    window.__startPageFirstFrame = null;
    const observer = new MutationObserver(() => {
      const app = document.querySelector('.start-page');
      if (!app) return;
      window.__startPageFirstFrame = { classes: app.className, hasFolders: Boolean(app.querySelector('#folders-title')), hasLoader: app.textContent.includes('Загружаем закладки') };
      observer.disconnect();
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  if (systemChrome) {
    const cdp = await context.browser().newBrowserCDPSession();
    await cdp.send('Extensions.loadUnpacked', { path: extensionPath });
  }
  await page.goto('chrome://newtab/');
  await page.getByRole('heading', { name: folderHeading }).waitFor();
  const firstFrame = await page.evaluate(() => window.__startPageFirstFrame);
  assert(firstFrame && firstFrame.hasFolders && !firstFrame.hasLoader, 'Первый видимый экран должен содержать готовые разделы без промежуточной загрузки');
  return page;
}
const check = message => console.log(`PASS ${message}`);
async function checkAddPlacement(scope, rowSelector, label) {
  const button = scope.getByRole('button', { name: label, exact: true });
  assert.equal(await button.count(), 1, 'В каждой области должна быть одна кнопка добавления');
  const row = await scope.locator(rowSelector).boundingBox(); const add = await button.boundingBox();
  assert(row && add, 'Панель управления и плюс должны отображаться');
  assert(add.x + add.width / 2 > row.x + row.width / 2, 'Плюс должен находиться справа на панели');
  assert(add.x >= row.x && add.x + add.width <= row.x + row.width, 'Плюс должен оставаться внутри панели');
  assert(Math.abs(add.x + add.width - (row.x + row.width)) <= 1.5, 'Плюс должен быть крайним справа');
  assert.equal(await scope.locator(`${rowSelector} button`).last().getAttribute('aria-label'), label, 'Плюс должен быть последним и в порядке клавиатурного фокуса');
  assert(Math.abs(add.y + add.height / 2 - (row.y + row.height / 2)) <= 1.5, 'Плюс должен быть на одной строке с управлением');
  assert.equal(await scope.locator('.quick-grid .add-tile, .folder-content .add-tile').count(), 0, 'В сетках не должно быть дублирующего плюса');
}
async function checkLinkAlignment(card, textSelector) {
  const box = await card.boundingBox(); const icon = await card.locator('.favicon').boundingBox(); const text = await card.locator(textSelector).boundingBox();
  assert(box && icon && text, 'Карточка, иконка и подпись должны отображаться');
  const groupTop = Math.min(icon.y, text.y); const groupBottom = Math.max(icon.y + icon.height, text.y + text.height);
  assert(Math.abs((groupTop + groupBottom) / 2 - (box.y + box.height / 2)) <= 1.5, 'Иконка и подпись вместе должны быть по центру карточки');
  assert(Math.abs(icon.x + icon.width / 2 - (box.x + box.width / 2)) <= 1.5, 'Иконка должна быть по центру горизонтали');
  assert(Math.abs(text.x + text.width / 2 - (box.x + box.width / 2)) <= 1.5, 'Подпись должна быть выровнена с иконкой');
}
try {
  let page = await launch();
  await page.getByRole('combobox', { name: 'Язык' }).selectOption('en');
  await page.getByRole('dialog', { name: 'Let’s get started' }).waitFor();
  await page.getByRole('combobox', { name: 'Language' }).selectOption('ru');
  await page.getByRole('dialog', { name: 'С чего начнём?' }).getByRole('button', { name: 'Создать папку', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  const runtime = await page.evaluate(() => ({ id: chrome.runtime.id, hasBookmarks: Boolean(chrome.bookmarks), hasTopSites: Boolean(chrome.topSites) }));
  assert(runtime.id && runtime.hasBookmarks && runtime.hasTopSites); check('Production override новой вкладки, реальные Chrome API и первый запуск');
  assert.equal(await page.title(), 'Моя стартовая');
  assert.equal(await page.getByRole('link', { name: 'Почта', exact: true }).getAttribute('href'), 'https://mail.google.com/');
  assert.equal(await page.getByRole('link', { name: 'Управление аккаунтом Google' }).getAttribute('href'), 'https://myaccount.google.com/');
  assert.equal(await page.getByRole('button', { name: 'Приложения Google', exact: true }).count(), 0);
  assert.equal(await page.locator('iframe').count(), 0);
  await page.getByRole('navigation', { name: 'Панель закладок' }).waitFor(); check('Панель закладок сверху, «Почта» и управление аккаунтом; меню сервисов отсутствует');
  const scrollFixture = await page.evaluate(async () => {
    const tree = await chrome.bookmarks.getTree(); const root = tree[0].children.flatMap(node => node.children ?? []).find(node => node.title === 'Моя стартовая');
    return { root: root.id, folders: [] };
  });
  for (const [width, height] of [[1440, 900], [1366, 768], [1280, 640], [960, 720], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await checkAddPlacement(page.getByRole('region', { name: 'Мои папки' }), '.section-heading', 'Добавить папку или ссылку');
    await checkAddPlacement(page.getByRole('region', { name: 'Часто посещаемые' }), '.section-heading', 'Добавить быстрый сайт');
    assert(await page.evaluate(() => document.scrollingElement.scrollHeight <= document.scrollingElement.clientHeight), `Лишний вертикальный скролл на пустой странице ${width}×${height}`);
  }
  scrollFixture.folders = await page.evaluate(async root => {
    const folders = [];
    for (const title of ['Проверка A', 'Проверка B']) folders.push((await chrome.bookmarks.create({ parentId: root, title })).id);
    return folders;
  }, scrollFixture.root);
  await page.getByRole('button', { name: /^Проверка B/ }).waitFor();
  await page.setViewportSize({ width: 1280, height: 640 });
  assert(await page.evaluate(() => document.scrollingElement.scrollHeight <= document.scrollingElement.clientHeight), 'Лишний скролл при двух папках');
  check('Пустая страница и две папки помещаются без вертикальной прокрутки');
  const longPageNodes = await page.evaluate(async root => {
    const ids = [];
    for (let i = 0; i < 60; i++) ids.push((await chrome.bookmarks.create({ parentId: root, title: `Проверка прокрутки ${i}`, url: `https://example.com/scroll/${i}` })).id);
    return ids;
  }, scrollFixture.root);
  await page.getByRole('link', { name: 'Проверка прокрутки 59', exact: true }).waitFor();
  assert(await page.evaluate(() => document.scrollingElement.scrollHeight > document.scrollingElement.clientHeight), 'Большому списку нужна прокрутка');
  await page.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight));
  assert(await page.evaluate(() => window.scrollY > 0), 'Прокрутка большого списка должна работать');
  await page.evaluate(async ids => { for (const id of ids) await chrome.bookmarks.remove(id); }, longPageNodes);
  await page.evaluate(async ids => { for (const id of ids) await chrome.bookmarks.removeTree(id); }, scrollFixture.folders);
  await page.getByRole('link', { name: 'Проверка прокрутки 59', exact: true }).waitFor({ state: 'hidden' });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.setViewportSize({ width: 1440, height: 900 }); check('При большом количестве ссылок прокрутка сохранена');
  const ids = await page.evaluate(async () => {
    const tree = await chrome.bookmarks.getTree(); const base = tree[0].children.find(item => item.id === '1') ?? tree[0].children[0];
    const root = base.children.find(item => item.title === 'Моя стартовая');
    const work = await chrome.bookmarks.create({ parentId: root.id, title: 'Работа' });
    const development = await chrome.bookmarks.create({ parentId: root.id, title: 'Разработка' });
    const docs = await chrome.bookmarks.create({ parentId: development.id, title: 'Документация' });
    await chrome.bookmarks.create({ parentId: docs.id, title: 'Пример', url: 'https://example.com/' });
    for (const title of ['Нейросети', 'Покупки', 'Развлечения', 'Авто']) await chrome.bookmarks.create({ parentId: root.id, title });
    return { root: root.id, work: work.id, development: development.id, docs: docs.id };
  });
  await page.getByRole('button', { name: /^Разработка/ }).waitFor(); check('Изменения стандартных закладок отображаются без reload');
  await page.getByRole('button', { name: 'Добавить быстрый сайт', exact: true }).click();
  let dialog = page.getByRole('dialog', { name: 'Добавить быстрый сайт' });
  await dialog.getByLabel('Название', { exact: true }).fill('Пример'); await dialog.getByLabel('Адрес сайта').fill('example.com'); await dialog.getByRole('button', { name: 'Сохранить' }).click();
  const quick = page.locator('.quick-card').filter({ hasText: 'Пример' });
  await quick.waitFor();
  assert.equal(await quick.locator('.pin-marker').count(), 0);
  for (const action of ['Закрепить', 'Открепить']) {
    await quick.hover();
    await quick.getByRole('button', { name: 'Действия: Пример' }).click();
    await page.getByRole('menuitem', { name: action, exact: true }).click();
    await quick.waitFor();
    assert.equal(await quick.locator('.pin-marker').count(), action === 'Закрепить' ? 1 : 0);
  }
  await page.reload();
  await quick.waitFor();
  assert.equal(await quick.locator('.pin-marker').count(), 0);
  check('Сайт добавляется без закрепления и остаётся после открепления и перезагрузки');
  await context.route('https://example.com/', route => route.fulfill({ contentType: 'text/html', body: '<title>Пример</title>' }));
  const popup = page.waitForEvent('popup');
  await quick.getByRole('link').click();
  const opened = await popup;
  await opened.waitForURL('https://example.com/');
  await opened.close();
  await page.getByRole('button', { name: 'Скрыть часто посещаемые' }).click();
  await page.getByRole('region', { name: 'Часто посещаемые' }).waitFor({ state: 'hidden' });
  await page.reload();
  await page.getByRole('button', { name: 'Открыть настройки' }).click();
  const showQuick = page.getByRole('switch', { name: 'Показывать «Часто посещаемые»' });
  assert.equal(await showQuick.isChecked(), false);
  await showQuick.check();
  await page.getByRole('switch', { name: 'Открывать ссылки в новой вкладке' }).uncheck();
  await page.screenshot({ path: join(evidence, 'settings.png'), animations: 'disabled' });
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await quick.getByRole('link').click();
  await page.waitForURL('https://example.com/');
  await page.goto('chrome://newtab/');
  await quick.waitFor();
  assert.equal(await quick.getByRole('link').getAttribute('target'), '_self');
  check('Скрытие и возврат раздела, переход в новой и текущей вкладке');
  await checkLinkAlignment(quick, '.quick-link > span:not(.favicon):not(.pin-marker)');
  await quick.hover();
  const dots = await quick.locator('.card-menu').boundingBox(); const icon = await quick.locator('.favicon').boundingBox(); const card = await quick.boundingBox();
  assert(dots && icon && card && dots.width === 28 && dots.height === 28 && dots.x >= card.x && dots.y >= card.y && dots.x + dots.width <= card.x + card.width && dots.y + dots.height <= card.y + card.height);
  assert(dots.x + dots.width <= icon.x || dots.x >= icon.x + icon.width || dots.y + dots.height <= icon.y || dots.y >= icon.y + icon.height);
  assert.equal(await page.getByRole('button', { name: 'Добавить быстрый сайт', exact: true }).textContent(), '');
  check('Три точки и подложка 28×28 внутри карточки, без пересечения favicon; плюс без надписи');
  await page.getByRole('region', { name: 'Мои папки' }).getByRole('button', { name: 'Добавить папку или ссылку' }).click();
  await page.getByRole('menuitem', { name: 'Создать папку', exact: true }).click();
  let editor = page.getByRole('dialog', { name: 'Новая папка', exact: true }); const editorBox = await editor.boundingBox();
  assert(editorBox && editorBox.width >= 700 && editorBox.height >= 500); await editor.getByRole('button', { name: 'Отмена', exact: true }).click();
  await page.getByRole('button', { name: 'Управление закладками', exact: true }).click();
  const library = page.getByRole('dialog', { name: 'Управление закладками', exact: true }); const libraryBox = await library.boundingBox();
  assert(libraryBox && libraryBox.width >= 1100 && libraryBox.height >= 740); await library.getByRole('button', { name: 'Закрыть', exact: true }).click(); await library.waitFor({ state: 'hidden' });
  check('Увеличенные размеры окна создания папки и управления закладками');
  await page.screenshot({ path: join(evidence, 'desktop.png'), fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: /^Разработка/ }).click(); dialog = page.getByRole('dialog', { name: 'Разработка', exact: true });
  await checkAddPlacement(dialog, '.folder-toolbar', 'Добавить папку или ссылку');
  await dialog.getByRole('button', { name: /^Документация/ }).click();
  dialog = page.getByRole('dialog', { name: 'Документация', exact: true }); await dialog.waitFor(); assert.equal(await page.getByRole('dialog').count(), 1);
  await checkAddPlacement(dialog, '.folder-toolbar', 'Добавить папку или ссылку');
  await dialog.getByRole('button', { name: 'Показать списком', exact: true }).click();
  await checkAddPlacement(dialog, '.folder-toolbar', 'Добавить папку или ссылку');
  await dialog.getByRole('button', { name: 'Показать карточками', exact: true }).click();
  await dialog.getByRole('link', { name: 'Пример', exact: true }).waitFor();
  await checkLinkAlignment(dialog.locator('.site-card').filter({ hasText: 'Пример' }), '.bookmark-text');
  await page.screenshot({ path: join(evidence, 'subfolder.png'), fullPage: true, animations: 'disabled' });
  await dialog.getByRole('button', { name: 'На уровень выше' }).click(); await page.getByRole('dialog', { name: 'Разработка', exact: true }).waitFor();
  await page.keyboard.press('Escape'); await page.getByRole('dialog').waitFor({ state: 'hidden' }); check('Вложенность в одном dialog, хлебные крошки, Escape');
  await page.locator(`[data-bookmark-id="${ids.work}"]`).dragTo(page.locator(`[data-bookmark-id="${ids.development}"]`));
  await page.waitForFunction(({ id, parent }) => chrome.bookmarks.get(id).then(nodes => nodes[0].parentId === parent), { id: ids.work, parent: ids.development }); check('Drag & Drop между папками через реальный bookmarks.move');
  await page.getByRole('button', { name: /^Покупки/ }).hover();
  await page.getByRole('button', { name: 'Действия: Покупки', exact: true }).click();
  assert.equal(await page.getByRole('menuitem', { name: 'Переместить', exact: true }).count(), 0);
  await page.getByRole('menuitem', { name: 'Удалить', exact: true }).click();
  dialog = page.getByRole('dialog', { name: 'Удалить папку?' }); await dialog.getByRole('button', { name: 'Отмена' }).click();
  await page.getByRole('button', { name: /^Покупки/ }).waitFor(); check('Удаление требует подтверждения, отмена сохраняет данные');
  await page.getByRole('button', { name: 'Открыть настройки', exact: true }).click(); dialog = page.getByRole('dialog', { name: 'Настройки', exact: true });
  assert.equal(await dialog.getByRole('button', { name: 'Закладки', exact: true }).count(), 0);
  await dialog.getByRole('button', { name: 'Светлая', exact: true }).click(); await dialog.getByRole('button', { name: 'Перенос данных' }).click();
  const settingsDownload = page.waitForEvent('download'); await dialog.getByRole('button', { name: 'Экспорт настроек', exact: true }).click();
  const settingsFile = join(evidence, 'settings.json'); await (await settingsDownload).saveAs(settingsFile); assert.equal(JSON.parse(await readFile(settingsFile, 'utf8')).settings.theme, 'light');
  const bookmarksDownload = page.waitForEvent('download'); await dialog.getByRole('button', { name: 'Экспорт структуры', exact: true }).click();
  const bookmarkFile = join(evidence, 'bookmarks.json'); await (await bookmarksDownload).saveAs(bookmarkFile);
  const before = await page.evaluate(() => chrome.bookmarks.getTree().then(tree => JSON.stringify(tree)));
  await dialog.locator('input[type=file][accept*="json"]').setInputFiles(bookmarkFile);
  const preview = page.getByRole('dialog', { name: 'Предпросмотр импорта' }); await preview.waitFor();
  await preview.getByRole('button', { name: 'Применить импорт' }).click(); await preview.waitFor({ state: 'hidden' });
  const after = await page.evaluate(() => chrome.bookmarks.getTree().then(tree => JSON.stringify(tree)));
  assert.equal(after, before); check('Экспорт и предпросмотр импорта структуры, повторный импорт без дублей');
  await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await page.reload();
  await page.getByRole('heading', { name: 'Мои папки' }).waitFor();
  const reloadedFirstFrame = await page.evaluate(() => window.__startPageFirstFrame);
  assert(reloadedFirstFrame && reloadedFirstFrame.classes.includes('theme-light') && !reloadedFirstFrame.hasLoader, 'После обновления сохранённая тема должна быть уже на первом видимом экране');
  check('Обновление страницы сразу показывает сохранённую тему и готовые разделы');
  for (const [width, height] of [[1160, 490], [768, 720], [390, 844], [320, 700]]) {
    await page.setViewportSize({ width, height }); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await checkAddPlacement(page.getByRole('region', { name: 'Мои папки' }), '.section-heading', 'Добавить папку или ссылку');
    await checkAddPlacement(page.getByRole('region', { name: 'Часто посещаемые' }), '.section-heading', 'Добавить быстрый сайт');
    await checkLinkAlignment(quick, '.quick-link > span:not(.favicon):not(.pin-marker)');
    await page.screenshot({ path: join(evidence, `viewport-${width}.png`), fullPage: true, animations: 'disabled' });
  }
  check('Отсутствие горизонтального overflow: 1160, 768, 390, 320 px');
  await context.setOffline(true); await page.reload(); await page.getByRole('button', { name: /^Разработка/ }).waitFor(); check('Офлайн-загрузка закладок и оформления');
  await page.getByRole('button', { name: 'Открыть настройки' }).click();
  await page.getByRole('combobox', { name: 'Язык' }).selectOption('en');
  dialog = page.getByRole('dialog', { name: 'Settings', exact: true });
  await dialog.getByRole('switch', { name: 'Open links in a new tab' }).waitFor();
  assert.equal(await page.title(), 'My Start Page');
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  for (const [width, height] of [[320, 700], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    assert(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth));
    await page.screenshot({ path: join(evidence, `settings-en-${width}.png`), animations: 'disabled' });
  }
  await dialog.getByRole('button', { name: 'Import and export' }).click();
  const exported = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Export settings' }).click();
  const englishFile = join(evidence, 'settings-en.json');
  await (await exported).saveAs(englishFile);
  assert.equal(JSON.parse(await readFile(englishFile, 'utf8')).settings.language, 'en');
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  await page.getByRole('region', { name: 'Most visited' }).waitFor();
  await page.getByRole('button', { name: 'Actions for Пример' }).waitFor();
  await page.screenshot({ path: join(evidence, 'desktop-en.png'), animations: 'disabled' });
  check('Язык меняется сразу, при первом запуске и в настройках, сохраняется в JSON и работает офлайн');
  await context.close(); context = null;
  page = await launch('My folders'); assert(await page.locator('.theme-light').count());
  const savedLink = page.locator('.quick-link').filter({ hasText: 'Пример' });
  await savedLink.waitFor();
  assert.equal(await savedLink.locator('.pin-marker').count(), 0);
  assert.equal(await savedLink.getAttribute('target'), '_self');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByRole('combobox', { name: 'Language' }).selectOption('ru');
  await page.getByRole('button', { name: 'Перенос данных' }).click();
  await page.getByLabel('JSON-файл для импорта').setInputFiles(englishFile);
  await page.getByRole('button', { name: 'Применить импорт' }).click();
  await page.getByRole('dialog', { name: 'Settings', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Appearance' }).click();
  assert.equal(await page.getByRole('combobox', { name: 'Language' }).inputValue(), 'en');
  check('Импорт настроек восстанавливает английский язык');
  check('Сохранение данных после перезапуска браузера');
  assert.deepEqual(errors, []); check('Нет JS-ошибок и ошибок в консоли');
  console.log(`Скриншоты и экспорт: ${evidence}`);
} catch (error) {
  console.error('Браузерная проверка НЕ пройдена:', error.message); process.exitCode = 1;
} finally {
  await context?.close(); await rm(profile, { recursive: true, force: true });
}
