import { SITE_LOCALE } from "../utils/site-locale";

export const [game, hook, play, journal, recap, games, portfolio, explore] = {
	"zh-CN": ["守望", "看一眼未来，再决定把什么留到明天", "网页试玩", "开发日志", "开发复盘", "更多游戏", "作品与联系", "我的作品"],
	"zh-Hant": ["守望", "看一眼未來，再決定把什麼留到明天", "網頁試玩", "開發日誌", "開發回顧", "更多遊戲", "作品與聯絡", "我的作品"],
	en: ["Watchkeeper", "Glimpse the future, then choose what to keep for tomorrow.", "Play online", "Devlog", "Postmortem", "More games", "Work & contact", "My projects"],
	ja: ["Watchkeeper", "未来をのぞいて、明日に何を残すか決めよう。", "ブラウザで遊ぶ", "開発日誌", "振り返り", "他のゲーム", "作品と連絡先", "私の作品"],
	fr: ["Watchkeeper", "Entrevois le futur et choisis ce que tu garderas pour demain.", "Jouer en ligne", "Journal de création", "Bilan", "Autres jeux", "Projets et contact", "Mes projets"],
	ko: ["Watchkeeper", "미래를 엿보고 내일을 위해 무엇을 남길지 정해 보세요.", "웹에서 플레이", "개발 일지", "회고", "다른 게임", "작품과 연락처", "내 작품"],
	es: ["Watchkeeper", "Mira el futuro y decide qué guardar para mañana.", "Jugar en línea", "Diario de desarrollo", "Retrospectiva", "Más juegos", "Proyectos y contacto", "Mis proyectos"],
	de: ["Watchkeeper", "Blick in die Zukunft und entscheide, was du für morgen bewahrst.", "Online spielen", "Entwicklertagebuch", "Rückblick", "Mehr Spiele", "Projekte & Kontakt", "Meine Projekte"],
	"pt-BR": ["Watchkeeper", "Veja o futuro e escolha o que guardar para amanhã.", "Jogar no navegador", "Diário de criação", "Retrospectiva", "Mais jogos", "Projetos e contato", "Meus projetos"],
}[SITE_LOCALE];

export const [latest, pinned, pagination, pageLabel, previous, next, footer, directories] = {
	"zh-CN": ["最新文章", "置顶", "文章分页", "第 {n} 页", "上一页", "下一页", "页脚", "博客圈与目录"],
	"zh-Hant": ["最新文章", "置頂", "文章分頁", "第 {n} 頁", "上一頁", "下一頁", "頁尾", "部落格圈與目錄"],
	en: ["Latest posts", "Pinned", "Post pages", "Page {n}", "Previous page", "Next page", "Footer", "Blog networks & directories"],
	ja: ["新着記事", "固定", "記事のページ", "{n} ページ", "前のページ", "次のページ", "フッター", "ブログの輪とリンク集"],
	fr: ["Derniers articles", "Épinglé", "Pages des articles", "Page {n}", "Page précédente", "Page suivante", "Pied de page", "Réseaux et annuaires de blogs"],
	ko: ["최신 글", "고정", "글 목록 페이지", "{n} 페이지", "이전 페이지", "다음 페이지", "바닥글", "블로그 네트워크 및 디렉터리"],
	es: ["Últimas entradas", "Fijada", "Páginas de entradas", "Página {n}", "Página anterior", "Página siguiente", "Pie de página", "Redes y directorios de blogs"],
	de: ["Neueste Beiträge", "Angeheftet", "Beitragsseiten", "Seite {n}", "Vorherige Seite", "Nächste Seite", "Fußzeile", "Blognetzwerke und Verzeichnisse"],
	"pt-BR": ["Artigos recentes", "Fixado", "Páginas de artigos", "Página {n}", "Página anterior", "Próxima página", "Rodapé", "Redes e diretórios de blogs"],
}[SITE_LOCALE];
