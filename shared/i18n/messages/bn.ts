import type { Messages } from './en.ts';

export const bn: Messages = {
  'base.skip': 'মূল বিষয়বস্তুতে যান',
  'base.brand': 'PiezoSphere',
  'base.imageAlt': 'PiezoSphere Music-এর স্লিভ: মুড রঙের কার্ডে একটি রেকর্ড',
  'base.footer.tagline': 'চালানোর জন্য বিনামূল্যের সংগীত। কোনো অ্যাকাউন্ট নেই, ডাউনলোড নেই, অটোপ্লে নেই।',
  'base.footer.linksAria': 'ফুটার',
  'base.footer.legal':
    '© {year} PiezoSphere Music। কোনো পৃষ্ঠায় ভিন্নভাবে না বলা থাকলে ট্র্যাকগুলো AI দিয়ে তৈরি। প্লেব্যাক পছন্দ শুধু এই ডিভাইসেই থাকে।',

  'theme.toDark': 'গাঢ় থিমে যান',
  'theme.toLight': 'হালকা থিমে যান',
  'theme.switch': 'থিম বদলান',

  'lang.switchAria': 'ভাষা',
  'lang.switchLabel': 'ভাষা',
  'lang.englishOnlyNotice': 'এই পৃষ্ঠাটি শুধু ইংরেজিতে পাওয়া যায়।',

  'common.play': 'চালান',
  'common.pause': 'বিরতি',
  'common.open': 'খুলুন',
  'common.aiComposed': 'AI দিয়ে তৈরি',
  'common.browseAllMusic': 'সব সংগীত দেখুন',

  'count.tracks': { one: '{count} ট্র্যাক', other: '{count} ট্র্যাক' },
  'count.trackLabel': { one: 'ট্র্যাক', other: 'ট্র্যাক' },
  'count.songs': { one: '{count} গান', other: '{count} গান' },

  'nav.moodsAria': 'মুড ব্রাউজ করুন',
  'nav.allMusic': 'সব সংগীত',
  'nav.siteLinksAria': 'সাইটের লিংক',
  'nav.browse': 'ব্রাউজ',
  'nav.settings': 'সেটিংস',

  'tabs.primaryAria': 'প্রধান',
  'tabs.home': 'হোম',
  'tabs.browse': 'ব্রাউজ',
  'tabs.search': 'খুঁজুন',
  'tabs.settings': 'সেটিংস',

  'breadcrumbs.aria': 'ব্রেডক্রাম্ব',
  'breadcrumbs.home': 'হোম',

  'link.credits': 'ক্রেডিট',
  'link.privacy': 'গোপনীয়তা',
  'link.takedown': 'টেকডাউন',
  'legal.englishOnlyNotice': 'আইনি, কৃতিত্ব এবং টেকডাউন পৃষ্ঠাগুলি শুধু ইংরেজিতে পাওয়া যায়।',

  'home.metaTitle': 'PiezoSphere Music — মুড অনুযায়ী বিনামূল্যের সংগীত',
  'home.metaDescription': {
    one: '{count} বিনামূল্যের ট্র্যাক, মুড অনুযায়ী চালানোর জন্য। কোনো অ্যাকাউন্ট নেই, ডাউনলোড নেই, অটোপ্লে নেই: স্লিভে ট্যাপ করুন এবং এটি চলবে।',
    other:
      '{count} বিনামূল্যের ট্র্যাক, মুড অনুযায়ী চালানোর জন্য। কোনো অ্যাকাউন্ট নেই, ডাউনলোড নেই, অটোপ্লে নেই: স্লিভে ট্যাপ করুন এবং এটি চলবে।',
  },
  'home.eyebrow': 'আগে মুড',
  'home.title': 'চালানোর জন্য সংগীত।',
  'home.lede':
    'সংগীত আপনার অনুভূতি অনুযায়ী সাজানো, কে বানিয়েছে তা দিয়ে নয়। স্লিভে ট্যাপ করুন এবং এটি এই পৃষ্ঠাতেই চলবে। কিছুই নিজে নিজে শুরু হয় না।',
  'home.answer':
    'বিনামূল্যে AI দিয়ে তৈরি যন্ত্রসংগীত, মুড অনুযায়ী সাজানো। স্লিভে ট্যাপ করুন এবং এটি বাজবে; কোনো অ্যাকাউন্ট নেই, ডাউনলোড নেই, অটোপ্লে নেই।',
  'home.featuredEyebrow': 'নির্বাচিত ট্র্যাক',
  'home.playSong': 'গান চালান',
  'home.searchLabel': 'গান খুঁজুন',
  'home.searchPlaceholder': 'গান খুঁজুন',
  'home.searchResultsAria': 'অনুসন্ধানের ফলাফল',
  'home.searchNoscript': 'অনুসন্ধানের জন্য JavaScript দরকার। বরং একটি মুড বেছে নিন।',
  'home.searchEmpty': 'এর সঙ্গে মেলে এমন কোনো গান নেই। বরং একটি মুড চেষ্টা করুন।',
  'home.searchMoodsAria': 'যে মুডগুলোতে গান আছে',
  'home.chipsAria': 'মুড',
  'home.tracksByMood': 'মুড অনুযায়ী ট্র্যাক',
  'home.empty': 'এখনো কোনো গান নেই। শিগগিরই আবার দেখুন।',

  'rail.all': 'সব {mood}',

  'search.hint.idle': 'খুঁজতে / চাপুন। ফলাফল মুডের সারিগুলোকে প্রতিস্থাপন করবে।',
  'search.hint.active': 'Esc চাপলে অনুসন্ধান মুছে যায়।',
  'search.loading': 'গান লোড হচ্ছে…',
  'search.failed': 'অনুসন্ধান লোড হয়নি। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
  'search.empty': 'এর সঙ্গে মেলে এমন কোনো গান নেই।',
  'search.active': '{total}-এর মধ্যে {position}: {title}{more}',
  'search.firstOfTotal': '{total}-এর মধ্যে প্রথম {shown} গান',
  'search.tagged': 'ট্যাগ: {value}',

  'browse.metaTitle': 'মুড ব্রাউজ করুন — PiezoSphere Music',
  'browse.metaDescription': {
    one: 'PiezoSphere Music-এর আটটি মুড ও প্রতিটির ট্র্যাক সংখ্যা। অনুভূতি অনুযায়ী ব্রাউজ করতে {count} বিনামূল্যের ট্র্যাক।',
    other:
      'PiezoSphere Music-এর আটটি মুড ও প্রতিটির ট্র্যাক সংখ্যা। অনুভূতি অনুযায়ী ব্রাউজ করতে {count} বিনামূল্যের ট্র্যাক।',
  },
  'browse.eyebrow': 'আটটি মুড',
  'browse.title': 'ব্রাউজ',
  'browse.lede': 'সব মুড এক জায়গায়, প্রতিটির ট্র্যাক সংখ্যাসহ। স্লিভ দেখতে একটি বেছে নিন।',

  'mood.chip.aria': '{mood} মুড',
  'mood.eyebrow': 'মুড',
  'mood.metaTitle': '{mood} সংগীত — PiezoSphere Music',
  'mood.metaDescription.empty': 'এখনো {mood} ট্র্যাক নেই। যে মুডগুলোতে গান আছে সেগুলো ব্রাউজ করুন, বা সব সংগীত দেখুন।',
  'mood.metaDescription.tracks': {
    one: '{count} বিনামূল্যের {mood} ট্র্যাক। স্লিভে ট্যাপ করুন এবং এটি এই পৃষ্ঠাতেই চলবে।',
    other: '{count} বিনামূল্যের {mood} ট্র্যাক। স্লিভে ট্যাপ করুন এবং এটি এই পৃষ্ঠাতেই চলবে।',
  },
  'mood.lede.empty': 'আটটি মুডের একটি। {mood}-এর নিচে এখনো কিছু নেই।',
  'mood.lede.tracks': {
    one: '{count} ট্র্যাক। {mood} আটটি মুডের একটি; যেকোনো সময় অন্য একটি বেছে নিন।',
    other: '{count} ট্র্যাক। {mood} আটটি মুডের একটি; যেকোনো সময় অন্য একটি বেছে নিন।',
  },
  'mood.about':
    'এখানকার প্রতিটি ট্র্যাক AI দিয়ে তৈরি যন্ত্রসংগীত। এটি এই পৃষ্ঠাতে বাজাতে স্লিভে ট্যাপ করুন; কিছুই নিজে নিজে শুরু হয় না এবং কোনো অ্যাকাউন্টের দরকার নেই।',
  'mood.chipsAria': 'মুড',
  'mood.empty.title': 'এই মুডে এখনো কোনো গান নেই।',
  'mood.empty.body': 'ক্যাটালগ বাড়ার সঙ্গে গান এখানে আসবে। গান আছে এমন একটি মুড বেছে নিন, বা সব সংগীত ব্রাউজ করুন।',
  'mood.empty.try': '{mood} চেষ্টা করুন',

  'track.metaTitle': '{title} — PiezoSphere Music',
  'track.metaDescription': '{title}, {duration} সেকেন্ডের একটি {mood} ট্র্যাক। বিনামূল্যে চালান, কোনো অ্যাকাউন্ট নেই, অটোপ্লে নেই।',
  'track.imageAlt': '{title}-এর স্লিভ: {mood} কার্ডে একটি রেকর্ড',
  'track.hint': '{kind}, {language}-এ।',
  'track.hint.tagged': '{kind}, {language}-এ। ট্যাগ {tags}।',
  'track.kind.instrumental': 'বাদ্যযন্ত্র',
  'track.kind.embed': 'এমবেডেড প্লেয়ারে চলে',
  'track.aboutHeading': 'এই ট্র্যাক সম্পর্কে',
  'track.related': 'সম্পর্কিত',
  'track.seek': '{title}-এ এগিয়ে-পিছিয়ে যান',
  'track.fullscreen': 'ফুল স্ক্রিন',
  'track.exitFullscreen': 'ফুল স্ক্রিন থেকে বেরোন',
  'track.close': 'বন্ধ করুন',
  'track.closeFullscreen': 'ফুল স্ক্রিন বন্ধ করুন',
  'track.previous': 'আগের ট্র্যাক',
  'track.next': 'পরের ট্র্যাক',
  'track.nowPlaying': 'এখন চলছে',
  'track.nothingPlaying': 'কিছুই চলছে না',
  'track.progress': 'ট্র্যাকের অগ্রগতি',
  'track.suggested': 'প্রস্তাবিত',
  'track.error': 'এই গান লোড হয়নি। সংযোগ পরীক্ষা করে চালান চাপুন।',
  'sleeve.playsOn': ', {provider}-এ চলে',

  'embed.playAria': '{provider}-এ {title} চালান',
  'embed.iframeTitle': '{provider}-এ {title} প্লেয়ার',
  'embed.note':
    '{provider}-এ চলে। ট্যাপ করার পর প্লেয়ার লোড হয়, এবং তখন {provider} নিজের কুকি সেট করতে পারে।',
  'embed.loading': 'প্লেয়ার লোড হচ্ছে…',
  'embed.failed': 'এই প্লেয়ার লোড হয়নি। সংযোগ পরীক্ষা করে চালান চাপুন।',

  'ad.aria': 'বিজ্ঞাপন',
  'ad.label': 'বিজ্ঞাপন',
  'ad.reserved': 'বিজ্ঞাপনের জন্য সংরক্ষিত জায়গা',
  'ad.support': 'আমাকে এক কাপ কফি খাওয়ান',

  'settings.metaTitle': 'সেটিংস — PiezoSphere Music',
  'settings.metaDescription': 'PiezoSphere Music সেটিংস: হালকা বা গাঢ় থিম, শুধু এই ডিভাইসে সংরক্ষিত। কোনো অ্যাকাউন্ট নেই।',
  'settings.eyebrow': 'এই ডিভাইসে',
  'settings.title': 'সেটিংস',
  'settings.lede': 'পৃষ্ঠাটি ছোট, কারণ সেট করার কিছুই খুব কম আছে। এখানে কিছুরই অ্যাকাউন্ট দরকার নেই।',
  'settings.theme.heading': 'থিম',
  'settings.theme.body': 'হালকা বা গাঢ় বেছে নিন। এটি হেডারের বোতামের মতোই একই সেটিং, তাই যেকোনো একটি দুটোকেই বদলায়।',
  'settings.preferences.heading': 'পছন্দসমূহ',
  'settings.preferences.body': 'আপনার থিম পছন্দ শুধু এই ডিভাইসের এই ব্রাউজারে সংরক্ষিত থাকে। কোনো অ্যাকাউন্ট বা প্রোফাইল নেই।',
  'settings.more.heading': 'আরও',

  'notFound.metaTitle': 'পৃষ্ঠা পাওয়া যায়নি — PiezoSphere Music',
  'notFound.metaDescription': 'এই পৃষ্ঠা এখানে নেই। PiezoSphere Music-এর সবকিছু হোম পৃষ্ঠায় আছে।',
  'notFound.eyebrow': 'পাওয়া যায়নি',
  'notFound.title': 'এই পৃষ্ঠা এখানে নেই।',
  'notFound.body': 'লিংকটি পুরোনো হতে পারে, বা মুডটি খালি হতে পারে। আমাদের যা কিছু আছে সব হোম পৃষ্ঠায়।',
  // ---- Bookmark prompt -----------------------------------------------------
  'bookmark.title': "আমাদের বুকমার্ক বারে রাখুন",
  'bookmark.body': "PiezoSphere Music আপনার ব্রাউজারের বুকমার্ক বারে সেভ করুন যেন পরের বার এক ক্লিকেই ফিরে আসতে পারেন: {shortcut} চাপুন এবং Bookmarks bar বেছে নিন।",
  'bookmark.cta': "বুঝেছি",

  // ---- Install prompt ------------------------------------------------------
  'install.regionLabel': "PiezoSphere Music অ্যাপ ইনস্টল করুন",
  'install.title': "PiezoSphere Music ইনস্টল করুন",
  'install.textAndroid': "পূর্ণ পর্দা ও অফলাইন-প্রস্তুত ব্যবহারের জন্য হোম স্ক্রিনে যোগ করুন।",
  'install.textIos': "পূর্ণ পর্দা ও অফলাইন-প্রস্তুত ব্যবহারের জন্য PiezoSphere Music হোম স্ক্রিনে যোগ করুন।",
  'install.step1': "ব্রাউজার টুলবারে Share বোতামে চাপ দিন।",
  'install.step2': "নিচে স্ক্রল করে Add to Home Screen বেছে নিন।",
  'install.step3': "Add চাপুন — PiezoSphere Music অ্যাপের মতো খুলবে।",
  'install.installBtn': "অ্যাপ ইনস্টল করুন",
  'install.notNow': "এখন নয়",

};
