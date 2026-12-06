export type SiteLang = 'ru' | 'en';

export interface FaqItem {
  q: string;
  a: string;
}

export interface SiteContent {
  seo: {
    title: string;
    description: string;
    ogTitle: string;
    ogDescription: string;
  };
  nav: {
    problem: string;
    how: string;
    works: string;
    faq: string;
    download: string;
    otherLangLabel: string;
    otherLangHref: string;
    themeToggleLabel: string;
  };
  hero: {
    badge: string;
    h1Line1: string;
    h1Line2: string;
    subtitle: string;
    github: string;
    metaPrefix: string;
    metaSoon: string;
    facts: string;
    beforeCaption: string;
    afterCaption: string;
    beforeAlt: string;
    afterAlt: string;
  };
  problem: {
    title: string;
    directAnswer: string;
    cards: Array<{ title: string; body: string }>;
    errorsTitle: string;
    errors: string[];
  };
  how: {
    title: string;
    steps: Array<{ num: string; text: string }>;
    note: string;
    expandedAlt: string;
  };
  resilient: {
    title: string;
    body1: string;
    body2: string;
    points: Array<{ title: string; body: string }>;
    trayAlt: string;
  };
  compatibility: {
    title: string;
    worksTitle: string;
    worksItems: string[];
    limitedTitle: string;
    limitedItems: string[];
    limitedNote: string;
    helpAlt: string;
  };
  security: {
    title: string;
    p1: string;
    p2: string;
    p3: string;
    failedAlt: string;
    settingsAlt: string;
  };
  comparison: {
    title: string;
    columns: [string, string, string];
    rows: Array<{ label: string; values: [string, string, string] }>;
    disclaimer: string;
  };
  faq: {
    title: string;
    items: FaqItem[];
  };
  download: {
    title: string;
    subtitle: string;
    soon: string;
    allReleases: string;
    shaNote: string;
    pathsTitlePrefix: string;
  };
  footer: {
    author: string;
    otherProjects: string;
    license: string;
    legalLabel: string;
    legal: string;
    privacy: string;
  };
}

export const SITE_CONTENT: Record<SiteLang, SiteContent> = {
  ru: {
    seo: {
      title: 'DRMfixer: защищённое видео в любом браузере',
      description:
        'Включите Widevine в Helium, Thorium и других браузерах Chromium. DRMfixer хранит локальную копию и проверяет её после обновлений.',
      ogTitle: 'DRMfixer: защищённое видео в любом браузере',
      ogDescription:
        'Подключает локальный Widevine из Chrome или Edge в Helium, Thorium и другие браузеры Chromium. Ничего не скачивает из интернета.',
    },
    nav: {
      problem: 'Проблема',
      how: 'Как работает',
      works: 'Что будет работать',
      faq: 'FAQ',
      download: 'Скачать',
      otherLangLabel: 'EN',
      otherLangHref: '/en/',
      themeToggleLabel: 'Переключить тему',
    },
    hero: {
      badge: 'DRMfixer v{version} · Открытый код',
      h1Line1: 'Защищённое видео',
      h1Line2: 'в любом браузере',
      subtitle:
        'Фильмы и музыка не играют в Helium, Thorium или другом браузере? DRMfixer подключает Widevine из Chrome, Edge или другого браузера, уже установленного на компьютере. Модуль не скачивается из интернета.',
      github: 'GitHub',
      metaPrefix: 'v{version}',
      metaSoon: 'Скоро в Releases',
      facts: 'Бесплатно · Лицензия MIT · Без аккаунта · Portable, установка не нужна',
      beforeCaption: 'До: чёрный экран и ошибка DRM',
      afterCaption: 'После: всё работает в один клик',
      beforeAlt: 'Макет окна плеера с чёрным экраном и ошибкой защищённого контента',
      afterAlt: 'Главный экран DRMfixer: Helium и Thorium со статусом «Работает»',
    },
    problem: {
      title: 'Видео не играет, а в Chrome всё работает?',
      directAnswer:
        'Некоторым браузерам на Chromium не хватает модуля Widevine для защищённого видео. DRMfixer берёт подписанный модуль из Chrome или Edge на вашем компьютере и подключает его к нужному браузеру без загрузки из интернета.',
      cards: [
        {
          title: 'Что такое DRM',
          body: 'Фильмы, сериалы, музыка и трансляции часто защищены от копирования. Эта защита называется DRM.',
        },
        {
          title: 'Что такое Widevine',
          body: 'Это компонент, который нужен браузеру для воспроизведения защищённого видео. В Chrome и Edge он уже есть.',
        },
        {
          title: 'Почему в Helium его нет',
          body: 'Во многих браузерах на Chromium, включая Helium, Thorium и ungoogled-chromium, Widevine отсутствует. Поэтому вместо видео может появиться чёрный экран или ошибка.',
        },
      ],
      errorsTitle: 'Примеры сообщений, при которых помогает DRMfixer:',
      errors: [
        'Playback of protected content is not enabled',
        'Не удалось воспроизвести защищённое видео',
        'Требуется Widevine',
      ],
    },
    how: {
      title: 'Как это работает',
      steps: [
        {
          num: '1',
          text: 'Откройте DRMfixer. Он найдёт установленные браузеры и локальный источник Widevine.',
        },
        {
          num: '2',
          text: 'Включите переключатель у нужного браузера.',
        },
        {
          num: '3',
          text: 'Перезапустите браузер и откройте защищённое видео.',
        },
      ],
      note: 'DRMfixer хранит собственную локальную копию и проверяет, не нужно ли восстановление после обновлений.',
      expandedAlt: 'Раскрытая карточка браузера в DRMfixer с источником, версией и кнопкой проверки',
    },
    resilient: {
      title: 'Чтобы не слетало',
      body1:
        'Обновление браузера может удалить или устарить подключённый компонент. DRMfixer хранит свою копию на компьютере, проверяет состояние при входе в систему и раз в неделю, а затем восстанавливает его автоматически.',
      body2:
        'Для копирования принимается только компонент с подписью Google. Подпись проверяется перед копированием.',
      points: [
        {
          title: 'Авторемонт',
          body: 'Фоновая проверка при входе в систему и по расписанию без лишних уведомлений.',
        },
        {
          title: 'Запасные источники',
          body: 'Помимо Chrome и Edge поддерживаются WebView2 и профили Firefox или Zen.',
        },
        {
          title: 'Проверка подписи Google',
          body: 'Перед копированием проверяется подпись Google LLC.',
        },
      ],
      trayAlt: 'Меню системного трея DRMfixer со статусом защиты видео',
    },
    compatibility: {
      title: 'Что будет работать',
      worksTitle: 'Обычно работает',
      worksItems: [
        'YouTube с фильмами и защищённым контентом',
        'Spotify в браузере',
        'Crunchyroll и Deezer',
        'Многие другие сервисы',
      ],
      limitedTitle: 'Может не работать или показывать видео в низком качестве',
      limitedItems: ['Netflix, Prime Video, Disney+ и похожие сервисы'],
      limitedNote:
        'Им может требоваться сертифицированный браузер. DRMfixer подключает программный уровень защиты L3. Обойти требования сервисов нельзя, и DRMfixer этого не делает.',
      helpAlt: 'Экран «Как это работает?» в DRMfixer с объяснением DRM и Widevine',
    },
    security: {
      title: 'Безопасность',
      p1: 'DRMfixer не снимает DRM и не получает ключи. Он подключает к браузеру тот же компонент Widevine, которым пользуется Chrome.',
      p2: 'Приложение копирует только компонент с подписью Google и проверяет подпись перед копированием. Файлы берутся из браузера, уже установленного на компьютере. Ничего не скачивается из интернета и не отправляется с компьютера.',
      p3: 'Исходный код открыт. Лицензия MIT.',
      failedAlt: 'Экран ошибки в DRMfixer с кнопкой повтора',
      settingsAlt: 'Окно настроек DRMfixer с фоновым слежением и темой',
    },
    comparison: {
      title: 'Сравнение',
      columns: ['Вручную копировать папки', 'helium-drm-fixer', 'DRMfixer'],
      rows: [
        {
          label: 'Настройка',
          values: [
            'Самостоятельно найти источник и папку браузера, затем скопировать файлы',
            'Отдельный проект для Helium. Возможности и инструкции смотрите в его репозитории',
            'Выбрать браузер в приложении и включить переключатель',
          ],
        },
        {
          label: 'После обновления',
          values: [
            'Проверить результат и при необходимости повторить копирование вручную',
            'Следовать актуальным инструкциям проекта',
            'DRMfixer проверяет состояние при входе в систему и раз в неделю',
          ],
        },
        {
          label: 'Источник файлов',
          values: [
            'Установленный на компьютере браузер',
            'Смотрите описание проекта',
            'Chrome, Edge или другой браузер, уже установленный на компьютере',
          ],
        },
      ],
      disclaimer:
        'У каждого решения свои условия и ограничения. Перед использованием стороннего проекта сверяйтесь с его документацией.',
    },
    faq: {
      title: 'Частые вопросы',
      items: [
        {
          q: 'Это безопасно?',
          a: 'DRMfixer копирует только компонент с подписью Google и проверяет подпись перед копированием. Компонент без подписи или с чужой подписью отклоняется.',
        },
        {
          q: 'Это обход защиты?',
          a: 'Нет. DRMfixer не снимает DRM и не получает ключи. Он подключает к браузеру тот же компонент, которым пользуется Chrome.',
        },
        {
          q: 'Нужно ли оставлять Chrome?',
          a: 'Нет. DRMfixer хранит собственную копию, поэтому восстановление работает и после удаления Chrome. Если на компьютере нет ни Chrome, ни Edge, программа подскажет, что установить.',
        },
        {
          q: 'Что происходит с моими данными?',
          a: 'Ничего не отправляется. Приложение работает на вашем компьютере.',
        },
        {
          q: 'Работает ли на macOS и Linux?',
          a: 'Основная проверенная платформа сейчас — Windows. Сборки для macOS (.dmg) и Linux (AppImage) собираются как экспериментальная бета-версия и ещё не проверялись на реальных устройствах.',
        },
      ],
    },
    download: {
      title: 'Скачать DRMfixer',
      subtitle: 'Выберите сборку для вашей системы. Для Windows установка не нужна.',
      soon: 'Скоро',
      allReleases: 'Все релизы на GitHub',
      shaNote:
        'Перед запуском сверьте SHA-256 файла с контрольной суммой, опубликованной для этого релиза.',
      pathsTitlePrefix: 'Пути Widevine и первый запуск',
    },
    footer: {
      author: 'DRMfixer · Автор madiseit',
      otherProjects: 'Другие проекты: Decka',
      license: 'Лицензия MIT',
      legalLabel: 'Правовая информация.',
      legal:
        'Widevine является товарным знаком Google LLC. Chrome, Edge и другие названия принадлежат их владельцам. DRMfixer независимый проект, он не связан с Google и другими упомянутыми компаниями и не одобрен ими.',
      privacy: 'Политика приватности',
    },
  },
  en: {
    seo: {
      title: 'DRMfixer: Protected Video in Any Browser',
      description:
        'Enable Widevine in Helium, Thorium and other Chromium browsers. DRMfixer keeps a local copy and checks it after updates.',
      ogTitle: 'DRMfixer: Protected Video in Any Browser',
      ogDescription:
        'Connects local Widevine from Chrome or Edge into Helium, Thorium and other Chromium browsers. Nothing is downloaded from the internet.',
    },
    nav: {
      problem: 'Problem',
      how: 'How it works',
      works: 'What works',
      faq: 'FAQ',
      download: 'Download',
      otherLangLabel: 'RU',
      otherLangHref: '/ru/',
      themeToggleLabel: 'Toggle theme',
    },
    hero: {
      badge: 'DRMfixer v{version} · Open source',
      h1Line1: 'Protected video',
      h1Line2: 'in any browser',
      subtitle:
        'Movies and music not playing in Helium, Thorium or another browser? DRMfixer connects Widevine from Chrome, Edge or another browser already installed on your computer. The component is not downloaded from the internet.',
      github: 'GitHub',
      metaPrefix: 'v{version}',
      metaSoon: 'Soon on GitHub Releases',
      facts: 'Free · MIT license · No account · Portable, no installation needed',
      beforeCaption: 'Before: black screen and DRM error',
      afterCaption: 'After: working in one click',
      beforeAlt: 'Video player mockup showing a black screen and protected content error',
      afterAlt: 'DRMfixer home screen showing Helium and Thorium with Working status',
    },
    problem: {
      title: "Video won't play, but it works in Chrome?",
      directAnswer:
        'Some Chromium browsers ship without the Widevine component required for protected video. DRMfixer takes the signed component already present in Chrome or Edge on your computer and connects it locally without downloading anything.',
      cards: [
        {
          title: 'What is DRM?',
          body: 'Movies, shows, music and live streams are often protected against copying. This protection is called DRM.',
        },
        {
          title: 'What is Widevine?',
          body: 'It is a component a browser needs to play protected video. Chrome and Edge already include it.',
        },
        {
          title: 'Why is it missing in Helium?',
          body: 'Many Chromium-based browsers, including Helium, Thorium and ungoogled-chromium, do not include Widevine. You may see a black screen or an error instead of video.',
        },
      ],
      errorsTitle: 'Example messages that DRMfixer helps resolve:',
      errors: [
        'Playback of protected content is not enabled',
        'Protected video could not be played',
        'Widevine is required',
      ],
    },
    how: {
      title: 'How it works',
      steps: [
        {
          num: '1',
          text: 'Open DRMfixer. It finds installed browsers and a local source of Widevine.',
        },
        {
          num: '2',
          text: 'Turn on the switch for the browser you want to use.',
        },
        {
          num: '3',
          text: 'Restart the browser and open protected video.',
        },
      ],
      note: 'DRMfixer keeps its own local copy and checks whether it needs restoring after updates.',
      expandedAlt: 'Expanded browser row in DRMfixer showing source, version and verify button',
    },
    resilient: {
      title: 'Keep it working after updates',
      body1:
        'A browser update can remove or leave the connected component out of date. DRMfixer keeps a copy on your computer, checks its state at sign-in and once a week, then repairs it automatically.',
      body2: 'Only a Google-signed component is accepted. Its signature is checked before copying.',
      points: [
        {
          title: 'Auto-repair',
          body: 'Background check at sign-in and on schedule with quiet recovery.',
        },
        {
          title: 'Fallback sources',
          body: 'Besides Chrome and Edge, WebView2 and Firefox or Zen profiles are supported.',
        },
        {
          title: 'Google signature check',
          body: 'Verifies the Google LLC signature before copying any files.',
        },
      ],
      trayAlt: 'DRMfixer system tray menu showing protection status',
    },
    compatibility: {
      title: 'What works',
      worksTitle: 'Usually works',
      worksItems: [
        'YouTube movies and protected content',
        'Spotify web player',
        'Crunchyroll and Deezer',
        'Many other services',
      ],
      limitedTitle: 'May not work or may be limited to low quality',
      limitedItems: ['Netflix, Prime Video, Disney+ and similar services'],
      limitedNote:
        'They may require a certified browser. DRMfixer provides the software protection level L3. Service requirements cannot be bypassed, and DRMfixer does not try to bypass them.',
      helpAlt: 'How does it work dialog in DRMfixer explaining DRM and Widevine',
    },
    security: {
      title: 'Security',
      p1: 'DRMfixer does not remove DRM or obtain keys. It connects the same Widevine component used by Chrome to another browser.',
      p2: 'The app copies only a Google-signed component and verifies its signature before copying. Files come from a browser already installed on your computer. Nothing is downloaded from the internet or sent from your computer.',
      p3: 'The source code is open. MIT licensed.',
      failedAlt: 'Failed state row in DRMfixer with a retry button',
      settingsAlt: 'DRMfixer settings sheet with background watching and theme options',
    },
    comparison: {
      title: 'Comparison',
      columns: ['Copy folders manually', 'helium-drm-fixer', 'DRMfixer'],
      rows: [
        {
          label: 'Setup',
          values: [
            'Find the source and browser folder yourself, then copy the files',
            'A separate project for Helium. Check its repository for current features and instructions',
            'Select a browser in the app and turn on the switch',
          ],
        },
        {
          label: 'After an update',
          values: [
            'Check the result and repeat the copy manually if needed',
            "Follow the project's current instructions",
            'DRMfixer checks at sign-in and once a week',
          ],
        },
        {
          label: 'File source',
          values: [
            'A browser installed on your computer',
            'See the project description',
            'Chrome, Edge or another browser already installed on your computer',
          ],
        },
      ],
      disclaimer:
        "Each option has its own conditions and limitations. Check a third-party project's documentation before using it.",
    },
    faq: {
      title: 'FAQ',
      items: [
        {
          q: 'Is it safe?',
          a: 'DRMfixer copies only a Google-signed component and verifies its signature before copying. Components without a signature or with a different signature are rejected.',
        },
        {
          q: 'Is this a DRM bypass?',
          a: 'No. DRMfixer does not remove DRM or obtain keys. It connects the same component Chrome uses to another browser.',
        },
        {
          q: 'Do I need to keep Chrome?',
          a: 'No. DRMfixer keeps its own copy, so repairs still work if Chrome is removed. If neither Chrome nor Edge is installed, the app tells you what to install.',
        },
        {
          q: 'What happens to my data?',
          a: 'Nothing is sent anywhere. The app works on your computer.',
        },
        {
          q: 'Does it work on macOS and Linux?',
          a: 'Windows is the primary verified platform today. macOS (.dmg) and Linux (AppImage) builds are provided as experimental beta packages and have not yet been verified on real hardware.',
        },
      ],
    },
    download: {
      title: 'Download DRMfixer',
      subtitle: 'Pick the build for your operating system. Portable on Windows.',
      soon: 'Coming soon',
      allReleases: 'All releases on GitHub',
      shaNote: 'Before running the file, compare its SHA-256 hash with the value published for that release.',
      pathsTitlePrefix: 'Widevine paths & first run',
    },
    footer: {
      author: 'DRMfixer · By madiseit',
      otherProjects: 'Other projects: Decka',
      license: 'MIT license',
      legalLabel: 'Legal notice.',
      legal:
        'Widevine is a trademark of Google LLC. Chrome, Edge and other names belong to their owners. DRMfixer is an independent project, not affiliated with or endorsed by Google or the other companies mentioned.',
      privacy: 'Privacy policy',
    },
  },
};
