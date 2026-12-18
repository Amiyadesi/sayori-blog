import { SITE_LOCALE } from "../utils/site-locale";

const copies = {
	ja: {
		powered: "コメントシステム：",
		load: "コメントを読み込む",
		loading: "コメントを読み込み中…",
		failed: "コメントを読み込めませんでした。",
		wait: "しばらくお待ちください。",
		later: "後でもう一度お試しください。",
		auto: "自動で再試行します。手動でも再試行できます。",
		retry: "再試行",
		owner: "Amiya_desi として投稿するには、管理画面で GitHub にログインしてください。",
		placeholder: "ひとことどうぞ… Markdown が使えます"
	},
	ko: {
		powered: "댓글 제공:",
		load: "댓글 불러오기",
		loading: "댓글 불러오는 중…",
		failed: "댓글을 불러오지 못했어요.",
		wait: "잠시만 기다려 주세요.",
		later: "잠시 후 다시 시도해 주세요.",
		auto: "자동으로 다시 시도해요. 직접 해도 돼요.",
		retry: "다시 시도",
		owner: "Amiya_desi로 작성하려면 관리 화면에서 GitHub로 로그인하세요.",
		placeholder: "한마디 남겨 주세요… Markdown을 지원해요"
	},
	fr: {
		powered: "Propulsé par",
		load: "Afficher les commentaires",
		loading: "Chargement des commentaires…",
		failed: "Commentaires indisponibles.",
		wait: "Un instant, s’il vous plaît.",
		later: "Réessayez plus tard.",
		auto: "Nouvel essai automatique. Vous pouvez aussi réessayer manuellement.",
		retry: "Réessayer",
		owner: "Connectez-vous avec GitHub dans l’administration pour commenter en tant qu’Amiya_desi.",
		placeholder: "Un petit mot… Markdown accepté"
	},
	es: {
		powered: "Con tecnología de",
		load: "Ver comentarios",
		loading: "Cargando comentarios…",
		failed: "Comentarios no disponibles.",
		wait: "Un momento, por favor.",
		later: "Vuelve a intentarlo más tarde.",
		auto: "Volveremos a intentarlo. También puedes hacerlo manualmente.",
		retry: "Reintentar",
		owner: "Inicia sesión con GitHub en el panel de administración para comentar como Amiya_desi.",
		placeholder: "Escribe algo… Puedes usar Markdown"
	},
	de: {
		powered: "Bereitgestellt von",
		load: "Kommentare laden",
		loading: "Kommentare werden geladen…",
		failed: "Kommentare nicht verfügbar.",
		wait: "Einen Moment bitte.",
		later: "Bitte später erneut versuchen.",
		auto: "Wir versuchen es automatisch erneut. Du kannst es auch selbst versuchen.",
		retry: "Erneut versuchen",
		owner: "Melde dich im Adminbereich über GitHub an, um als Amiya_desi zu kommentieren.",
		placeholder: "Schreib etwas … Markdown wird unterstützt"
	},
	"pt-BR": {
		powered: "Tecnologia de",
		load: "Carregar comentários",
		loading: "Carregando comentários…",
		failed: "Comentários indisponíveis.",
		wait: "Só um momento.",
		later: "Tente de novo mais tarde.",
		auto: "Vamos tentar de novo. Você também pode tentar manualmente.",
		retry: "Tentar de novo",
		owner: "Entre com o GitHub no painel de administração para comentar como Amiya_desi.",
		placeholder: "Deixe um recado… Aceita Markdown"
	}
};

export const comments = SITE_LOCALE in copies ? copies[SITE_LOCALE as keyof typeof copies] : undefined;
