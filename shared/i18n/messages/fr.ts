import type { Messages } from './en.ts';

export const fr: Messages = {
  'base.skip': 'Aller au contenu',
  'base.brand': 'PiezoSphere',
  'base.imageAlt': "La pochette de PiezoSphere Music : un disque sur une carte de la couleur de l'humeur",
  'base.footer.tagline': 'De la musique gratuite à mettre. Sans compte, sans téléchargement, sans lecture automatique.',
  'base.footer.linksAria': 'Pied de page',
  'base.footer.legal':
    '© {year} PiezoSphere Music. Les pistes sont composées par intelligence artificielle sauf mention contraire sur une page. Les préférences de lecture restent sur cet appareil.',

  'theme.toDark': 'Passer au thème sombre',
  'theme.toLight': 'Passer au thème clair',
  'theme.switch': 'Changer de thème',

  'lang.switchAria': 'Langue',
  'lang.switchLabel': 'Langue',
  'lang.englishOnlyNotice': 'Cette page est disponible en anglais uniquement.',

  'common.play': 'Lire',
  'common.pause': 'Pause',
  'common.open': 'Ouvrir',
  'common.aiComposed': 'Composée par intelligence artificielle',
  'common.browseAllMusic': 'Parcourir toute la musique',

  'count.tracks': { one: '{count} piste', many: '{count} pistes', other: '{count} pistes' },
  'count.trackLabel': { one: 'piste', many: 'pistes', other: 'pistes' },
  'count.songs': { one: '{count} chanson', many: '{count} chansons', other: '{count} chansons' },

  'nav.moodsAria': 'Parcourir les humeurs',
  'nav.allMusic': 'Toute la musique',
  'nav.siteLinksAria': 'Liens du site',
  'nav.browse': 'Parcourir',
  'nav.settings': 'Paramètres',

  'tabs.primaryAria': 'Principale',
  'tabs.home': 'Accueil',
  'tabs.browse': 'Parcourir',
  'tabs.search': 'Rechercher',
  'tabs.settings': 'Paramètres',

  'breadcrumbs.aria': "Fil d'Ariane",
  'breadcrumbs.home': 'Accueil',

  'link.credits': 'Crédits',
  'link.privacy': 'Confidentialité',
  'link.takedown': 'Retrait',
  'legal.englishOnlyNotice': 'Les pages légales, de crédits et de retrait sont disponibles uniquement en anglais.',

  'home.metaTitle': 'PiezoSphere Music — musique gratuite par humeur',
  'home.metaDescription': {
    one: '{count} piste gratuite à mettre selon votre humeur. Sans compte, sans téléchargement, sans lecture automatique : touchez une pochette et elle joue.',
    many: '{count} pistes gratuites à mettre selon votre humeur. Sans compte, sans téléchargement, sans lecture automatique : touchez une pochette et elle joue.',
    other:
      '{count} pistes gratuites à mettre selon votre humeur. Sans compte, sans téléchargement, sans lecture automatique : touchez une pochette et elle joue.',
  },
  'home.eyebrow': "L'humeur d'abord",
  'home.title': 'De la musique à mettre.',
  'home.lede':
    "De la musique triée selon ce que vous ressentez plutôt que selon qui l'a faite. Touchez une pochette et elle joue sur cette page. Rien ne démarre tout seul.",
  'home.answer':
    'De la musique instrumentale gratuite composée par intelligence artificielle et triée par humeur. Touchez une pochette pour l\'écouter ; sans compte, sans téléchargement et sans lecture automatique.',
  'home.featuredEyebrow': 'Piste à la une',
  'home.playSong': 'Lire la chanson',
  'home.searchLabel': 'Rechercher des chansons',
  'home.searchPlaceholder': 'Rechercher des chansons',
  'home.searchResultsAria': 'Résultats de recherche',
  'home.searchNoscript': 'La recherche nécessite JavaScript. Choisissez plutôt une humeur.',
  'home.searchEmpty': 'Aucune chanson ne correspond. Essayez plutôt une humeur.',
  'home.searchMoodsAria': 'Humeurs avec chansons',
  'home.chipsAria': 'Humeurs',
  'home.tracksByMood': 'Pistes par humeur',
  'home.empty': "Aucune chanson pour l'instant. Revenez bientôt.",

  'rail.all': 'Tout {mood}',

  'search.hint.idle': "Appuyez sur / pour rechercher. Les résultats remplacent les rangées d'humeurs.",
  'search.hint.active': 'Échap efface la recherche.',
  'search.loading': 'Chargement des chansons…',
  'search.failed': "La recherche n'a pas chargé. Vérifiez votre connexion, puis réessayez.",
  'search.empty': 'Aucune chanson ne correspond.',
  'search.active': '{position} sur {total} : {title}{more}',
  'search.firstOfTotal': '{shown} premières chansons sur {total}',
  'search.tagged': 'étiquette : {value}',

  'browse.metaTitle': 'Parcourir les humeurs — PiezoSphere Music',
  'browse.metaDescription': {
    one: 'Les huit humeurs de PiezoSphere Music avec leur nombre de pistes. {count} piste gratuite à parcourir selon votre humeur.',
    many: 'Les huit humeurs de PiezoSphere Music avec leur nombre de pistes. {count} pistes gratuites à parcourir selon votre humeur.',
    other:
      'Les huit humeurs de PiezoSphere Music avec leur nombre de pistes. {count} pistes gratuites à parcourir selon votre humeur.',
  },
  'browse.eyebrow': 'Les huit humeurs',
  'browse.title': 'Parcourir',
  'browse.lede': 'Toutes les humeurs au même endroit, avec le nombre de pistes de chacune. Choisissez-en une pour voir ses pochettes.',

  'mood.chip.aria': 'Humeur {mood}',
  'mood.eyebrow': 'Humeur',
  'mood.metaTitle': 'Musique {mood} — PiezoSphere Music',
  'mood.metaDescription.empty':
    "Aucune piste {mood} pour l'instant. Parcourez les humeurs qui ont des chansons, ou toute la musique.",
  'mood.metaDescription.tracks': {
    one: '{count} piste {mood} gratuite. Touchez une pochette et elle joue sur cette page.',
    many: '{count} pistes {mood} gratuites. Touchez une pochette et elle joue sur cette page.',
    other: '{count} pistes {mood} gratuites. Touchez une pochette et elle joue sur cette page.',
  },
  'mood.lede.empty': "Une des huit humeurs. Rien n'est encore rangé sous {mood}.",
  'mood.lede.tracks': {
    one: "{count} piste. {mood} est l'une des huit humeurs ; choisissez-en une autre à tout moment.",
    many: "{count} pistes. {mood} est l'une des huit humeurs ; choisissez-en une autre à tout moment.",
    other: "{count} pistes. {mood} est l'une des huit humeurs ; choisissez-en une autre à tout moment.",
  },
  'mood.about':
    'Chaque piste ici est une musique instrumentale composée par intelligence artificielle. Touchez une pochette pour l\'écouter sur cette page ; rien ne démarre tout seul et aucun compte n\'est nécessaire.',
  'mood.chipsAria': 'Humeurs',
  'mood.empty.title': "Aucune chanson dans cette humeur pour l'instant.",
  'mood.empty.body':
    "Les chansons arriveront ici à mesure que le catalogue grandit. Choisissez une humeur qui a des chansons, ou parcourez toute la musique.",
  'mood.empty.try': 'Essayer {mood}',

  'track.metaTitle': '{title} — PiezoSphere Music',
  'track.metaDescription':
    '{title}, une piste {mood} de {duration} secondes. Gratuite à écouter, sans compte, sans lecture automatique.',
  'track.imageAlt': 'La pochette de {title} : un disque sur une carte {mood}',
  'track.hint': '{kind}, en {language}.',
  'track.hint.tagged': '{kind}, en {language}. Étiquettes : {tags}.',
  'track.kind.instrumental': 'Instrumental',
  'track.kind.embed': 'Se lit dans un lecteur intégré',
  'track.aboutHeading': 'À propos de cette piste',
  'track.related': 'Similaires',
  'track.seek': 'Chercher dans {title}',
  'track.fullscreen': 'Plein écran',
  'track.exitFullscreen': 'Quitter le plein écran',
  'track.close': 'Fermer',
  'track.closeFullscreen': 'Fermer le plein écran',
  'track.previous': 'Piste précédente',
  'track.next': 'Piste suivante',
  'track.nowPlaying': 'En cours de lecture',
  'track.nothingPlaying': 'Aucune lecture',
  'track.progress': 'Progression de la piste',
  'track.suggested': 'suggérée',
  'track.error': "Cette chanson n'a pas chargé. Vérifiez votre connexion, puis appuyez sur Lire.",
  'sleeve.playsOn': ', se lit sur {provider}',

  'embed.playAria': 'Lire {title} sur {provider}',
  'embed.iframeTitle': 'Lecteur de {title} sur {provider}',
  'embed.note':
    'Se lit sur {provider}. Le lecteur se charge après votre appui, et {provider} peut ensuite déposer ses propres cookies.',
  'embed.loading': 'Chargement du lecteur…',
  'embed.failed': "Ce lecteur n'a pas chargé. Vérifiez votre connexion, puis appuyez sur Lire.",

  'ad.aria': 'Publicité',
  'ad.label': 'Pub',
  'ad.reserved': 'Espace réservé à la publicité',
  'ad.support': 'Offrez-moi un café',

  'settings.metaTitle': 'Paramètres — PiezoSphere Music',
  'settings.metaDescription': 'Paramètres de PiezoSphere Music : thème clair ou sombre, stocké uniquement sur cet appareil. Sans compte.',
  'settings.eyebrow': 'Sur cet appareil',
  'settings.title': 'Paramètres',
  'settings.lede': 'Une page courte car il y a très peu à régler. Rien ici ne nécessite de compte.',
  'settings.theme.heading': 'Thème',
  'settings.theme.body':
    "Choisissez clair ou sombre. C'est le même réglage que le bouton de l'en-tête, donc l'un ou l'autre change les deux.",
  'settings.preferences.heading': 'Préférences',
  'settings.preferences.body':
    'Votre préférence de thème est stockée uniquement sur cet appareil, dans ce navigateur. Pas de compte ni de profil.',
  'settings.more.heading': 'Plus',

  'notFound.metaTitle': 'Page introuvable — PiezoSphere Music',
  'notFound.metaDescription': "Cette page n'est pas ici. Tout ce que propose PiezoSphere Music est sur la page d'accueil.",
  'notFound.eyebrow': 'Introuvable',
  'notFound.title': "Cette page n'est pas ici.",
  'notFound.body':
    "Le lien est peut-être obsolète, ou l'humeur est vide. Tout ce que nous avons est sur la page d'accueil.",
  // ---- Bookmark prompt -----------------------------------------------------
  'bookmark.title': "Gardez-nous dans votre barre de favoris",
  'bookmark.body': "Enregistrez PiezoSphere Music dans la barre de favoris de votre navigateur pour revenir en un clic : appuyez sur {shortcut} puis choisissez Barre de favoris.",
  'bookmark.cta': "Compris",

  // ---- Install prompt ------------------------------------------------------
  'install.regionLabel': "Installer l’application PiezoSphere Music",
  'install.title': "Installer PiezoSphere Music",
  'install.textAndroid': "Ajoutez-la à votre écran d’accueil pour un accès plein écran et prêt hors connexion.",
  'install.textIos': "Ajoutez PiezoSphere Music à votre écran d’accueil pour un accès plein écran et prêt hors connexion.",
  'install.step1': "Touchez le bouton Partager dans la barre d’outils du navigateur.",
  'install.step2': "Faites défiler vers le bas et choisissez Ajouter à l’écran d’accueil.",
  'install.step3': "Touchez Ajouter — PiezoSphere Music s’ouvre comme une application.",
  'install.installBtn': "Installer l’application",
  'install.notNow': "Pas maintenant",

};
