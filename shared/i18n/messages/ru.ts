import type { Messages } from './en.ts';

export const ru: Messages = {
  'base.skip': 'Перейти к содержимому',
  'base.brand': 'PiezoSphere',
  'base.imageAlt': 'Обложка PiezoSphere Music: пластинка на карточке цвета настроения',
  'base.footer.tagline': 'Бесплатная музыка для прослушивания. Без аккаунта, без скачивания, без автовоспроизведения.',
  'base.footer.linksAria': 'Подвал',
  'base.footer.legal':
    '© {year} PiezoSphere Music. Треки созданы ИИ, если на странице не указано иное. Настройки воспроизведения хранятся только на этом устройстве.',

  'theme.toDark': 'Переключить на тёмную тему',
  'theme.toLight': 'Переключить на светлую тему',
  'theme.switch': 'Сменить тему',

  'lang.switchAria': 'Язык',
  'lang.switchLabel': 'Язык',
  'lang.englishOnlyNotice': 'Эта страница доступна только на английском.',

  'common.play': 'Слушать',
  'common.pause': 'Пауза',
  'common.open': 'Открыть',
  'common.aiComposed': 'Создано ИИ',
  'common.browseAllMusic': 'Смотреть всю музыку',

  'count.tracks': {
    one: '{count} трек',
    few: '{count} трека',
    many: '{count} треков',
    other: '{count} трека',
  },
  'count.trackLabel': { one: 'трек', few: 'трека', many: 'треков', other: 'трека' },
  'count.songs': {
    one: '{count} песня',
    few: '{count} песни',
    many: '{count} песен',
    other: '{count} песни',
  },

  'nav.moodsAria': 'Просмотр настроений',
  'nav.allMusic': 'Вся музыка',
  'nav.siteLinksAria': 'Ссылки сайта',
  'nav.browse': 'Обзор',
  'nav.settings': 'Настройки',

  'tabs.primaryAria': 'Основная',
  'tabs.home': 'Главная',
  'tabs.browse': 'Обзор',
  'tabs.search': 'Поиск',
  'tabs.settings': 'Настройки',

  'breadcrumbs.aria': 'Навигационная цепочка',
  'breadcrumbs.home': 'Главная',

  'link.credits': 'Авторы',
  'link.privacy': 'Конфиденциальность',
  'link.takedown': 'Удаление',
  'legal.englishOnlyNotice': 'Юридические страницы, страницы благодарностей и удаления доступны только на английском.',

  'home.metaTitle': 'PiezoSphere Music — бесплатная музыка по настроению',
  'home.metaDescription': {
    one: '{count} бесплатный трек для прослушивания по настроению. Без аккаунта, без скачивания, без автовоспроизведения: нажмите на обложку, и он заиграет.',
    few: '{count} бесплатных трека для прослушивания по настроению. Без аккаунта, без скачивания, без автовоспроизведения: нажмите на обложку, и он заиграет.',
    many: '{count} бесплатных треков для прослушивания по настроению. Без аккаунта, без скачивания, без автовоспроизведения: нажмите на обложку, и он заиграет.',
    other:
      '{count} бесплатного трека для прослушивания по настроению. Без аккаунта, без скачивания, без автовоспроизведения: нажмите на обложку, и он заиграет.',
  },
  'home.eyebrow': 'Сначала настроение',
  'home.title': 'Музыка для прослушивания.',
  'home.lede':
    'Музыка, упорядоченная по вашему состоянию, а не по автору. Нажмите на обложку, и она заиграет на этой странице. Ничего не запускается само.',
  'home.answer':
    'Бесплатная инструментальная музыка, созданная ИИ и упорядоченная по настроению. Нажмите на обложку, чтобы включить трек; без аккаунта, без скачивания и без автозапуска.',
  'home.featuredEyebrow': 'Избранный трек',
  'home.playSong': 'Включить песню',
  'home.searchLabel': 'Поиск песен',
  'home.searchPlaceholder': 'Поиск песен',
  'home.searchResultsAria': 'Результаты поиска',
  'home.searchNoscript': 'Для поиска нужен JavaScript. Вместо этого выберите настроение.',
  'home.searchEmpty': 'Ни одна песня не подходит. Попробуйте выбрать настроение.',
  'home.searchMoodsAria': 'Настроения с песнями',
  'home.chipsAria': 'Настроения',
  'home.tracksByMood': 'Треки по настроению',
  'home.empty': 'Песен пока нет. Загляните позже.',

  'rail.all': 'Все {mood}',

  'search.hint.idle': 'Нажмите / для поиска. Результаты заменят строки настроений.',
  'search.hint.active': 'Esc очищает поиск.',
  'search.loading': 'Загрузка песен…',
  'search.failed': 'Поиск не загрузился. Проверьте подключение и попробуйте снова.',
  'search.empty': 'Ни одна песня не подходит.',
  'search.active': '{position} из {total}: {title}{more}',
  'search.firstOfTotal': 'первые {shown} из {total} песен',
  'search.tagged': 'метка: {value}',

  'browse.metaTitle': 'Обзор настроений — PiezoSphere Music',
  'browse.metaDescription': {
    one: 'Восемь настроений PiezoSphere Music с количеством треков. {count} бесплатный трек для обзора по настроению.',
    few: 'Восемь настроений PiezoSphere Music с количеством треков. {count} бесплатных трека для обзора по настроению.',
    many: 'Восемь настроений PiezoSphere Music с количеством треков. {count} бесплатных треков для обзора по настроению.',
    other:
      'Восемь настроений PiezoSphere Music с количеством треков. {count} бесплатного трека для обзора по настроению.',
  },
  'browse.eyebrow': 'Восемь настроений',
  'browse.title': 'Обзор',
  'browse.lede': 'Все настроения в одном месте, с числом треков в каждом. Выберите одно, чтобы увидеть его обложки.',

  'mood.chip.aria': 'Настроение {mood}',
  'mood.eyebrow': 'Настроение',
  'mood.metaTitle': 'Музыка {mood} — PiezoSphere Music',
  'mood.metaDescription.empty': 'Треков {mood} пока нет. Посмотрите настроения с песнями или всю музыку.',
  'mood.metaDescription.tracks': {
    one: '{count} бесплатный {mood} трек. Нажмите на обложку, и он заиграет на этой странице.',
    few: '{count} бесплатных {mood} трека. Нажмите на обложку, и он заиграет на этой странице.',
    many: '{count} бесплатных {mood} треков. Нажмите на обложку, и он заиграет на этой странице.',
    other: '{count} бесплатного {mood} трека. Нажмите на обложку, и он заиграет на этой странице.',
  },
  'mood.lede.empty': 'Одно из восьми настроений. В {mood} пока ничего нет.',
  'mood.lede.tracks': {
    one: '{count} трек. {mood} — одно из восьми настроений; выберите другое в любой момент.',
    few: '{count} трека. {mood} — одно из восьми настроений; выберите другое в любой момент.',
    many: '{count} треков. {mood} — одно из восьми настроений; выберите другое в любой момент.',
    other: '{count} трека. {mood} — одно из восьми настроений; выберите другое в любой момент.',
  },
  'mood.about':
    'Каждый трек здесь — инструментальная музыка, созданная ИИ. Нажмите на обложку, чтобы включить его на этой странице; ничего не запускается само и аккаунт не нужен.',
  'mood.chipsAria': 'Настроения',
  'mood.empty.title': 'В этом настроении пока нет песен.',
  'mood.empty.body':
    'Песни появятся здесь по мере роста каталога. Выберите настроение с песнями или посмотрите всю музыку.',
  'mood.empty.try': 'Попробовать {mood}',

  'track.metaTitle': '{title} — PiezoSphere Music',
  'track.metaDescription':
    '{title}, {mood} трек длительностью {duration} сек. Бесплатно, без аккаунта, без автовоспроизведения.',
  'track.imageAlt': 'Обложка {title}: пластинка на карточке {mood}',
  'track.hint': '{kind}, язык: {language}.',
  'track.hint.tagged': '{kind}, язык: {language}. Метки: {tags}.',
  'track.kind.instrumental': 'Инструментал',
  'track.kind.embed': 'Играет во встроенном плеере',
  'track.aboutHeading': 'Об этом треке',
  'track.related': 'Похожие',
  'track.seek': 'Перейти в {title}',
  'track.fullscreen': 'Во весь экран',
  'track.exitFullscreen': 'Выйти из полноэкранного режима',
  'track.close': 'Закрыть',
  'track.closeFullscreen': 'Закрыть полноэкранный режим',
  'track.previous': 'Предыдущий трек',
  'track.next': 'Следующий трек',
  'track.nowPlaying': 'Сейчас играет',
  'track.nothingPlaying': 'Ничего не играет',
  'track.progress': 'Прогресс трека',
  'track.suggested': 'предложено',
  'track.error': 'Эта песня не загрузилась. Проверьте подключение и нажмите Слушать.',
  'sleeve.playsOn': ', играет на {provider}',

  'embed.playAria': 'Включить {title} на {provider}',
  'embed.iframeTitle': 'Плеер {title} на {provider}',
  'embed.note':
    'Играет на {provider}. Плеер загружается после нажатия, и затем {provider} может установить свои cookie.',
  'embed.loading': 'Загрузка плеера…',
  'embed.failed': 'Этот плеер не загрузился. Проверьте подключение и нажмите Слушать.',

  'ad.aria': 'Реклама',
  'ad.label': 'Реклама',
  'ad.reserved': 'Место для рекламы',
  'ad.support': 'Угостите меня кофе',

  'settings.metaTitle': 'Настройки — PiezoSphere Music',
  'settings.metaDescription': 'Настройки PiezoSphere Music: светлая или тёмная тема, хранится только на этом устройстве. Без аккаунта.',
  'settings.eyebrow': 'На этом устройстве',
  'settings.title': 'Настройки',
  'settings.lede': 'Короткая страница, потому что настраивать почти нечего. Здесь ничего не требует аккаунта.',
  'settings.theme.heading': 'Тема',
  'settings.theme.body':
    'Выберите светлую или тёмную. Это та же настройка, что и кнопка в шапке, поэтому любая из них меняет обе.',
  'settings.preferences.heading': 'Предпочтения',
  'settings.preferences.body':
    'Ваша тема хранится только на этом устройстве, в этом браузере. Аккаунта и профиля нет.',
  'settings.more.heading': 'Ещё',

  'notFound.metaTitle': 'Страница не найдена — PiezoSphere Music',
  'notFound.metaDescription': 'Этой страницы здесь нет. Всё, что есть у PiezoSphere Music, — на главной странице.',
  'notFound.eyebrow': 'Не найдено',
  'notFound.title': 'Этой страницы здесь нет.',
  'notFound.body': 'Возможно, ссылка устарела или настроение пустое. Всё, что у нас есть, — на главной странице.',
  // ---- Bookmark prompt -----------------------------------------------------
  'bookmark.title': "Сохраните нас на панели закладок",
  'bookmark.body': "Добавьте PiezoSphere Music на панель закладок браузера, чтобы возвращаться в один клик: нажмите {shortcut} и выберите «Панель закладок».",
  'bookmark.cta': "Понятно",

  // ---- Install prompt ------------------------------------------------------
  'install.regionLabel': "Установить приложение PiezoSphere Music",
  'install.title': "Установить PiezoSphere Music",
  'install.textAndroid': "Добавьте на главный экран для полноэкранного доступа и работы офлайн.",
  'install.textIos': "Добавьте PiezoSphere Music на главный экран для полноэкранного доступа и работы офлайн.",
  'install.step1': "Нажмите кнопку «Поделиться» на панели браузера.",
  'install.step2': "Прокрутите вниз и выберите «Добавить на экран „Домой“».",
  'install.step3': "Нажмите «Добавить» — PiezoSphere Music откроется как приложение.",
  'install.installBtn': "Установить приложение",
  'install.notNow': "Не сейчас",

};
