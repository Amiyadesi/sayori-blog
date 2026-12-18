import { siteConfig } from "../config";
import I18nKey from "./i18nKey";
import { en } from "./languages/en";
import { reading } from "./languages/reading";
import { ja } from "./languages/ja";
import { zh_CN } from "./languages/zh_CN";
import { zh_TW } from "./languages/zh_TW";

export type Translation = Record<I18nKey, string>;

const defaultTranslation = en;

const map: Record<string, Translation> = {
	en: en,
	en_us: en,
	en_gb: en,
	en_au: en,
	zh_cn: zh_CN,
	zh_tw: zh_TW,
	ja: ja,
	ja_jp: ja,
	...Object.fromEntries(Object.entries(reading).map(([lang, labels]) => [lang, { ...en, ...labels }])),
	"zh-cn": zh_CN,
	"zh-hant": zh_TW,
};

export function getTranslation(lang: string): Translation {
	return map[lang.toLowerCase()] || defaultTranslation;
}

export function i18n(key: I18nKey): string {
	const lang = typeof document === "undefined" ? siteConfig.lang : document.documentElement.lang;
	return getTranslation(lang)[key];
}
