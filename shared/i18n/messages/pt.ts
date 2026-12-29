import type { Messages } from './en.ts';

export const pt: Messages = {
  'base.skip': 'Pular para o conteúdo',
  'base.brand': 'PiezoSphere',
  'base.imageAlt': 'A capa da PiezoSphere Music: um disco sobre um cartão da cor do humor',
  'base.footer.tagline': 'Música grátis para tocar. Sem conta, sem download, sem reprodução automática.',
  'base.footer.linksAria': 'Rodapé',
  'base.footer.legal':
    '© {year} PiezoSphere Music. As faixas são compostas por inteligência artificial a menos que uma página diga o contrário. As preferências de reprodução ficam neste dispositivo.',

  'theme.toDark': 'Mudar para tema escuro',
  'theme.toLight': 'Mudar para tema claro',
  'theme.switch': 'Trocar tema',

  'lang.switchAria': 'Idioma',
  'lang.switchLabel': 'Idioma',
  'lang.englishOnlyNotice': 'Esta página está disponível apenas em inglês.',

  'common.play': 'Tocar',
  'common.pause': 'Pausar',
  'common.open': 'Abrir',
  'common.aiComposed': 'Composta por inteligência artificial',
  'common.browseAllMusic': 'Ver toda a música',

  'count.tracks': { one: '{count} faixa', many: '{count} faixas', other: '{count} faixas' },
  'count.trackLabel': { one: 'faixa', many: 'faixas', other: 'faixas' },
  'count.songs': { one: '{count} música', many: '{count} músicas', other: '{count} músicas' },

  'nav.moodsAria': 'Navegar pelos humores',
  'nav.allMusic': 'Toda a música',
  'nav.siteLinksAria': 'Links do site',
  'nav.browse': 'Navegar',
  'nav.settings': 'Configurações',

  'tabs.primaryAria': 'Principal',
  'tabs.home': 'Início',
  'tabs.browse': 'Navegar',
  'tabs.search': 'Buscar',
  'tabs.settings': 'Configurações',

  'breadcrumbs.aria': 'Trilha de navegação',
  'breadcrumbs.home': 'Início',

  'link.credits': 'Créditos',
  'link.privacy': 'Privacidade',
  'link.takedown': 'Remoção',
  'legal.englishOnlyNotice': 'As páginas legais, de créditos e de remoção estão disponíveis apenas em inglês.',

  'home.metaTitle': 'PiezoSphere Music — música grátis por humor',
  'home.metaDescription': {
    one: '{count} faixa grátis para tocar conforme o seu humor. Sem conta, sem download, sem reprodução automática: toque numa capa e ela toca.',
    many: '{count} faixas grátis para tocar conforme o seu humor. Sem conta, sem download, sem reprodução automática: toque numa capa e ela toca.',
    other:
      '{count} faixas grátis para tocar conforme o seu humor. Sem conta, sem download, sem reprodução automática: toque numa capa e ela toca.',
  },
  'home.eyebrow': 'Humor primeiro',
  'home.title': 'Música para tocar.',
  'home.lede':
    'Música ordenada por como você se sente e não por quem a fez. Toque numa capa e ela toca nesta página. Nada começa sozinho.',
  'home.answer':
    'Música instrumental gratuita composta por inteligência artificial e organizada por humor. Toque numa capa para ouvir; sem conta, sem download e sem reprodução automática.',
  'home.featuredEyebrow': 'Faixa em destaque',
  'home.playSong': 'Tocar música',
  'home.searchLabel': 'Buscar músicas',
  'home.searchPlaceholder': 'Buscar músicas',
  'home.searchResultsAria': 'Resultados da busca',
  'home.searchNoscript': 'A busca precisa de JavaScript. Escolha um humor em vez disso.',
  'home.searchEmpty': 'Nenhuma música corresponde. Tente um humor em vez disso.',
  'home.searchMoodsAria': 'Humores com músicas',
  'home.chipsAria': 'Humores',
  'home.tracksByMood': 'Faixas por humor',
  'home.empty': 'Ainda não há músicas. Volte em breve.',

  'rail.all': 'Tudo {mood}',

  'search.hint.idle': 'Pressione / para buscar. Os resultados substituem as linhas de humores.',
  'search.hint.active': 'Esc limpa a busca.',
  'search.loading': 'Carregando músicas…',
  'search.failed': 'A busca não carregou. Verifique sua conexão e tente novamente.',
  'search.empty': 'Nenhuma música corresponde.',
  'search.active': '{position} de {total}: {title}{more}',
  'search.firstOfTotal': 'primeiras {shown} de {total} músicas',
  'search.tagged': 'etiqueta: {value}',

  'browse.metaTitle': 'Navegar pelos humores — PiezoSphere Music',
  'browse.metaDescription': {
    one: 'Os oito humores da PiezoSphere Music com suas contagens de faixas. {count} faixa grátis para navegar pelo seu humor.',
    many: 'Os oito humores da PiezoSphere Music com suas contagens de faixas. {count} faixas grátis para navegar pelo seu humor.',
    other:
      'Os oito humores da PiezoSphere Music com suas contagens de faixas. {count} faixas grátis para navegar pelo seu humor.',
  },
  'browse.eyebrow': 'Os oito humores',
  'browse.title': 'Navegar',
  'browse.lede': 'Todos os humores num só lugar, com o número de faixas de cada um. Escolha um para ver suas capas.',

  'mood.chip.aria': 'Humor {mood}',
  'mood.eyebrow': 'Humor',
  'mood.metaTitle': 'Música {mood} — PiezoSphere Music',
  'mood.metaDescription.empty': 'Ainda não há faixas {mood}. Navegue pelos humores que têm músicas ou por toda a música.',
  'mood.metaDescription.tracks': {
    one: '{count} faixa {mood} grátis. Toque numa capa e ela toca nesta página.',
    many: '{count} faixas {mood} grátis. Toque numa capa e ela toca nesta página.',
    other: '{count} faixas {mood} grátis. Toque numa capa e ela toca nesta página.',
  },
  'mood.lede.empty': 'Um dos oito humores. Ainda não há nada em {mood}.',
  'mood.lede.tracks': {
    one: '{count} faixa. {mood} é um dos oito humores; escolha outro quando quiser.',
    many: '{count} faixas. {mood} é um dos oito humores; escolha outro quando quiser.',
    other: '{count} faixas. {mood} é um dos oito humores; escolha outro quando quiser.',
  },
  'mood.about':
    'Cada faixa aqui é uma música instrumental composta por inteligência artificial. Toque numa capa para ouvi-la nesta página; nada começa sozinho e não é preciso ter conta.',
  'mood.chipsAria': 'Humores',
  'mood.empty.title': 'Ainda não há músicas neste humor.',
  'mood.empty.body':
    'As músicas aparecerão aqui conforme o catálogo crescer. Escolha um humor com músicas ou navegue por toda a música.',
  'mood.empty.try': 'Experimentar {mood}',

  'track.metaTitle': '{title} — PiezoSphere Music',
  'track.metaDescription':
    '{title}, uma faixa {mood} de {duration} segundos. Grátis para tocar, sem conta, sem reprodução automática.',
  'track.imageAlt': 'A capa de {title}: um disco sobre um cartão {mood}',
  'track.hint': '{kind}, em {language}.',
  'track.hint.tagged': '{kind}, em {language}. Tags: {tags}.',
  'track.kind.instrumental': 'Instrumental',
  'track.kind.embed': 'Toca em um player incorporado',
  'track.aboutHeading': 'Sobre esta faixa',
  'track.related': 'Relacionadas',
  'track.seek': 'Buscar em {title}',
  'track.fullscreen': 'Tela cheia',
  'track.exitFullscreen': 'Sair da tela cheia',
  'track.close': 'Fechar',
  'track.closeFullscreen': 'Fechar tela cheia',
  'track.previous': 'Faixa anterior',
  'track.next': 'Próxima faixa',
  'track.nowPlaying': 'Tocando agora',
  'track.nothingPlaying': 'Nada tocando',
  'track.progress': 'Progresso da faixa',
  'track.suggested': 'sugerida',
  'track.error': 'Esta música não carregou. Verifique sua conexão e pressione Tocar.',
  'sleeve.playsOn': ', toca em {provider}',

  'embed.playAria': 'Tocar {title} em {provider}',
  'embed.iframeTitle': 'Player de {title} em {provider}',
  'embed.note':
    'Toca em {provider}. O player carrega depois que você toca, e {provider} pode definir seus próprios cookies quando isso acontecer.',
  'embed.loading': 'Carregando o player…',
  'embed.failed': 'Este player não carregou. Verifique sua conexão e pressione Tocar.',

  'ad.aria': 'Publicidade',
  'ad.label': 'Anúncio',
  'ad.reserved': 'Espaço reservado para publicidade',
  'ad.support': 'Me pague um café',

  'settings.metaTitle': 'Configurações — PiezoSphere Music',
  'settings.metaDescription': 'Configurações da PiezoSphere Music: tema claro ou escuro, salvo somente neste dispositivo. Sem conta.',
  'settings.eyebrow': 'Neste dispositivo',
  'settings.title': 'Configurações',
  'settings.lede': 'Uma página curta porque há muito pouco para ajustar. Nada aqui precisa de conta.',
  'settings.theme.heading': 'Tema',
  'settings.theme.body':
    'Escolha claro ou escuro. É o mesmo ajuste do botão no cabeçalho, então qualquer um muda ambos.',
  'settings.preferences.heading': 'Preferências',
  'settings.preferences.body':
    'Sua preferência de tema é salva somente neste dispositivo, neste navegador. Não há conta nem perfil.',
  'settings.more.heading': 'Mais',

  'notFound.metaTitle': 'Página não encontrada — PiezoSphere Music',
  'notFound.metaDescription': 'Essa página não está aqui. Tudo o que a PiezoSphere Music tem está na página inicial.',
  'notFound.eyebrow': 'Não encontrada',
  'notFound.title': 'Essa página não está aqui.',
  'notFound.body':
    'O link pode estar desatualizado ou o humor pode estar vazio. Tudo o que temos está na página inicial.',
  // ---- Bookmark prompt -----------------------------------------------------
  'bookmark.title': "Guarde-nos na barra de favoritos",
  'bookmark.body': "Salve PiezoSphere Music na barra de favoritos do seu navegador para voltar com um clique: pressione {shortcut} e escolha Barra de favoritos.",
  'bookmark.cta': "Entendi",

  // ---- Install prompt ------------------------------------------------------
  'install.regionLabel': "Instalar o app PiezoSphere Music",
  'install.title': "Instalar o PiezoSphere Music",
  'install.textAndroid': "Adicione à tela inicial para acesso em tela cheia e pronto para off-line.",
  'install.textIos': "Adicione o PiezoSphere Music à tela inicial para acesso em tela cheia e pronto para off-line.",
  'install.step1': "Toque no botão Compartilhar na barra de ferramentas do navegador.",
  'install.step2': "Role para baixo e escolha Adicionar à Tela de Início.",
  'install.step3': "Toque em Adicionar — o PiezoSphere Music abre como um app.",
  'install.installBtn': "Instalar app",
  'install.notNow': "Agora não",

};
