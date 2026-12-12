import assert from "node:assert/strict";
import test from "node:test";

import { navigationLabels } from "../src/i18n/navigation";
import { blogLocales } from "../src/utils/blog-locales.mjs";

test("every reading edition has accessible controls and distinct search feedback", () => {
	for (const { id } of blogLocales) {
		const copy = navigationLabels[id];
		assert.ok(copy, id);
		const { primary, language, theme, darkTheme, search } = copy;
		for (const text of [primary, language, theme, darkTheme, ...Object.values(search)]) {
			assert.match(text, /\p{L}/u, id);
		}
		// Voice control users should be able to speak the visible toggle label.
		assert.ok(darkTheme.toLocaleLowerCase(id).includes(theme.toLocaleLowerCase(id)), id);
		assert.equal(new Set([search.busy, search.empty, search.retry]).size, 3, id);
	}
});
