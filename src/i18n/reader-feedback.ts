import type { SiteLocale } from "../utils/site-locale";

// These controls persist across Astro page changes. Read the current language
// when showing feedback, even if the visitor arrived in a different edition.
function feedbackLocale(language: string): SiteLocale {
	const locale = language.toLowerCase().replaceAll("_", "-");
	if (/^zh-(hant|tw|hk)/.test(locale)) return "zh-Hant";
	const code = locale.split("-")[0];
	if (code === "zh") return "zh-CN";
	if (code === "pt") return "pt-BR";
	if (code === "ja" || code === "ko" || code === "fr" || code === "de" || code === "es") return code;
	return "en";
}

const clipboard = {
	"zh-CN": ["复制代码", "正在复制...", "已复制", "复制失败，请手动复制"],
	"zh-Hant": ["複製程式碼", "正在複製…", "已複製", "複製失敗，請手動複製"],
	en: ["Copy code", "Copying...", "Copied", "Copy failed. Please copy manually."],
	ja: ["コードをコピー", "コピー中…", "コピーしました", "コピーできませんでした。手動でコピーしてください。"],
	fr: ["Copier le code", "Copie en cours…", "Copié", "Échec de la copie. Copiez le texte manuellement."],
	ko: ["코드 복사", "복사 중…", "복사 완료", "복사하지 못했습니다. 직접 복사해 주세요."],
	es: ["Copiar código", "Copiando…", "Copiado", "No se pudo copiar. Copia el texto manualmente."],
	de: ["Code kopieren", "Wird kopiert…", "Kopiert", "Kopieren fehlgeschlagen. Bitte manuell kopieren."],
	"pt-BR": ["Copiar código", "Copiando…", "Copiado", "Não foi possível copiar. Copie o texto manualmente."],
} satisfies Record<SiteLocale, [string, string, string, string]>;

export function getCopyFeedbackMessages(language: string) {
	const [action, working, success, error] = clipboard[feedbackLocale(language)];
	return { action, working, success, error };
}

const optionalFeatures = {
	"zh-CN": ["音乐", "加载失败，可在设置页重新开启。"],
	"zh-Hant": ["音樂", "載入失敗，可在設定頁重新開啟。"],
	en: ["Music", "Could not load. Try again from Settings."],
	ja: ["音楽", "読み込めませんでした。もう一度お試しください。"],
	fr: ["Musique", "Chargement impossible. Réessayez."],
	ko: ["음악", "불러오지 못했습니다. 다시 시도해 주세요."],
	es: ["Música", "No se pudo cargar. Inténtalo de nuevo."],
	de: ["Musik", "Laden fehlgeschlagen. Bitte erneut versuchen."],
	"pt-BR": ["Música", "Não foi possível carregar. Tente novamente."],
} satisfies Record<SiteLocale, [string, string]>;

export function getFeatureLabels(language: string) {
	const [music, error] = optionalFeatures[feedbackLocale(language)];
	return { music, error };
}
