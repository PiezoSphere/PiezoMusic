// English source-of-truth dictionary for Phase 1 i18n.
//
// Every string here mirrors the current English UI copy in portal/ pages,
// components and scripts so that routing the existing English root pages through
// these keys keeps the built-tree assertions in tests/pages.test.ts,
// tests/navigation.test.ts and tests/seo.test.ts byte-for-byte green.
//
// Keys are flat namespaced strings. Values are either a `{placeholder}` template
// or a partial CLDR plural map (`one`/`other` for English). Placeholders are
// named and identical across every locale. `titleLocal`, track titles, tags and
// the trust-page prose (credits/privacy/takedown) stay English-only in Phase 1
// (ADR-023) and are therefore not keys here.
//
// To add a key: add it to this file first; every other locale then fails tsc
// until it provides the same key.

export const en = {
  // ---- Base shell / header / footer ---------------------------------------
  'base.skip': 'Skip to content',
  'base.brand': 'PiezoSphere',
  'base.imageAlt': 'The PiezoSphere Music sleeve: a record on a mood-coloured card',
  'base.footer.tagline': 'Free music to put on. No account, no download, no autoplay.',
  'base.footer.linksAria': 'Footer',
  'base.footer.legal':
    '© {year} PiezoSphere Music. Tracks are AI-composed unless a page says otherwise. Playback preferences stay on this device.',

  // ---- Theme toggle --------------------------------------------------------
  'theme.toDark': 'Switch to dark theme',
  'theme.toLight': 'Switch to light theme',
  'theme.switch': 'Switch theme',

  // ---- Language switcher ---------------------------------------------------
  'lang.switchAria': 'Language',
  'lang.switchLabel': 'Language',
  'lang.englishOnlyNotice': 'This page is available in English only.',

  // ---- Common actions / labels --------------------------------------------
  'common.play': 'Play',
  'common.pause': 'Pause',
  'common.open': 'Open',
  'common.aiComposed': 'AI-composed',
  'common.browseAllMusic': 'Browse all music',

  // ---- Counts (shared plural templates) -----------------------------------
  'count.tracks': { one: '{count} track', other: '{count} tracks' },
  'count.trackLabel': { one: 'track', other: 'tracks' },
  'count.songs': { one: '{count} song', other: '{count} songs' },

  // ---- Desktop sidebar -----------------------------------------------------
  'nav.moodsAria': 'Browse moods',
  'nav.allMusic': 'All music',
  'nav.siteLinksAria': 'Site links',
  'nav.browse': 'Browse',
  'nav.settings': 'Settings',

  // ---- Mobile primary tabs -------------------------------------------------
  'tabs.primaryAria': 'Primary',
  'tabs.home': 'Home',
  'tabs.browse': 'Browse',
  'tabs.search': 'Search',
  'tabs.settings': 'Settings',

  // ---- Breadcrumbs ---------------------------------------------------------
  'breadcrumbs.aria': 'Breadcrumb',
  'breadcrumbs.home': 'Home',

  // ---- Links (footer + settings) ------------------------------------------
  'link.credits': 'Credits',
  'link.privacy': 'Privacy',
  'link.takedown': 'Takedown',
  'legal.englishOnlyNotice': 'Legal, credits and takedown pages are available in English only.',

  // ---- Home page -----------------------------------------------------------
  'home.metaTitle': 'PiezoSphere Music — Free Music by Mood, No Login Required',
  'home.metaDescription': {
    one: '{count} free AI-composed track to put on by mood. No account, no download, no autoplay: tap a sleeve and it plays in your browser.',
    other: '{count} free AI-composed tracks to put on by mood. No account, no download, no autoplay: tap a sleeve and it plays in your browser.',
  },
  'home.eyebrow': 'Mood first',
  'home.title': 'Music to put on.',
  'home.lede':
    'Music sorted by how you feel, not by who made it. Tap a sleeve and it plays on this page. Nothing starts on its own.',
  'home.answer':
    'Free, AI-composed instrumental music, sorted by mood. Tap a sleeve and it plays; no account, no download, no autoplay.',
  'home.featuredEyebrow': 'Featured track',
  'home.playSong': 'Play song',
  'home.searchLabel': 'Search songs',
  'home.searchPlaceholder': 'Search songs',
  'home.searchResultsAria': 'Search results',
  'home.searchNoscript': 'Search needs JavaScript. Pick a mood instead.',
  'home.searchEmpty': 'No songs match that. Try a mood instead.',
  'home.searchMoodsAria': 'Moods with songs',
  'home.chipsAria': 'Moods',
  'home.tracksByMood': 'Tracks by mood',
  'home.empty': 'No songs yet. Check back soon.',

  // ---- Mood rail -----------------------------------------------------------
  'rail.all': 'All {mood}',

  // ---- Search runtime copy -------------------------------------------------
  'search.hint.idle': 'Press / to search. Results replace the mood rows.',
  'search.hint.active': 'Esc clears the search.',
  'search.loading': 'Loading songs…',
  'search.failed': "Search didn't load. Check your connection, then try again.",
  'search.empty': 'No songs match that.',
  'search.active': '{position} of {total}: {title}{more}',
  'search.firstOfTotal': 'first {shown} of {total} songs',
  'search.tagged': 'tagged {value}',

  // ---- Browse page ---------------------------------------------------------
  'browse.metaTitle': 'Browse moods — PiezoSphere Music',
  'browse.metaDescription': {
    one: 'All eight PiezoSphere Music moods with their track counts. {count} free track to browse by feeling.',
    other: 'All eight PiezoSphere Music moods with their track counts. {count} free tracks to browse by feeling.',
  },
  'browse.eyebrow': 'All eight moods',
  'browse.title': 'Browse',
  'browse.lede': 'Every mood in one place, with the number of tracks in each. Pick one to see its sleeves.',

  // ---- Mood page -----------------------------------------------------------
  'mood.chip.aria': '{mood} mood',
  'mood.eyebrow': 'Mood',
  'mood.metaTitle': '{mood} music — PiezoSphere Music',
  'mood.metaDescription.empty': 'No {mood} tracks yet. Browse the moods that have songs, or all music.',
  'mood.metaDescription.tracks': {
    one: '{count} free {mood} track. Tap a sleeve and it plays in this page.',
    other: '{count} free {mood} tracks. Tap a sleeve and it plays in this page.',
  },
  'mood.lede.empty': 'One of eight moods. Nothing is filed under {mood} yet.',
  'mood.lede.tracks': {
    one: '{count} track. {mood} is one of eight moods; pick another any time.',
    other: '{count} tracks. {mood} is one of eight moods; pick another any time.',
  },
  'mood.about':
    'Every track here is an AI-composed instrumental. Tap a sleeve to play it in this page; nothing starts on its own and no account is needed.',
  'mood.chipsAria': 'Moods',
  'mood.empty.title': 'No songs in this mood yet.',
  'mood.empty.body': 'Songs land here as the catalog grows. Pick a mood that has songs, or browse all music.',
  'mood.empty.try': 'Try {mood}',

  // ---- Track page / player -------------------------------------------------
  'track.metaTitle': '{title} — PiezoSphere Music',
  'track.metaDescription': '{title}, a {duration}-second {mood} track. Free to play, no account, no autoplay.',
  'track.imageAlt': 'The sleeve for {title}: a record on a {mood} card',
  'track.hint': '{kind}, in {language}.',
  'track.hint.tagged': '{kind}, in {language}. Tagged {tags}.',
  'track.kind.instrumental': 'Instrumental',
  'track.kind.embed': 'Plays in an embedded player',
  'track.aboutHeading': 'About this track',
  'track.related': 'Related',
  'track.seek': 'Seek in {title}',
  'track.fullscreen': 'Fullscreen',
  'track.exitFullscreen': 'Exit fullscreen',
  'track.close': 'Close',
  'track.closeFullscreen': 'Close fullscreen',
  'track.previous': 'Previous track',
  'track.next': 'Next track',
  'track.nowPlaying': 'Now playing',
  'track.nothingPlaying': 'Nothing playing',
  'track.progress': 'Track progress',
  'track.suggested': 'suggested',
  'track.error': "This song didn't load. Check your connection, then tap Play.",
  'sleeve.playsOn': ', plays on {provider}',

  // ---- Embed facade --------------------------------------------------------
  'embed.playAria': 'Play {title} on {provider}',
  'embed.iframeTitle': '{title} player on {provider}',
  'embed.note':
    'Plays on {provider}. The player loads after you tap, and {provider} may set its own cookies once it does.',
  'embed.loading': 'Loading the player…',
  'embed.failed': "This player didn't load. Check your connection, then tap Play.",

  // ---- Reserved ad slot ----------------------------------------------------
  'ad.aria': 'Advertisement',
  'ad.label': 'Ad',
  'ad.reserved': 'Reserved space for advertising',
  'ad.support': 'Buy me a coffee',

  // ---- Settings page -------------------------------------------------------
  'settings.metaTitle': 'Settings — PiezoSphere Music',
  'settings.metaDescription': 'PiezoSphere Music settings: light or dark theme, stored locally on this device only. No account.',
  'settings.eyebrow': 'On this device',
  'settings.title': 'Settings',
  'settings.lede': 'A short page because there is very little to set. Nothing here needs an account.',
  'settings.theme.heading': 'Theme',
  'settings.theme.body': 'Choose light or dark. This is the same setting as the button in the header, so either one changes both.',
  'settings.preferences.heading': 'Preferences',
  'settings.preferences.body':
    'Your theme preference is stored locally on this device only, in this browser. There is no account and no profile.',
  'settings.more.heading': 'More',

  // ---- 404 (English-only page today; kept for completeness) ----------------
  'notFound.metaTitle': 'Page not found — PiezoSphere Music',
  'notFound.metaDescription': 'That page is not here. Everything PiezoSphere Music has is on the home page.',
  'notFound.eyebrow': 'Not found',
  'notFound.title': "That page isn't here.",
  'notFound.body': 'The link may be out of date, or the mood may be empty. Everything we have is on the home page.',

  // ---- Bookmark prompt -----------------------------------------------------
  'bookmark.title': "Keep us on your bookmarks bar",
  'bookmark.body': "Save PiezoSphere Music to your bookmarks bar so it's one click away: press {shortcut} and choose Bookmarks bar.",
  'bookmark.cta': "Got it",

  // ---- Install prompt ------------------------------------------------------
  'install.regionLabel': "Install PiezoSphere Music app",
  'install.title': "Install PiezoSphere Music",
  'install.textAndroid': "Add it to your home screen for full-screen, offline-ready access.",
  'install.textIos': "Add PiezoSphere Music to your home screen for full-screen, offline-ready access.",
  'install.step1': "Tap the Share button in your browser toolbar.",
  'install.step2': "Scroll down and choose Add to Home Screen.",
  'install.step3': "Tap Add — PiezoSphere Music opens like an app.",
  'install.installBtn': "Install app",
  'install.notNow': "Not now",
} as const;

export type MessageKey = keyof typeof en;
export type MessageValue = string | Partial<Record<Intl.LDMLPluralRule, string>>;
export type Messages = { [K in MessageKey]: MessageValue };
