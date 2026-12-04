import { blogLocales } from '../../src/utils/blog-locales.mjs';

const traditionalCountries = new Set(['TW', 'HK', 'MO']);
const countryGroups = {
	'zh-CN': 'CN', 'zh-Hant': 'TW HK MO', ja: 'JP', ko: 'KR', 'pt-BR': 'BR PT',
	fr: 'FR MC SN CI', de: 'DE AT LI',
	es: 'ES MX GT HN SV NI CR PA CU DO CO VE EC PE BO CL AR PY UY',
	en: 'US GB AU NZ IE CA SG',
};
const languages = new Map(blogLocales.filter(({ base }) => base).map(({ base, id }) => [base, id]));

export function suggestLocale(header, country) {
	const preferences = (header || '').slice(0, 1024).split(',').map((entry) => {
		const [tag, weight = 'q=1'] = entry.trim().toLowerCase().split(/\s*;\s*/, 2);
		return { tag, q: weight.startsWith('q=') ? Number(weight.slice(2)) : 0 };
	}).filter(({ q }) => q > 0 && q <= 1).sort((a, b) => b.q - a.q);
	for (const { tag } of preferences) {
		const [language, ...subtags] = tag.split('-');
		if (language === 'zh') {
			if (subtags.includes('hant')) return 'zh-Hant';
			if (subtags.includes('hans')) return 'zh-CN';
			if (subtags.some((part) => traditionalCountries.has(part.toUpperCase()))) return 'zh-Hant';
			return !subtags.length && traditionalCountries.has(country) ? 'zh-Hant' : 'zh-CN';
		}
		const locale = languages.get(language === 'pt' ? 'pt-br' : language);
		if (locale && language !== 'zh') return locale;
	}
	return Object.entries(countryGroups).find(([, codes]) => codes.split(' ').includes(country))?.[0] ?? null;
}

export function onRequestGet({ request }) {
	return Response.json({ locale: suggestLocale(request.headers.get('Accept-Language'), request.cf?.country) }, {
		headers: { 'Cache-Control': 'private, no-store' },
	});
}
