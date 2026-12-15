# Chrome Startpage

**[Download ZIP · Скачать ZIP](https://github.com/Daniil-Solovyev/chrome-startpage/releases/download/v1.0.14/chrome-startpage-1.0.14.zip)** · [v1.0.14](https://github.com/Daniil-Solovyev/chrome-startpage/releases/tag/v1.0.14) · Chrome 120+

**EN** · Google Search, shortcuts and Chrome bookmarks on your new tab. Customize the theme, background and how links open.

**RU** · Поиск Google, быстрые ссылки и закладки Chrome на новой вкладке. Можно настроить тему, фон и способ открытия ссылок.

![Chrome Startpage · My Start Page · Моя стартовая](docs/startpage.png)

## English

1. Extract the ZIP to a permanent folder.
2. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`.
3. Open a new tab. Choose **English** in the **Язык** menu, then select or create a bookmarks folder.

**Language** · Settings → Appearance → Language

**Updates** · Back up your settings under **Settings → Import and export**. Replace the files in the **same folder**, then click ↻ on the extension card in `chrome://extensions`.

## Русский

1. Распакуйте ZIP в постоянную папку.
2. Откройте `chrome://extensions`, включите **Режим разработчика**, нажмите **Загрузить распакованное расширение** и выберите папку с `manifest.json`.
3. Откройте новую вкладку. Выберите язык, затем укажите существующую папку закладок или создайте новую.

**Язык** · Настройки → Оформление → Язык

**Обновление** · Сохраните копию настроек в разделе **Настройки → Перенос данных**. Замените файлы **в той же папке** и нажмите ↻ на карточке расширения в `chrome://extensions`.

## Permissions · Разрешения

| Chrome API | English | Русский |
| --- | --- | --- |
| `bookmarks` | Read, edit and delete Chrome bookmarks and folders | Просмотр, изменение и удаление закладок и папок Chrome |
| `topSites` | Suggest frequently visited sites | Подбор часто посещаемых сайтов |
| `storage` | Sync settings and shortcuts, store your background locally | Синхронизация настроек и ссылок, локальное хранение фона |
| `favicon` | Show site icons from Chrome | Показ значков сайтов из Chrome |

**EN** · The extension has no backend or analytics. Searches go to Google when you submit them.

**RU** · У расширения нет своего сервера и аналитики. Запрос уходит в Google, когда вы запускаете поиск.

<details>
<summary>Build · Сборка · Node.js 22.15</summary>

```sh
npm ci
npm test
npm run package
```

</details>

<details>
<summary>SHA-256 · chrome-startpage-1.0.14.zip</summary>

```text
7d378ea501ed407aeff8aeeda21915375ee76c7578916d730b0c4c29a8859c71
```

</details>
