import type { extraLocales } from "../utils/blog-locales.mjs";
import type I18nKey from "./i18nKey";

// The reading editions share the English fallback for pages they do not publish.
// Every field used for public article actions must have a local label.
const fr = {
	author: "Auteur", publishedAt: "Publié le", license: "Licence", tags: "Étiquettes", noTags: "Sans étiquette",
	comments: "Commentaires", postCommentsLoading: "Chargement des commentaires…", postCommentsUnavailable: "Commentaires indisponibles",
	postLike: "J’aime", postLiked: "Déjà aimé", postLikes: "Mentions J’aime", postLikesLoading: "Chargement des mentions J’aime…",
	postReward: "Soutenir l’auteur", postShare: "Partager", postNativeShare: "Partager via…",
	postStatsUnavailable: "Statistiques indisponibles", postInteractionFailed: "Statistiques indisponibles. Vous pouvez continuer.",
	postGeneratePoster: "Créer une affiche", generatingPoster: "Création de l’affiche…", savePoster: "Enregistrer l’affiche",
	scanToRead: "Lire l’article", postPosterDownloadStarted: "Téléchargement lancé",
	copyLink: "Copier le lien", copied: "Copié", postCopyFallbackLabel: "Copiez le lien sélectionné",
	postCopyFailedManual: "La copie a échoué. Le lien est sélectionné.", postLastEdited: "Modifié le",
} satisfies Partial<Record<I18nKey, string>>;

export const postActions = {
	fr,
	ko: {
		author: "글쓴이", publishedAt: "게시일", license: "라이선스", tags: "태그", noTags: "태그 없음",
		comments: "댓글", postCommentsLoading: "댓글 불러오는 중…", postCommentsUnavailable: "댓글을 불러올 수 없습니다",
		postLike: "좋아요", postLiked: "좋아요 누름", postLikes: "좋아요", postLikesLoading: "좋아요 불러오는 중…",
		postReward: "후원하기", postShare: "공유", postNativeShare: "다른 앱으로 공유",
		postStatsUnavailable: "통계를 불러올 수 없습니다", postInteractionFailed: "통계를 불러오지 못했습니다. 계속 진행할 수 있습니다.",
		postGeneratePoster: "포스터 만들기", generatingPoster: "포스터 만드는 중…", savePoster: "포스터 저장",
		scanToRead: "글 읽기", postPosterDownloadStarted: "다운로드 시작됨",
		copyLink: "링크 복사", copied: "복사 완료", postCopyFallbackLabel: "선택된 링크를 직접 복사하세요",
		postCopyFailedManual: "자동 복사에 실패했습니다. 링크가 선택되어 있습니다.", postLastEdited: "최종 수정일",
	},
	es: {
		author: "Autor", publishedAt: "Publicado el", license: "Licencia", tags: "Etiquetas", noTags: "Sin etiquetas",
		comments: "Comentarios", postCommentsLoading: "Cargando comentarios…", postCommentsUnavailable: "Comentarios no disponibles",
		postLike: "Me gusta", postLiked: "Ya te gusta", postLikes: "Me gusta", postLikesLoading: "Cargando los «Me gusta»…",
		postReward: "Apoyar al autor", postShare: "Compartir", postNativeShare: "Compartir con…",
		postStatsUnavailable: "Estadísticas no disponibles", postInteractionFailed: "No se pudieron cargar las estadísticas. Puedes continuar.",
		postGeneratePoster: "Crear cartel", generatingPoster: "Creando el cartel…", savePoster: "Guardar cartel",
		scanToRead: "Leer artículo", postPosterDownloadStarted: "Descarga iniciada",
		copyLink: "Copiar enlace", copied: "Copiado", postCopyFallbackLabel: "Copia el enlace seleccionado",
		postCopyFailedManual: "No se pudo copiar el enlace. Está seleccionado.", postLastEdited: "Última edición",
	},
	de: {
		author: "Autor", publishedAt: "Veröffentlicht am", license: "Lizenz", tags: "Schlagwörter", noTags: "Keine Schlagwörter",
		comments: "Kommentare", postCommentsLoading: "Kommentare werden geladen…", postCommentsUnavailable: "Kommentare nicht verfügbar",
		postLike: "Gefällt mir", postLiked: "Bereits geliked", postLikes: "Gefällt mir", postLikesLoading: "Reaktionen werden geladen…",
		postReward: "Unterstützen", postShare: "Teilen", postNativeShare: "Teilen über…",
		postStatsUnavailable: "Statistik nicht verfügbar", postInteractionFailed: "Die Statistik ist nicht verfügbar. Du kannst fortfahren.",
		postGeneratePoster: "Poster erstellen", generatingPoster: "Poster wird erstellt…", savePoster: "Poster speichern",
		scanToRead: "Beitrag lesen", postPosterDownloadStarted: "Download gestartet",
		copyLink: "Link kopieren", copied: "Kopiert", postCopyFallbackLabel: "Kopiere den markierten Link",
		postCopyFailedManual: "Kopieren fehlgeschlagen. Der Link ist markiert.", postLastEdited: "Zuletzt bearbeitet am",
	},
	"pt-br": {
		author: "Autor", publishedAt: "Publicado em", license: "Licença", tags: "Marcadores", noTags: "Sem marcadores",
		comments: "Comentários", postCommentsLoading: "Carregando comentários…", postCommentsUnavailable: "Comentários indisponíveis",
		postLike: "Curtir", postLiked: "Curtido", postLikes: "Curtidas", postLikesLoading: "Carregando curtidas…",
		postReward: "Apoiar o autor", postShare: "Compartilhar", postNativeShare: "Compartilhar via…",
		postStatsUnavailable: "Estatísticas indisponíveis", postInteractionFailed: "Não foi possível carregar as estatísticas. Você pode continuar.",
		postGeneratePoster: "Criar pôster", generatingPoster: "Criando pôster…", savePoster: "Salvar pôster",
		scanToRead: "Ler artigo", postPosterDownloadStarted: "Download iniciado",
		copyLink: "Copiar link", copied: "Copiado", postCopyFallbackLabel: "Copie o link selecionado",
		postCopyFailedManual: "A cópia automática falhou. O link está selecionado.", postLastEdited: "Última edição em",
	},
} satisfies Record<Exclude<(typeof extraLocales)[number]["base"], "ja">, Record<keyof typeof fr, string>>;
