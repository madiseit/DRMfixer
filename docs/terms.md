# Условия использования и заявление для правообладателей / Terms of Use and Notice to Rights Holders

## Русский

**О проекте.** DRMfixer открытый (MIT), бесплатный и некоммерческий проект. Он появился из личного опыта автора: в браузерах на основе Chromium, которые выбирает сам пользователь, не воспроизводится защищённое видео, хотя на том же компьютере стоит Chrome или Edge. Цель программы одна: чтобы человек мог пользоваться тем браузером, который ему нравится.

**Что программа делает.** Копирует между браузерами на одном и том же компьютере уже установленный там файл Widevine, подписанный Google, и проверяет его цифровую подпись перед копированием. Файл копируется как есть. Программа не изменяет, не распаковывает и не анализирует код Widevine и код браузеров. Ничего не скачивается из интернета.

**Чего программа не делает и не предназначена делать.**
- не обходит, не отключает и не взламывает защиту DRM;
- не получает, не извлекает и не хранит ключи расшифровки;
- не сохраняет и не записывает защищённый контент, не снимает с него защиту;
- не даёт доступа к контенту без действующей подписки или оплаты у сервиса;
- не изменяет код сервисов, сайтов и браузеров.

Защищённое видео продолжает воспроизводиться только самим модулем Widevine по правилам сервиса и правообладателя. Если сервис не принимает такой браузер или ограничивает качество, программа этого не меняет.

**Ответственность пользователя.** Вы используете программу на своём компьютере и самостоятельно отвечаете за соблюдение условий сервисов, лицензий браузеров и законов вашей страны. Запрещено использовать DRMfixer для нарушения авторских и смежных прав.

**Без гарантий.** Программа предоставляется «как есть», без гарантий работы с любым сервисом, браузером или версией. Автор не отвечает за возможные убытки от её использования (в пределах, допускаемых законом).

**Откуда взята идея и на чём основана работа.** Подход не новый и не секретный, он основан на открытых источниках:
- публичный исходный код Chromium: схема папок пользовательских данных, механизм подключаемых компонентов браузера и запись о них в файле `Local State`;
- наблюдения за поведением самих браузеров (какие папки и файлы они ищут и создают), которые любой пользователь может проверить на своём компьютере;
- открытые проекты сообщества, где такой же приём описан или реализован вручную: [vikas5914/helium-drm-fixer](https://github.com/vikas5914/helium-drm-fixer) и [medvm/widevine_keys](https://github.com/medvm/widevine_keys). Они послужили отправной точкой для идеи; код DRMfixer написан для этого проекта заново;
- собственная проверка автора на личном компьютере (описана в `docs/spike-T0.md`): после копирования подписанного модуля в папку данных браузера он определяется самим браузером как обычный компонент.
Закрытые материалы, утёкшие данные, обратная разработка Widevine и закрытые исходники не используются.

**Товарные знаки.** Widevine является товарным знаком Google LLC. Chrome, Edge и другие названия принадлежат их владельцам. DRMfixer независимый проект, не связан с Google и другими упомянутыми компаниями и не одобрен ими.

**Обращения правообладателей.** Если у вас есть претензии к программе, пожалуйста, напишите автору на madiseit.kz@gmail.com (madiseit, madiseit.com). Мы рассмотрим обращение и, при обоснованной претензии, уладим вопрос, включая изменение или удаление программы и материалов проекта.

## English

**About.** DRMfixer is an open (MIT), free and non-commercial project. It started from the author's own experience: in the Chromium-based browser a user chose, protected video does not play, although Chrome or Edge is installed on the same computer. The goal is simple: let people use the browser they like.

**What it does.** It copies the Google-signed Widevine file that is already installed on the same computer from one browser to another, and verifies its digital signature before copying. The file is copied as is. The program does not modify, unpack or analyze Widevine code or browser code. Nothing is downloaded from the internet.

**What it does not do and is not intended to do.**
- it does not bypass, disable or break DRM protection;
- it does not obtain, extract or store decryption keys;
- it does not save or record protected content or remove its protection;
- it does not give access to content without a valid subscription or payment to the service;
- it does not modify the code of services, websites or browsers.

Protected video is still played only by the Widevine component itself under the rules of the service and the rights holder. If a service rejects such a browser or limits quality, the program does not change that.

**User responsibility.** You use the program on your own computer and are responsible for complying with service terms, browser licenses and the laws of your country. Using DRMfixer to infringe copyright or related rights is prohibited.

**No warranty.** The program is provided "as is", with no guarantee that it works with any service, browser or version. To the extent permitted by law, the author is not liable for losses arising from its use.

**Where the idea comes from.** The approach is neither new nor secret; it is based on open sources:
- the public Chromium source code: the user-data folder layout, the browser component mechanism and its record in the `Local State` file;
- observing how the browsers themselves behave (which folders and files they look for and create), which any user can check on their own computer;
- open community projects that describe or implement the same technique manually: [vikas5914/helium-drm-fixer](https://github.com/vikas5914/helium-drm-fixer) and [medvm/widevine_keys](https://github.com/medvm/widevine_keys). They were a starting point for the idea; the DRMfixer code was written for this project from scratch;
- the author's own test on a personal computer (see `docs/spike-T0.md`): after the signed component is copied into the browser's data folder, the browser recognizes it as a regular component.
No closed materials, leaked data, reverse engineering of Widevine or closed source are used.

**Trademarks.** Widevine is a trademark of Google LLC. Chrome, Edge and other names belong to their owners. DRMfixer is an independent project, not affiliated with or endorsed by Google or the other companies mentioned.

**Rights holder inquiries.** If you have a complaint about this software, please write to the author at madiseit.kz@gmail.com (madiseit, madiseit.com). We will review it and, where the complaint is justified, resolve it, including by changing or removing the program and project materials.
