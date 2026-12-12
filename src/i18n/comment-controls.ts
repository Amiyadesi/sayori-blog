import type { SiteLocale } from "../utils/site-locale";

const controls = {
	"zh-CN": ["加载评论", "重新加载", "正在自动重试，也可以手动重试。", "说点什么吧… 支持 Markdown 语法"],
	"zh-Hant": ["載入評論", "重新載入", "正在自動重試，也可以手動重試。", "寫點什麼吧… 支援 Markdown 語法"],
	en: ["Load comments", "Retry", "Retrying automatically…", "Say something… Markdown is supported."],
	ja: ["コメントを表示", "再試行", "自動的に再試行しています…", "コメントをどうぞ。Markdown が使えます。"],
	fr: ["Afficher les commentaires", "Réessayer", "Nouvelle tentative automatique…", "Laissez un commentaire… Markdown est pris en charge."],
	ko: ["댓글 불러오기", "다시 시도", "자동으로 다시 시도하는 중…", "댓글을 남겨 주세요. Markdown을 지원합니다."],
	es: ["Cargar comentarios", "Reintentar", "Reintentando automáticamente…", "Escribe un comentario… Puedes usar Markdown."],
	de: ["Kommentare laden", "Erneut versuchen", "Erneuter Versuch läuft…", "Schreib einen Kommentar… Markdown wird unterstützt."],
	"pt-BR": ["Carregar comentários", "Tentar novamente", "Tentando de novo automaticamente…", "Deixe um comentário… Você pode usar Markdown."],
} satisfies Record<SiteLocale, [string, string, string, string]>;

export function commentControls(locale: SiteLocale) {
	const [load, retry, retrying, placeholder] = controls[locale];
	return { load, retry, retrying, placeholder };
}
