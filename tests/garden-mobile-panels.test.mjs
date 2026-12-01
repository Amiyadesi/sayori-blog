import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync(
	new URL("../src/pages/garden/index.astro", import.meta.url),
	"utf8",
);
const styles = readFileSync(
	new URL("../src/styles/garden-accessibility.css", import.meta.url),
	"utf8",
);
const controller = readFileSync(
	new URL("../src/scripts/garden-panels.ts", import.meta.url),
	"utf8",
);

test("mobile garden panels keep the graph usable", () => {
	assert.match(page, /data-garden-filters-toggle/);
	assert.match(page, /aria-controls="garden-filter-body"/);
	assert.match(page, /data-garden-filters-body/);
	assert.match(page, /@\/scripts\/garden-panels/);

	assert.match(
		styles,
		/\[data-garden-panels-ready="true"\]:not\(\[data-garden-filters-open="true"\]\) \.garden-filter__body/,
	);
	assert.match(styles, /max-height: min\(36dvh, 20rem\)/);
	assert.match(styles, /env\(safe-area-inset-bottom, 0px\)/);

	assert.match(
		controller,
		/panel\.setAttribute\("data-garden-filters-open", String\(expanded\)\)/,
	);
	assert.doesNotMatch(controller, /panel\.toggleAttribute\("data-garden-filters-open"/);
	assert.match(controller, /body\.toggleAttribute\("inert", collapsed\)/);
	assert.match(controller, /if \(media\.matches && !detail\.hidden\) setOpen\(false\)/);
	assert.match(controller, /sizeObserver\.observe\(panel\)/);
	assert.match(controller, /sizeObserver\.observe\(detail\)/);
});
