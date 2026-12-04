import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequestGet, suggestLocale } from './locale-suggestion.js';

test('browser preference beats IP country; ranks languages by q', () => {
	assert.equal(suggestLocale('en-US,ja;q=0.9', 'JP'), 'en');
	assert.equal(suggestLocale('en;q=0.5,fr-CA;q=0.9', 'CA'), 'fr');
	assert.equal(suggestLocale('de;q=0,ko;q=0.5', 'DE'), 'ko');
	assert.equal(suggestLocale('zh-Hans-TW', 'TW'), 'zh-CN');
	assert.equal(suggestLocale('zh-Hant-CN', 'CN'), 'zh-Hant');
	assert.equal(suggestLocale('zh', 'HK'), 'zh-Hant');
	assert.equal(suggestLocale('pt-PT', 'US'), 'pt-BR');
});

test('country supplies a fallback only if no supported language matches', () => {
	for (const [country, locale] of Object.entries({ CN: 'zh-CN', TW: 'zh-Hant', JP: 'ja',
		KR: 'ko', FR: 'fr', DE: 'de', MX: 'es', BR: 'pt-BR', GB: 'en' })) {
		assert.equal(suggestLocale('xx', country), locale);
	}
	assert.equal(suggestLocale('', 'XX'), null);
});

test('endpoint ignores spoofed country headers, keeps no visitor data and disables caching', async () => {
	const request = new Request('https://blog.example/api/locale-suggestion', { headers: { 'CF-IPCountry': 'FR' } });
	assert.deepEqual(await onRequestGet({ request }).json(), { locale: null });
	Object.defineProperty(request, 'cf', { value: { country: 'JP' } });
	const response = onRequestGet({ request });
	assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
	assert.deepEqual(await response.json(), { locale: 'ja' });
});
