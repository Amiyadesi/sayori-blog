import type { SiteLocale } from "../utils/site-locale";

interface NavigationLabels {
	primary: string;
	language: string;
	theme: string;
	darkTheme: string;
	search: {
		title: string;
		placeholder: string;
		busy: string;
		retry: string;
		empty: string;
	};
}

export const navigationLabels = {
	"zh-CN": {
		primary: "主导航", language: "语言", theme: "主题", darkTheme: "深色主题",
		search: {
			title: "在书桌上找一找", placeholder: "标题或关键词…",
			busy: "正在查找…", retry: "搜索加载失败，点击重试", empty: "没有找到相关文章。",
		},
	},
	"zh-Hant": {
		primary: "主導覽", language: "語言", theme: "主題", darkTheme: "深色主題",
		search: {
			title: "在書桌上找一找", placeholder: "標題或關鍵詞…",
			busy: "正在查找…", retry: "搜尋載入失敗，點此重試", empty: "沒有找到相關文章。",
		},
	},
	en: {
		primary: "Primary navigation", language: "Language", theme: "Theme", darkTheme: "Dark theme",
		search: {
			title: "Search the notebook", placeholder: "Title or keyword…",
			busy: "Searching…", retry: "Search unavailable. Retry", empty: "No matching posts.",
		},
	},
	ja: {
		primary: "メインナビゲーション", language: "言語", theme: "テーマ", darkTheme: "ダークテーマ",
		search: {
			title: "記事を検索", placeholder: "タイトルまたはキーワード…",
			busy: "検索中…", retry: "検索できませんでした。再試行", empty: "該当する記事はありません。",
		},
	},
	fr: {
		primary: "Navigation principale", language: "Langue", theme: "Thème", darkTheme: "Thème sombre",
		search: {
			title: "Rechercher un article", placeholder: "Titre ou mot-clé…",
			busy: "Recherche en cours…", retry: "Recherche indisponible. Réessayer", empty: "Aucun article trouvé.",
		},
	},
	ko: {
		primary: "주요 메뉴", language: "언어", theme: "테마", darkTheme: "다크 테마",
		search: {
			title: "글 검색", placeholder: "제목 또는 키워드…",
			busy: "검색 중…", retry: "검색할 수 없습니다. 다시 시도", empty: "검색 결과가 없습니다.",
		},
	},
	es: {
		primary: "Navegación principal", language: "Idioma", theme: "Tema", darkTheme: "Tema oscuro",
		search: {
			title: "Buscar artículos", placeholder: "Título o palabra clave…",
			busy: "Buscando…", retry: "Búsqueda no disponible. Reintentar", empty: "No se encontraron artículos.",
		},
	},
	de: {
		primary: "Hauptnavigation", language: "Sprache", theme: "Design", darkTheme: "Dunkles Design",
		search: {
			title: "Beiträge durchsuchen", placeholder: "Titel oder Stichwort…",
			busy: "Suche läuft…", retry: "Suche nicht verfügbar. Erneut versuchen", empty: "Keine Beiträge gefunden.",
		},
	},
	"pt-BR": {
		primary: "Navegação principal", language: "Idioma", theme: "Tema", darkTheme: "Tema escuro",
		search: {
			title: "Pesquisar artigos", placeholder: "Título ou palavra-chave…",
			busy: "Pesquisando…", retry: "Pesquisa indisponível. Tentar novamente", empty: "Nenhum artigo encontrado.",
		},
	},
} satisfies Record<SiteLocale, NavigationLabels>;
