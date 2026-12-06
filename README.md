# DRMfixer

**Protected video in any browser.**  
*Защищённое видео в любом браузере.*

English · [Русский](#русский)

Website: [drmfixer.madiseit.com](https://drmfixer.madiseit.com)

DRMfixer turns on protected video (DRM, Widevine) in browsers where it does not work, and keeps it from breaking after updates.

<p align="center">
  <img src="site/public/shots/en/hero-home-light.webp" alt="DRMfixer main window, light theme" width="360">
  <img src="site/public/shots/en/hero-home-dark.webp" alt="DRMfixer main window, dark theme" width="360">
</p>

## Download

| System | File |
| --- | --- |
| Windows | [DRMfixer.exe](https://github.com/madiseit/DRMfixer/releases/latest/download/DRMfixer.exe) |
| macOS, Apple Silicon (beta) | [DRMfixer-macos-arm64.dmg](https://github.com/madiseit/DRMfixer/releases/latest/download/DRMfixer-macos-arm64.dmg) |
| macOS, Intel (beta) | [DRMfixer-macos-x64.dmg](https://github.com/madiseit/DRMfixer/releases/latest/download/DRMfixer-macos-x64.dmg) |
| Linux (beta) | [DRMfixer-linux-x64.AppImage](https://github.com/madiseit/DRMfixer/releases/latest/download/DRMfixer-linux-x64.AppImage) |

All versions and checksums: [Releases](https://github.com/madiseit/DRMfixer/releases).

Run the file, switch on the browser that cannot play protected video, then restart that browser.
No installer and no administrator rights are needed.
"Watch in background" copies the app to `%LOCALAPPDATA%\DRMfixer` and adds a scheduled task.
If the browser is running, the app asks before closing it.

## Video does not play, but Chrome works?

Movies, shows, music and streams are often copy-protected. This protection is called **DRM**. To play such video, a browser needs a special module called **Widevine**.

Chrome and Edge ship with it. Many other Chromium browsers (Helium, Thorium, ungoogled-chromium and similar) do not. You then see a black screen or a message like "Playback of protected content is not enabled".

**What DRMfixer does.** It takes the Widevine module from Chrome, Edge or another browser already installed on your computer and connects it to the browser where video does not play. Nothing is downloaded from the internet. Switch it on, restart the browser, and the video plays.

**It stays fixed.** Browsers update, and a connected module can disappear or go stale. DRMfixer checks at sign-in and once a week and quietly repairs it.

<p align="center">
  <img src="site/public/shots/en/row-expanded-light.webp" alt="Browser details: source, module version, verify" width="360">
  <img src="site/public/shots/en/settings-light.webp" alt="DRMfixer settings" width="360">
</p>

## What works

- Usually works: YouTube (movies and protected content), Spotify in the browser, Crunchyroll, Deezer and many other services.
- May not work or may be limited in quality: Netflix, Prime Video, Disney+ and similar. They require a certified browser, and DRMfixer provides software-level protection (L3). This cannot be bypassed and we do not try.

**Zen and other Firefox-based browsers** (Waterfox, Floorp, LibreWolf) appear in the list too. If Zen has no module, switch it on and DRMfixer places a verified module in the profile. Support is experimental: some sites may reject the license regardless of the module.

**Platforms.** Windows is the main platform. The macOS and Linux builds are experimental. macOS build guide: [docs/build-macos.md](docs/build-macos.md).

DRMfixer **does not remove DRM, does not obtain keys and does not download the module from the internet**. It copies, between browsers on your computer, the same Google-signed module that Chrome uses, and verifies the signature before every copy.

## Development

Stack: Tauri 2 + TypeScript (core in `packages/core`, interface in `app/`).
- `pnpm dev:ui`: run the interface in a browser (Vite + mocks)
- `pnpm dev`: run the Tauri app
- `pnpm test`: run tests (`vitest`)
- `pnpm lint`: ESLint
- `pnpm typecheck`: TypeScript check
- `pnpm build`: build the app (`tauri build --no-bundle`)

## Author

**madiseit** · [madiseit.com](https://madiseit.com)

License: MIT. Terms and rights-holder inquiries: [docs/terms.md](docs/terms.md). Privacy: [docs/privacy.md](docs/privacy.md).

Widevine is a trademark of Google LLC. Chrome, Edge and other names belong to their owners. DRMfixer is an independent project, not affiliated with or endorsed by Google or any other company mentioned.

---

## Русский

**Защищённое видео в любом браузере.**

Сайт: [drmfixer.madiseit.com](https://drmfixer.madiseit.com)

Включает защищённое видео (DRM, Widevine) в браузерах, где оно не работает, и следит, чтобы оно не слетало после обновлений.

### Скачать и запустить

Ссылки на файлы для Windows, macOS и Linux в таблице выше. Все версии и контрольные суммы: [Releases](https://github.com/madiseit/DRMfixer/releases).

Включите переключатель у нужного браузера и перезапустите браузер.
Программа не требует установки и прав администратора.
Включение «Следить в фоне» копирует программу в `%LOCALAPPDATA%\DRMfixer` и создаёт задачу в планировщике.
Закройте браузер, если видео играло в фоне: приложение спросит само.

### Видео не играет, а в Chrome всё работает?

Фильмы, сериалы, музыка и трансляции в интернете часто защищены от копирования. Эта защита называется **DRM**. Чтобы браузер мог показать такое видео, ему нужен специальный модуль, который называется **Widevine**.

В Chrome и Edge этот модуль уже встроен. А во многих других браузерах на основе Chromium (Helium, Thorium, ungoogled-chromium и похожих) его нет. Тогда вместо видео вы видите чёрный экран или сообщение вроде «Не удалось воспроизвести защищённое видео», «Требуется Widevine».

**Что делает DRMfixer.** Берёт модуль Widevine из Chrome, Edge или другого браузера, который уже стоит на вашем компьютере, и подключает его к тому браузеру, где видео не играет. Ничего не скачивается из интернета. Включили переключатель, перезапустили браузер, и видео играет.

**Чтобы не слетало.** Браузеры обновляются, и подключённый модуль может пропасть или устареть. DRMfixer сам проверяет это при входе в систему и раз в неделю и тихо чинит.

Полные тексты (RU/EN, вопросы и ответы): [docs/copy.md](docs/copy.md).

### Что будет работать

- Обычно работает: YouTube (фильмы и защищённый контент), Spotify в браузере, Crunchyroll, Deezer и многие другие сервисы.
- Может не работать или показывать низкое качество: Netflix, Prime Video, Disney+ и похожие. Им нужен браузер, прошедший сертификацию, а DRMfixer даёт программный уровень защиты (L3). Обойти это нельзя, и мы не пытаемся.

**Zen и другие браузеры на Firefox** (Waterfox, Floorp, LibreWolf) тоже видны в списке. Если у Zen нет модуля, включите переключатель, и DRMfixer положит проверенный модуль в профиль. Поддержка экспериментальная: часть сайтов может отклонять лицензию независимо от модуля.

**Платформы.** Основная платформа Windows. Сборки для macOS и Linux экспериментальные, инструкция для macOS: [docs/build-macos.md](docs/build-macos.md).

DRMfixer **не снимает DRM, не получает ключи и не скачивает модуль из интернета**. Он копирует между браузерами на вашем компьютере тот же подписанный Google модуль, которым пользуется Chrome, и проверяет подпись перед каждым копированием.

### Автор

**madiseit** · [madiseit.com](https://madiseit.com)

Лицензия: MIT. Условия использования: [docs/terms.md](docs/terms.md). Приватность: [docs/privacy.md](docs/privacy.md).

Widevine является товарным знаком Google LLC. Chrome, Edge и другие названия принадлежат их владельцам. DRMfixer независимый проект, он не связан с Google и другими упомянутыми компаниями и не одобрен ими.
