import type { Messages } from './en.ts';

export const hi: Messages = {
  'base.skip': 'सामग्री पर जाएं',
  'base.brand': 'PiezoSphere',
  'base.imageAlt': 'PiezoSphere Music का स्लीव: मूड रंग के कार्ड पर एक रिकॉर्ड',
  'base.footer.tagline': 'चलाने के लिए मुफ़्त संगीत। कोई खाता नहीं, कोई डाउनलोड नहीं, कोई ऑटोप्ले नहीं।',
  'base.footer.linksAria': 'फ़ुटर',
  'base.footer.legal':
    '© {year} PiezoSphere Music। जब तक किसी पेज पर अलग न कहा जाए, ट्रैक AI से बने हैं। प्लेबैक प्राथमिकताएं इसी डिवाइस पर रहती हैं।',

  'theme.toDark': 'गहरे थीम पर जाएं',
  'theme.toLight': 'हल्के थीम पर जाएं',
  'theme.switch': 'थीम बदलें',

  'lang.switchAria': 'भाषा',
  'lang.switchLabel': 'भाषा',
  'lang.englishOnlyNotice': 'यह पेज केवल अंग्रेज़ी में उपलब्ध है।',

  'common.play': 'चलाएं',
  'common.pause': 'रोकें',
  'common.open': 'खोलें',
  'common.aiComposed': 'AI द्वारा बनाया गया',
  'common.browseAllMusic': 'सभी संगीत ब्राउज़ करें',

  'count.tracks': { one: '{count} ट्रैक', other: '{count} ट्रैक' },
  'count.trackLabel': { one: 'ट्रैक', other: 'ट्रैक' },
  'count.songs': { one: '{count} गाना', other: '{count} गाने' },

  'nav.moodsAria': 'मूड ब्राउज़ करें',
  'nav.allMusic': 'सभी संगीत',
  'nav.siteLinksAria': 'साइट लिंक',
  'nav.browse': 'ब्राउज़',
  'nav.settings': 'सेटिंग्स',

  'tabs.primaryAria': 'मुख्य',
  'tabs.home': 'होम',
  'tabs.browse': 'ब्राउज़',
  'tabs.search': 'खोजें',
  'tabs.settings': 'सेटिंग्स',

  'breadcrumbs.aria': 'ब्रेडक्रम्ब',
  'breadcrumbs.home': 'होम',

  'link.credits': 'क्रेडिट',
  'link.privacy': 'गोपनीयता',
  'link.takedown': 'टेकडाउन',
  'legal.englishOnlyNotice': 'कानूनी, श्रेय और टेकडाउन पेज केवल अंग्रेज़ी में उपलब्ध हैं।',

  'home.metaTitle': 'PiezoSphere Music — मूड के अनुसार मुफ़्त संगीत',
  'home.metaDescription': {
    one: '{count} मुफ़्त ट्रैक, मूड के अनुसार चलाने के लिए। कोई खाता नहीं, कोई डाउनलोड नहीं, कोई ऑटोप्ले नहीं: स्लीव पर टैप करें और यह चल पड़ेगा।',
    other:
      '{count} मुफ़्त ट्रैक, मूड के अनुसार चलाने के लिए। कोई खाता नहीं, कोई डाउनलोड नहीं, कोई ऑटोप्ले नहीं: स्लीव पर टैप करें और यह चल पड़ेगा।',
  },
  'home.eyebrow': 'पहले मूड',
  'home.title': 'चलाने के लिए संगीत।',
  'home.lede':
    'संगीत आपकी भावना के अनुसार क्रमबद्ध, न कि इस आधार पर कि किसने बनाया। स्लीव पर टैप करें और यह इसी पेज पर चलेगा। कुछ भी अपने आप शुरू नहीं होता।',
  'home.answer':
    'मुफ़्त, AI द्वारा बनाया गया वाद्य संगीत, मूड के अनुसार क्रमबद्ध। स्लीव पर टैप करें और यह चलता है; कोई खाता नहीं, कोई डाउनलोड नहीं, कोई ऑटोप्ले नहीं।',
  'home.featuredEyebrow': 'चुनिंदा ट्रैक',
  'home.playSong': 'गाना चलाएं',
  'home.searchLabel': 'गाने खोजें',
  'home.searchPlaceholder': 'गाने खोजें',
  'home.searchResultsAria': 'खोज परिणाम',
  'home.searchNoscript': 'खोज के लिए JavaScript चाहिए। इसके बजाय कोई मूड चुनें।',
  'home.searchEmpty': 'उससे मेल खाता कोई गाना नहीं। इसके बजाय कोई मूड आज़माएं।',
  'home.searchMoodsAria': 'उन मूड्स के नाम जिनमें गाने हैं',
  'home.chipsAria': 'मूड',
  'home.tracksByMood': 'मूड के अनुसार ट्रैक',
  'home.empty': 'अभी कोई गाना नहीं है। जल्द वापस देखें।',

  'rail.all': 'सभी {mood}',

  'search.hint.idle': 'खोजने के लिए / दबाएं। परिणाम मूड पंक्तियों की जगह लेंगे।',
  'search.hint.active': 'Esc दबाने से खोज साफ़ होती है।',
  'search.loading': 'गाने लोड हो रहे हैं…',
  'search.failed': 'खोज लोड नहीं हुई। अपना कनेक्शन जांचें, फिर कोशिश करें।',
  'search.empty': 'उससे मेल खाता कोई गाना नहीं।',
  'search.active': '{total} में से {position}: {title}{more}',
  'search.firstOfTotal': 'पहले {shown} गाने, कुल {total} गानों में से',
  'search.tagged': 'टैग: {value}',

  'browse.metaTitle': 'मूड ब्राउज़ करें — PiezoSphere Music',
  'browse.metaDescription': {
    one: 'PiezoSphere Music के आठों मूड और उनकी ट्रैक गिनती। भावना से ब्राउज़ करने के लिए {count} मुफ़्त ट्रैक।',
    other:
      'PiezoSphere Music के आठों मूड और उनकी ट्रैक गिनती। भावना से ब्राउज़ करने के लिए {count} मुफ़्त ट्रैक।',
  },
  'browse.eyebrow': 'आठों मूड',
  'browse.title': 'ब्राउज़',
  'browse.lede': 'हर मूड एक ही जगह, हर एक के ट्रैक की संख्या के साथ। स्लीव देखने के लिए कोई एक चुनें।',

  'mood.chip.aria': '{mood} मूड',
  'mood.eyebrow': 'मूड',
  'mood.metaTitle': '{mood} संगीत — PiezoSphere Music',
  'mood.metaDescription.empty': 'अभी {mood} ट्रैक नहीं हैं। उन मूड्स को ब्राउज़ करें जिनमें गाने हैं, या सभी संगीत देखें।',
  'mood.metaDescription.tracks': {
    one: '{count} मुफ़्त {mood} ट्रैक। स्लीव पर टैप करें और यह इसी पेज पर चलेगा।',
    other: '{count} मुफ़्त {mood} ट्रैक। स्लीव पर टैप करें और यह इसी पेज पर चलेगा।',
  },
  'mood.lede.empty': 'आठ मूड्स में से एक। {mood} के अंतर्गत अभी कुछ नहीं रखा गया है।',
  'mood.lede.tracks': {
    one: '{count} ट्रैक। {mood} आठ मूड्स में से एक है; कभी भी दूसरा चुनें।',
    other: '{count} ट्रैक। {mood} आठ मूड्स में से एक है; कभी भी दूसरा चुनें।',
  },
  'mood.about':
    'यहाँ हर ट्रैक AI द्वारा बनाया गया वाद्य संगीत है। इसे इसी पेज पर चलाने के लिए स्लीव पर टैप करें; कुछ भी अपने आप शुरू नहीं होता और किसी खाते की ज़रूरत नहीं है।',
  'mood.chipsAria': 'मूड',
  'mood.empty.title': 'इस मूड में अभी कोई गाना नहीं है।',
  'mood.empty.body': 'कैटलॉग बढ़ने के साथ गाने यहां आएंगे। कोई ऐसा मूड चुनें जिसमें गाने हों, या सभी संगीत ब्राउज़ करें।',
  'mood.empty.try': '{mood} आज़माएं',

  'track.metaTitle': '{title} — PiezoSphere Music',
  'track.metaDescription': '{title}, {duration} सेकंड का {mood} ट्रैक। मुफ़्त चलाएं, कोई खाता नहीं, कोई ऑटोप्ले नहीं।',
  'track.imageAlt': '{title} का स्लीव: {mood} कार्ड पर एक रिकॉर्ड',
  'track.hint': '{kind}, {language} में।',
  'track.hint.tagged': '{kind}, {language} में। टैग {tags}।',
  'track.kind.instrumental': 'वाद्य संगीत',
  'track.kind.embed': 'एम्बेडेड प्लेयर में चलता है',
  'track.aboutHeading': 'इस ट्रैक के बारे में',
  'track.related': 'संबंधित',
  'track.seek': '{title} में आगे-पीछे जाएं',
  'track.fullscreen': 'पूर्ण स्क्रीन',
  'track.exitFullscreen': 'पूर्ण स्क्रीन से बाहर',
  'track.close': 'बंद करें',
  'track.closeFullscreen': 'पूर्ण स्क्रीन बंद करें',
  'track.previous': 'पिछला ट्रैक',
  'track.next': 'अगला ट्रैक',
  'track.nowPlaying': 'अभी चल रहा है',
  'track.nothingPlaying': 'कुछ नहीं चल रहा',
  'track.progress': 'ट्रैक की प्रगति',
  'track.suggested': 'सुझाया गया',
  'track.error': 'यह गाना लोड नहीं हुआ। अपना कनेक्शन जांचें, फिर चलाएं।',
  'sleeve.playsOn': ', {provider} पर चलता है',

  'embed.playAria': '{title} को {provider} पर चलाएं',
  'embed.iframeTitle': '{provider} पर {title} प्लेयर',
  'embed.note':
    '{provider} पर चलता है। प्लेयर आपके टैप करने के बाद लोड होता है, और तब {provider} अपनी कुकीज़ सेट कर सकता है।',
  'embed.loading': 'प्लेयर लोड हो रहा है…',
  'embed.failed': 'यह प्लेयर लोड नहीं हुआ। अपना कनेक्शन जांचें, फिर चलाएं।',

  'ad.aria': 'विज्ञापन',
  'ad.label': 'विज्ञापन',
  'ad.reserved': 'विज्ञापन के लिए आरक्षित जगह',
  'ad.support': 'मुझे एक कॉफ़ी पिलाएँ',

  'settings.metaTitle': 'सेटिंग्स — PiezoSphere Music',
  'settings.metaDescription': 'PiezoSphere Music सेटिंग्स: हल्का या गहरा थीम, केवल इसी डिवाइस पर सहेजा गया। कोई खाता नहीं।',
  'settings.eyebrow': 'इस डिवाइस पर',
  'settings.title': 'सेटिंग्स',
  'settings.lede': 'पेज छोटा है क्योंकि सेट करने को बहुत कम है। यहां किसी चीज़ के लिए खाता नहीं चाहिए।',
  'settings.theme.heading': 'थीम',
  'settings.theme.body': 'हल्का या गहरा चुनें। यह हेडर के बटन वाली ही सेटिंग है, इसलिए इनमें से कोई भी दोनों को बदल देता है।',
  'settings.preferences.heading': 'प्राथमिकताएं',
  'settings.preferences.body': 'आपकी थीम प्राथमिकता केवल इसी डिवाइस के इसी ब्राउज़र में सहेजी जाती है। कोई खाता नहीं और कोई प्रोफ़ाइल नहीं।',
  'settings.more.heading': 'अधिक',

  'notFound.metaTitle': 'पेज नहीं मिला — PiezoSphere Music',
  'notFound.metaDescription': 'यह पेज यहां नहीं है। PiezoSphere Music का सब कुछ होम पेज पर है।',
  'notFound.eyebrow': 'नहीं मिला',
  'notFound.title': 'यह पेज यहां नहीं है।',
  'notFound.body': 'लिंक पुराना हो सकता है, या मूड खाली हो सकता है। हमारे पास जो कुछ है, वह सब होम पेज पर है।',
  // ---- Bookmark prompt -----------------------------------------------------
  'bookmark.title': "हमें बुकमार्क बार में रखें",
  'bookmark.body': "PiezoSphere Music को अपने ब्राउज़र के बुकमार्क बार में सहेजें ताकि अगली बार एक क्लिक में खुले: {shortcut} दबाएँ और Bookmarks bar चुनें।",
  'bookmark.cta': "समझ गया",

  // ---- Install prompt ------------------------------------------------------
  'install.regionLabel': "PiezoSphere Music ऐप इंस्टॉल करें",
  'install.title': "PiezoSphere Music इंस्टॉल करें",
  'install.textAndroid': "होम स्क्रीन पर जोड़ें — पूरी स्क्रीन और ऑफ़लाइन-तैयार पहुँच के लिए।",
  'install.textIos': "PiezoSphere Music को होम स्क्रीन पर जोड़ें — पूरी स्क्रीन और ऑफ़लाइन-तैयार पहुँच के लिए।",
  'install.step1': "ब्राउज़र टूलबार में Share बटन दबाएँ।",
  'install.step2': "नीचे स्क्रॉल करके Add to Home Screen चुनें।",
  'install.step3': "Add दबाएँ — PiezoSphere Music ऐप की तरह खुलेगा।",
  'install.installBtn': "ऐप इंस्टॉल करें",
  'install.notNow': "अभी नहीं",

};
