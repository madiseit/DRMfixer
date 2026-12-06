# Тексты сайта DRMfixer

Готовые тексты для русской и английской версий сайта. Формулировки сохраняют ограничения продукта: DRMfixer подключает локальный Widevine, но не снимает защиту и не обещает работу сервисов, которым нужна сертификация браузера.

## 1. Меню

### RU

Логотип: DRMfixer

Проблема · Как работает · Что будет работать · FAQ · Скачать

Переключатели: RU / EN · Светлая тема / Тёмная тема

### EN

Logo: DRMfixer

Problem · How it works · What works · FAQ · Download

Controls: RU / EN · Light theme / Dark theme

## 2. Hero

### RU

Бейдж: DRMfixer v0.1 · Открытый код

# Защищённое видео в любом браузере

Фильмы и музыка не играют в Helium, Thorium или другом браузере? DRMfixer подключает Widevine из Chrome, Edge или другого браузера, уже установленного на компьютере. Модуль не скачивается из интернета.

Кнопки: **Скачать для Windows** · **GitHub**

Бесплатно · Лицензия MIT · Без аккаунта · Portable, установка не нужна

### EN

Badge: DRMfixer v0.1 · Open source

# Protected video in any browser

Movies and music not playing in Helium, Thorium or another browser? DRMfixer connects Widevine from Chrome, Edge or another browser already installed on your computer. The component is not downloaded from the internet.

Buttons: **Download for Windows** · **GitHub**

Free · MIT license · No account · Portable, no installation needed

## 3. Проблема

### RU

# Видео не играет, а в Chrome всё работает?

**Что такое DRM**  
Фильмы, сериалы, музыка и трансляции часто защищены от копирования. Эта защита называется DRM.

**Что такое Widevine**  
Это компонент, который нужен браузеру для воспроизведения защищённого видео. В Chrome и Edge он уже есть.

**Почему в Helium его нет**  
Во многих браузерах на Chromium, включая Helium, Thorium и ungoogled-chromium, Widevine отсутствует. Поэтому вместо видео может появиться чёрный экран или ошибка.

Примеры сообщений: “Playback of protected content is not enabled” · «Не удалось воспроизвести защищённое видео» · «Требуется Widevine»

### EN

# Video won't play, but it works in Chrome?

**What is DRM?**  
Movies, shows, music and live streams are often protected against copying. This protection is called DRM.

**What is Widevine?**  
It is a component a browser needs to play protected video. Chrome and Edge already include it.

**Why is it missing in Helium?**  
Many Chromium-based browsers, including Helium, Thorium and ungoogled-chromium, do not include Widevine. You may see a black screen or an error instead of video.

Example messages: “Playback of protected content is not enabled” · “Protected video could not be played” · “Widevine is required”

## 4. Как работает

### RU

# Как это работает

1. Откройте DRMfixer. Он найдёт установленные браузеры и локальный источник Widevine.
2. Включите переключатель у нужного браузера.
3. Перезапустите браузер и откройте защищённое видео.

DRMfixer хранит собственную локальную копию и проверяет, не нужно ли восстановление после обновлений.

### EN

# How it works

1. Open DRMfixer. It finds installed browsers and a local source of Widevine.
2. Turn on the switch for the browser you want to use.
3. Restart the browser and open protected video.

DRMfixer keeps its own local copy and checks whether it needs restoring after updates.

## 5. Чтобы не слетало

### RU

# Чтобы не слетало

Обновление браузера может удалить или устарить подключённый компонент. DRMfixer хранит свою копию на компьютере, проверяет состояние при входе в систему и раз в неделю, а затем восстанавливает его автоматически.

Для копирования принимается только компонент с подписью Google. Подпись проверяется перед копированием.

### EN

# Keep it working after updates

A browser update can remove or leave the connected component out of date. DRMfixer keeps a copy on your computer, checks its state at sign-in and once a week, then repairs it automatically.

Only a Google-signed component is accepted. Its signature is checked before copying.

## 6. Что будет работать

### RU

# Что будет работать

**Обычно работает**

- YouTube с фильмами и защищённым контентом
- Spotify в браузере
- Crunchyroll и Deezer
- Многие другие сервисы

**Может не работать или показывать видео в низком качестве**

- Netflix, Prime Video, Disney+ и похожие сервисы

Им может требоваться сертифицированный браузер. DRMfixer подключает программный уровень защиты L3. Обойти требования сервисов нельзя, и DRMfixer этого не делает.

### EN

# What works

**Usually works**

- YouTube movies and protected content
- Spotify web player
- Crunchyroll and Deezer
- Many other services

**May not work or may be limited to low quality**

- Netflix, Prime Video, Disney+ and similar services

They may require a certified browser. DRMfixer provides the software protection level L3. Service requirements cannot be bypassed, and DRMfixer does not try to bypass them.

## 7. Безопасность

### RU

# Безопасность

DRMfixer не снимает DRM и не получает ключи. Он подключает к браузеру тот же компонент Widevine, которым пользуется Chrome.

Приложение копирует только компонент с подписью Google и проверяет подпись перед копированием. Файлы берутся из браузера, уже установленного на компьютере. Ничего не скачивается из интернета и не отправляется с компьютера.

Исходный код открыт. Лицензия MIT.

### EN

# Security

DRMfixer does not remove DRM or obtain keys. It connects the same Widevine component used by Chrome to another browser.

The app copies only a Google-signed component and verifies its signature before copying. Files come from a browser already installed on your computer. Nothing is downloaded from the internet or sent from your computer.

The source code is open. MIT licensed.

## 8. Сравнение

### RU

# Сравнение

|  | Вручную копировать папки | helium-drm-fixer | DRMfixer |
|---|---|---|---|
| Настройка | Самостоятельно найти источник и папку браузера, затем скопировать файлы | Отдельный проект для Helium. Возможности и инструкции смотрите в его репозитории | Выбрать браузер в приложении и включить переключатель |
| После обновления | Проверить результат и при необходимости повторить копирование вручную | Следовать актуальным инструкциям проекта | DRMfixer проверяет состояние при входе в систему и раз в неделю |
| Источник файлов | Установленный на компьютере браузер | Смотрите описание проекта | Chrome, Edge или другой браузер, уже установленный на компьютере |

У каждого решения свои условия и ограничения. Перед использованием стороннего проекта сверяйтесь с его документацией.

### EN

# Comparison

|  | Copy folders manually | helium-drm-fixer | DRMfixer |
|---|---|---|---|
| Setup | Find the source and browser folder yourself, then copy the files | A separate project for Helium. Check its repository for current features and instructions | Select a browser in the app and turn on the switch |
| After an update | Check the result and repeat the copy manually if needed | Follow the project's current instructions | DRMfixer checks at sign-in and once a week |
| File source | A browser installed on your computer | See the project description | Chrome, Edge or another browser already installed on your computer |

Each option has its own conditions and limitations. Check a third-party project's documentation before using it.

## 9. FAQ

### RU

**Это безопасно?**  
DRMfixer копирует только компонент с подписью Google и проверяет подпись перед копированием. Компонент без подписи или с чужой подписью отклоняется.

**Это обход защиты?**  
Нет. DRMfixer не снимает DRM и не получает ключи. Он подключает к браузеру тот же компонент, которым пользуется Chrome.

**Нужно ли оставлять Chrome?**  
Нет. DRMfixer хранит собственную копию, поэтому восстановление работает и после удаления Chrome. Если на компьютере нет ни Chrome, ни Edge, программа подскажет, что установить.

**Что происходит с моими данными?**  
Ничего не отправляется. Приложение работает на вашем компьютере.

**Поддерживаются ли macOS и Linux?**  
Сейчас доступна версия для Windows.

### EN

**Is it safe?**  
DRMfixer copies only a Google-signed component and verifies its signature before copying. Components without a signature or with a different signature are rejected.

**Is this a DRM bypass?**  
No. DRMfixer does not remove DRM or obtain keys. It connects the same component Chrome uses to another browser.

**Do I need to keep Chrome?**  
No. DRMfixer keeps its own copy, so repairs still work if Chrome is removed. If neither Chrome nor Edge is installed, the app tells you what to install.

**What happens to my data?**  
Nothing is sent anywhere. The app works on your computer.

**Does it support macOS and Linux?**  
The current version is for Windows.

## 10. Скачать

### RU

# Скачать DRMfixer

Скачайте portable-версию для Windows. Установка не нужна.

Кнопки: **Скачать для Windows** · **Все релизы на GitHub**

Перед запуском сверьте SHA-256 файла с контрольной суммой, опубликованной для этого релиза.

### EN

# Download DRMfixer

Get the portable version for Windows. No installation needed.

Buttons: **Download for Windows** · **All releases on GitHub**

Before running the file, compare its SHA-256 hash with the value published for that release.

## 11. Подвал

### RU

DRMfixer · Автор madiseit · Другие проекты: Decka · Лицензия MIT

**Правовая информация.** Widevine является товарным знаком Google LLC. Chrome, Edge и другие названия принадлежат их владельцам. DRMfixer независимый проект, он не связан с Google и другими упомянутыми компаниями и не одобрен ими.

Ссылка: **Политика приватности**

### EN

DRMfixer · By madiseit · Other projects: Decka · MIT license

**Legal notice.** Widevine is a trademark of Google LLC. Chrome, Edge and other names belong to their owners. DRMfixer is an independent project, not affiliated with or endorsed by Google or the other companies mentioned.

Link: **Privacy policy**

## SEO

### RU

**Title:** DRMfixer: защищённое видео в любом браузере

**Meta description:** Включите Widevine в Helium, Thorium и других браузерах Chromium. DRMfixer хранит локальную копию и проверяет её после обновлений.

### EN

**Title:** DRMfixer: Protected Video in Any Browser

**Meta description:** Enable Widevine in Helium, Thorium and other Chromium browsers. DRMfixer keeps a local copy and checks it after updates.

## FAQ-разметка

### RU

```json
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "Это безопасно?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "DRMfixer копирует только компонент с подписью Google и проверяет подпись перед копированием. Компонент без подписи или с чужой подписью отклоняется."
      }
    },
    {
      "@type": "Question",
      "name": "Это обход защиты?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Нет. DRMfixer не снимает DRM и не получает ключи. Он подключает к браузеру тот же компонент, которым пользуется Chrome."
      }
    },
    {
      "@type": "Question",
      "name": "Нужно ли оставлять Chrome?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Нет. DRMfixer хранит собственную копию, поэтому восстановление работает и после удаления Chrome. Если на компьютере нет ни Chrome, ни Edge, программа подскажет, что установить."
      }
    },
    {
      "@type": "Question",
      "name": "Что происходит с моими данными?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Ничего не отправляется. Приложение работает на вашем компьютере."
      }
    },
    {
      "@type": "Question",
      "name": "Поддерживаются ли macOS и Linux?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Сейчас доступна версия для Windows."
      }
    }
  ]
}
```

### EN

```json
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "Is it safe?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "DRMfixer copies only a Google-signed component and verifies its signature before copying. Components without a signature or with a different signature are rejected."
      }
    },
    {
      "@type": "Question",
      "name": "Is this a DRM bypass?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "No. DRMfixer does not remove DRM or obtain keys. It connects the same component Chrome uses to another browser."
      }
    },
    {
      "@type": "Question",
      "name": "Do I need to keep Chrome?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "No. DRMfixer keeps its own copy, so repairs still work if Chrome is removed. If neither Chrome nor Edge is installed, the app tells you what to install."
      }
    },
    {
      "@type": "Question",
      "name": "What happens to my data?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Nothing is sent anywhere. The app works on your computer."
      }
    },
    {
      "@type": "Question",
      "name": "Does it support macOS and Linux?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "The current version is for Windows."
      }
    }
  ]
}
```
