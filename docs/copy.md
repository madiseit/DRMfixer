# Тексты DRMfixer (источник правды для README, окна «Как это работает?», сайта madiseit.com/drmfixer)

Правила: простыми словами, без жаргона в первых абзацах, «DRM» и «Widevine» объясняем при первом упоминании. Не обещаем то, чего нет (Netflix, 4K). Без тире-связок в текстах интерфейса.

## 1. Подпись (tagline)

RU: **Защищённое видео в любом браузере.**
EN: **Protected video in any browser.**

## 2. Одна строка (GitHub About, магазин, превью ссылки)

RU: Включает защищённое видео (DRM, Widevine) в браузерах, где оно не работает, и следит, чтобы оно не слетало после обновлений.
EN: Turns on protected video (DRM, Widevine) in browsers where it doesn't work, and keeps it working after updates.

## 3. В чём проблема (для страницы, README и окна «Как это работает?»)

### RU

**Видео не играет, а в Chrome всё работает?**

Фильмы, сериалы, музыка и трансляции в интернете часто защищены от копирования. Эта защита называется **DRM**. Чтобы браузер мог показать такое видео, ему нужен специальный модуль, который называется **Widevine**.

В Chrome и Edge этот модуль уже встроен. А во многих других браузерах на основе Chromium (Helium, Thorium, ungoogled-chromium и похожих) его нет. Тогда вместо видео вы видите чёрный экран или сообщение вроде «Playback of protected content is not enabled», «Не удалось воспроизвести защищённое видео», «Требуется Widevine».

**Что делает DRMfixer.** Берёт модуль Widevine из Chrome, Edge или другого браузера, который уже стоит на вашем компьютере, и подключает его к тому браузеру, где видео не играет. Ничего не скачивается из интернета. Включили переключатель, перезапустили браузер, и видео играет.

**Чтобы не слетало.** Браузеры обновляются, и подключённый модуль может пропасть или устареть. DRMfixer сам проверяет это при входе в систему и раз в неделю и тихо чинит. Вам ничего делать не нужно.

### EN

**Video won't play, but it works in Chrome?**

Movies, shows, music and live streams are often protected against copying. That protection is called **DRM**. To play such video, a browser needs a special component called **Widevine**.

Chrome and Edge include it. Many other Chromium-based browsers (Helium, Thorium, ungoogled-chromium and similar) don't. Then you get a black screen or a message like "Playback of protected content is not enabled" or "Widevine is required".

**What DRMfixer does.** It takes Widevine from Chrome, Edge or another browser already installed on your computer and connects it to the browser where video doesn't play. Nothing is downloaded from the internet. Turn the switch on, restart the browser, and the video plays.

**So it doesn't break.** Browsers update, and the connected component can disappear or get old. DRMfixer checks at sign-in and once a week and quietly repairs it. You don't have to do anything.

## 4. Что будет работать (честно)

RU:
- Обычно работает: YouTube (фильмы и защищённый контент), Spotify в браузере, Crunchyroll, Deezer и многие другие сервисы.
- Может не работать или показывать низкое качество: Netflix, Prime Video, Disney+ и похожие. Им нужен браузер, прошедший сертификацию, а мы даём программный уровень защиты (L3). Обойти это нельзя, и мы не пытаемся.

EN:
- Usually works: YouTube (movies and protected content), Spotify web player, Crunchyroll, Deezer and many other services.
- May not work or may be limited to low quality: Netflix, Prime Video, Disney+ and similar. They require a certified browser, and we provide the software level of protection (L3). This can't be worked around, and we don't try.

## 5. Частые вопросы

RU:
- **Это безопасно?** Мы копируем только модуль, подписанный Google, и проверяем подпись перед каждым копированием. Подпись, которой нет или которая чужая, отклоняется.
- **Это обход защиты?** Нет. Мы не снимаем DRM и не получаем ключи. Мы лишь подключаем к браузеру тот самый модуль, которым пользуется Chrome.
- **Нужно ли оставлять Chrome?** Нет. Мы сохраняем копию модуля у себя, и ремонт работает, даже если Chrome удалили. Если нет ни Chrome, ни Edge, программа подскажет, что установить.
- **Что с моими данными?** Ничего не отправляется. Программа работает только на вашем компьютере.

EN:
- **Is it safe?** We copy only the Google-signed component and verify the signature every time. Missing or foreign signatures are rejected.
- **Is this a DRM bypass?** No. We don't remove DRM or obtain keys. We only connect the same component Chrome uses to your browser.
- **Do I need to keep Chrome?** No. We keep our own copy, so repairs work even if Chrome is removed. If neither Chrome nor Edge is installed, the app tells you what to install.
- **What about my data?** Nothing is sent anywhere. The app works only on your computer.

## 6. Юридическая строка (в конец README, «О программе» и страницы)

RU: Widevine является товарным знаком Google LLC. Chrome, Edge и другие названия принадлежат их владельцам. DRMfixer независимый проект, он не связан с Google и другими упомянутыми компаниями и не одобрен ими.
EN: Widevine is a trademark of Google LLC. Chrome, Edge and other names belong to their owners. DRMfixer is an independent project, not affiliated with or endorsed by Google or the other companies mentioned.

## 7. Ключевые слова (для страницы и README, естественно вплетать в текст)

видео не воспроизводится в браузере, защищённый контент, Widevine, Widevine CDM, ошибка DRM, Playback of protected content is not enabled, Helium, Thorium, ungoogled-chromium, Chromium без Widevine.
