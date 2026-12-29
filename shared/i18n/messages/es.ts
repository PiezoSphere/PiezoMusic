import type { Messages } from './en.ts';

export const es: Messages = {
  'base.skip': 'Saltar al contenido',
  'base.brand': 'PiezoSphere',
  'base.imageAlt': 'La portada de PiezoSphere Music: un disco sobre una tarjeta del color del estado de ánimo',
  'base.footer.tagline': 'Música gratis para poner. Sin cuenta, sin descargas, sin reproducción automática.',
  'base.footer.linksAria': 'Pie de página',
  'base.footer.legal':
    '© {year} PiezoSphere Music. Las pistas están compuestas por inteligencia artificial salvo que una página diga lo contrario. Las preferencias de reproducción se quedan en este dispositivo.',

  'theme.toDark': 'Cambiar a tema oscuro',
  'theme.toLight': 'Cambiar a tema claro',
  'theme.switch': 'Cambiar tema',

  'lang.switchAria': 'Idioma',
  'lang.switchLabel': 'Idioma',
  'lang.englishOnlyNotice': 'Esta página solo está disponible en inglés.',

  'common.play': 'Reproducir',
  'common.pause': 'Pausar',
  'common.open': 'Abrir',
  'common.aiComposed': 'Compuesta por inteligencia artificial',
  'common.browseAllMusic': 'Ver toda la música',

  'count.tracks': { one: '{count} pista', many: '{count} pistas', other: '{count} pistas' },
  'count.trackLabel': { one: 'pista', many: 'pistas', other: 'pistas' },
  'count.songs': { one: '{count} canción', many: '{count} canciones', other: '{count} canciones' },

  'nav.moodsAria': 'Explorar estados de ánimo',
  'nav.allMusic': 'Toda la música',
  'nav.siteLinksAria': 'Enlaces del sitio',
  'nav.browse': 'Explorar',
  'nav.settings': 'Ajustes',

  'tabs.primaryAria': 'Principal',
  'tabs.home': 'Inicio',
  'tabs.browse': 'Explorar',
  'tabs.search': 'Buscar',
  'tabs.settings': 'Ajustes',

  'breadcrumbs.aria': 'Ruta de navegación',
  'breadcrumbs.home': 'Inicio',

  'link.credits': 'Créditos',
  'link.privacy': 'Privacidad',
  'link.takedown': 'Retirada',
  'legal.englishOnlyNotice': 'Las páginas legales, de créditos y de retirada solo están disponibles en inglés.',

  'home.metaTitle': 'PiezoSphere Music — música gratis por estado de ánimo',
  'home.metaDescription': {
    one: '{count} pista gratis para poner según tu estado de ánimo. Sin cuenta, sin descargas, sin reproducción automática: toca una portada y suena.',
    many:
      '{count} pistas gratis para poner según tu estado de ánimo. Sin cuenta, sin descargas, sin reproducción automática: toca una portada y suena.',
    other:
      '{count} pistas gratis para poner según tu estado de ánimo. Sin cuenta, sin descargas, sin reproducción automática: toca una portada y suena.',
  },
  'home.eyebrow': 'Primero el ánimo',
  'home.title': 'Música para poner.',
  'home.lede':
    'Música ordenada por cómo te sientes y no por quién la hizo. Toca una portada y suena en esta página. Nada empieza solo.',
  'home.answer':
    'Música instrumental gratuita compuesta por inteligencia artificial y ordenada por estado de ánimo. Toca una portada y suena; sin cuenta, sin descargas y sin reproducción automática.',
  'home.featuredEyebrow': 'Pista destacada',
  'home.playSong': 'Reproducir canción',
  'home.searchLabel': 'Buscar canciones',
  'home.searchPlaceholder': 'Buscar canciones',
  'home.searchResultsAria': 'Resultados de búsqueda',
  'home.searchNoscript': 'La búsqueda necesita JavaScript. Elige un estado de ánimo.',
  'home.searchEmpty': 'Ninguna canción coincide. Prueba con un estado de ánimo.',
  'home.searchMoodsAria': 'Estados de ánimo con canciones',
  'home.chipsAria': 'Estados de ánimo',
  'home.tracksByMood': 'Pistas por estado de ánimo',
  'home.empty': 'Aún no hay canciones. Vuelve pronto.',

  'rail.all': 'Todo {mood}',

  'search.hint.idle': 'Pulsa / para buscar. Los resultados sustituyen las filas de estados de ánimo.',
  'search.hint.active': 'Esc borra la búsqueda.',
  'search.loading': 'Cargando canciones…',
  'search.failed': 'La búsqueda no se cargó. Comprueba tu conexión e inténtalo de nuevo.',
  'search.empty': 'Ninguna canción coincide.',
  'search.active': '{position} de {total}: {title}{more}',
  'search.firstOfTotal': 'primeras {shown} de {total} canciones',
  'search.tagged': 'etiqueta: {value}',

  'browse.metaTitle': 'Explorar estados de ánimo — PiezoSphere Music',
  'browse.metaDescription': {
    one: 'Los ocho estados de ánimo de PiezoSphere Music con sus recuentos de pistas. {count} pista gratis para explorar según tu ánimo.',
    many:
      'Los ocho estados de ánimo de PiezoSphere Music con sus recuentos de pistas. {count} pistas gratis para explorar según tu ánimo.',
    other:
      'Los ocho estados de ánimo de PiezoSphere Music con sus recuentos de pistas. {count} pistas gratis para explorar según tu ánimo.',
  },
  'browse.eyebrow': 'Los ocho estados de ánimo',
  'browse.title': 'Explorar',
  'browse.lede': 'Todos los estados de ánimo en un solo lugar, con el número de pistas de cada uno. Elige uno para ver sus portadas.',

  'mood.chip.aria': 'Estado de ánimo {mood}',
  'mood.eyebrow': 'Estado de ánimo',
  'mood.metaTitle': 'Música {mood} — PiezoSphere Music',
  'mood.metaDescription.empty': 'Aún no hay pistas {mood}. Explora los estados de ánimo con canciones o toda la música.',
  'mood.metaDescription.tracks': {
    one: '{count} pista {mood} gratis. Toca una portada y suena en esta página.',
    many: '{count} pistas {mood} gratis. Toca una portada y suena en esta página.',
    other: '{count} pistas {mood} gratis. Toca una portada y suena en esta página.',
  },
  'mood.lede.empty': 'Uno de los ocho estados de ánimo. Todavía no hay nada en {mood}.',
  'mood.lede.tracks': {
    one: '{count} pista. {mood} es uno de los ocho estados de ánimo; elige otro cuando quieras.',
    many: '{count} pistas. {mood} es uno de los ocho estados de ánimo; elige otro cuando quieras.',
    other: '{count} pistas. {mood} es uno de los ocho estados de ánimo; elige otro cuando quieras.',
  },
  'mood.about':
    'Cada pista de esta página es música instrumental compuesta por inteligencia artificial. Toca una portada para escucharla aquí; nada empieza solo y no hace falta una cuenta.',
  'mood.chipsAria': 'Estados de ánimo',
  'mood.empty.title': 'Aún no hay canciones en este estado de ánimo.',
  'mood.empty.body': 'Las canciones aparecerán aquí a medida que crezca el catálogo. Elige un estado de ánimo con canciones o explora toda la música.',
  'mood.empty.try': 'Probar {mood}',

  'track.metaTitle': '{title} — PiezoSphere Music',
  'track.metaDescription': '{title}, una pista {mood} de {duration} segundos. Gratis para reproducir, sin cuenta, sin reproducción automática.',
  'track.imageAlt': 'La portada de {title}: un disco sobre una tarjeta {mood}',
  'track.hint': '{kind}, en {language}.',
  'track.hint.tagged': '{kind}, en {language}. Etiquetas: {tags}.',
  'track.kind.instrumental': 'Instrumental',
  'track.kind.embed': 'Se reproduce en un reproductor incrustado',
  'track.aboutHeading': 'Sobre esta pista',
  'track.related': 'Relacionadas',
  'track.seek': 'Buscar en {title}',
  'track.fullscreen': 'Pantalla completa',
  'track.exitFullscreen': 'Salir de pantalla completa',
  'track.close': 'Cerrar',
  'track.closeFullscreen': 'Cerrar pantalla completa',
  'track.previous': 'Pista anterior',
  'track.next': 'Pista siguiente',
  'track.nowPlaying': 'Reproduciendo ahora',
  'track.nothingPlaying': 'Nada en reproducción',
  'track.progress': 'Progreso de la pista',
  'track.suggested': 'sugerida',
  'track.error': 'Esta canción no se cargó. Comprueba tu conexión y pulsa Reproducir.',
  'sleeve.playsOn': ', se reproduce en {provider}',

  'embed.playAria': 'Reproducir {title} en {provider}',
  'embed.iframeTitle': 'Reproductor de {title} en {provider}',
  'embed.note':
    'Se reproduce en {provider}. El reproductor se carga después de que pulses, y {provider} puede instalar sus propias cookies cuando lo haga.',
  'embed.loading': 'Cargando el reproductor…',
  'embed.failed': 'Este reproductor no se cargó. Comprueba tu conexión y pulsa Reproducir.',

  'ad.aria': 'Publicidad',
  'ad.label': 'Anuncio',
  'ad.reserved': 'Espacio reservado para publicidad',
  'ad.support': 'Invítame un café',

  'settings.metaTitle': 'Ajustes — PiezoSphere Music',
  'settings.metaDescription': 'Ajustes de PiezoSphere Music: tema claro u oscuro, guardado solo en este dispositivo. Sin cuenta.',
  'settings.eyebrow': 'En este dispositivo',
  'settings.title': 'Ajustes',
  'settings.lede': 'Una página corta porque hay muy poco que configurar. Nada de esto necesita una cuenta.',
  'settings.theme.heading': 'Tema',
  'settings.theme.body': 'Elige claro u oscuro. Es el mismo ajuste que el botón de la cabecera, así que cualquiera de los dos cambia ambos.',
  'settings.preferences.heading': 'Preferencias',
  'settings.preferences.body': 'Tu preferencia de tema se guarda solo en este dispositivo, en este navegador. No hay cuenta ni perfil.',
  'settings.more.heading': 'Más',

  'notFound.metaTitle': 'Página no encontrada — PiezoSphere Music',
  'notFound.metaDescription': 'Esa página no está aquí. Todo lo que tiene PiezoSphere Music está en la página de inicio.',
  'notFound.eyebrow': 'No encontrada',
  'notFound.title': 'Esa página no está aquí.',
  'notFound.body': 'Puede que el enlace esté desactualizado o que el estado de ánimo esté vacío. Todo lo que tenemos está en la página de inicio.',
  // ---- Bookmark prompt -----------------------------------------------------
  'bookmark.title': "Tennos en tu barra de marcadores",
  'bookmark.body': "Guarda PiezoSphere Music en la barra de marcadores de tu navegador para volver con un clic: pulsa {shortcut} y elige Barra de marcadores.",
  'bookmark.cta': "Entendido",

  // ---- Install prompt ------------------------------------------------------
  'install.regionLabel': "Instalar la aplicación PiezoSphere Music",
  'install.title': "Instalar PiezoSphere Music",
  'install.textAndroid': "Añádela a tu pantalla de inicio para tener acceso a pantalla completa y sin conexión.",
  'install.textIos': "Añade PiezoSphere Music a tu pantalla de inicio para tener acceso a pantalla completa y sin conexión.",
  'install.step1': "Toca el botón Compartir en la barra de herramientas del navegador.",
  'install.step2': "Desplázate hacia abajo y elige Añadir a la pantalla de inicio.",
  'install.step3': "Toca Añadir: PiezoSphere Music se abre como una aplicación.",
  'install.installBtn': "Instalar aplicación",
  'install.notNow': "Ahora no",

};
