import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { twikooLabels } from "../src/i18n/twikoo.ts";

const source = fs.readFileSync(new URL("../src/scripts/twikoo-runtime.js", import.meta.url), "utf8");
// The VM receives the real labels and models the stylesheet as already persisted.
const script = source.replace(/^import (?:styles|\{ twikooLabels \}) from[^\n]+\n/gm, "").replace("export function mountTwikoo", "function mountTwikoo");
const document = new EventTarget();
const window = new EventTarget();
const calls = [];
const languages = [];
const observers = [];
let page;
let finishOldIdentity;
let destroyed = 0;
function makePage() {
	const mount = { innerHTML: "", querySelector: () => null };
	const root = new EventTarget();
	Object.assign(root, {
		dataset: {}, querySelectorAll: () => [],
		querySelector: selector => selector === "#tcomment" ? mount : selector.includes(".twikoo") ? root.rendered : null,
	});
	return root;
}
Object.assign(document, {
	documentElement: { lang: "zh-CN" },
	readyState: "complete", body: { classList: { contains: () => true } },
	getElementById: () => page,
	querySelector: selector => selector === "[data-twikoo-styles]" ? {} : null,
});
Object.assign(window, {
	location: { pathname: "/old/", origin: "https://blog.sayori.org", hash: "#comments" },
	setTimeout, clearTimeout,
	twikoo: { init: async config => {
		calls.push(config.path);
		languages.push(config.lang);
		page.rendered = { __vue__: { $destroy: () => destroyed++ } };
	} },
});
const context = vm.createContext({
	window, document, twikooLabels, AbortController, Event, URL, console,
	localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
	MutationObserver: class {
		constructor() { observers.push(this); }
		observe() {}
		disconnect() { this.disconnected = true; }
	},
	config: { path: "/old/", adminLogin: "Amiyadesi" }, ownerNick: "Amiya_desi", ownerAvatar: "/avatar.jpg", reviewOnly: false, isEnglishSite: false,
	fetch: () => new Promise(resolve => { finishOldIdentity = resolve; }),
});
const flush = () => new Promise(resolve => setImmediate(resolve));
page = makePage();
vm.runInContext(script, context);
context.mountTwikoo(page, context);
await flush();
document.dispatchEvent(new Event("astro:before-swap"));
finishOldIdentity({ ok: false });
await flush();
assert.deepEqual(calls, [], "an old page must not initialize after navigation");
for (const [path, lang] of [["/new/", "ja"], ["/third/", "fr"], ["/new/", "ja"]]) {
	page = makePage();
	document.documentElement.lang = lang;
	window.location.pathname = path;
	context.config = { path, adminLogin: "Amiyadesi" };
	context.fetch = async () => ({ ok: false });
	context.mountTwikoo(page, context);
	await flush();
	document.dispatchEvent(new Event("astro:page-load"));
	window.dispatchEvent(new Event("hashchange"));
	await flush();
	assert.equal(calls.at(-1), path);
	document.dispatchEvent(new Event("astro:before-swap"));
}
assert.deepEqual(calls, ["/new/", "/third/", "/new/"], "each visit initializes once, including back navigation");
assert.deepEqual(languages, ["ja", "en", "ja"], "each mount selects its native or locally translated controls");
assert.equal(destroyed, 3);
assert.ok(observers.every(observer => observer.disconnected));
