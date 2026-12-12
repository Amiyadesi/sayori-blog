// Run against a local static build. See docs/desk-review.md for setup.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const origin = "http://127.0.0.1:4818";
const root = path.resolve(process.env.REVIEW_DIST || "dist");
const screenshots = path.resolve(".codex-tmp/desk-review");
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function reviewDiary(page, capture) {
	const { coreLocales } = await import("../src/utils/blog-locales.mjs");
	for (const { id, base } of coreLocales) {
		const home = origin + (base ? "/" + base + "/" : "/");
		for (const width of [1440, 390, 320]) {
			await page.setViewportSize({ width, height: width === 320 ? 700 : 900 });
			await page.goto(home);
			await page.evaluate(() => document.fonts.ready);
			const lines = await page.locator("h1").evaluate((heading) => {
				const range = document.createRange();
				range.selectNodeContents(heading);
				return range.getClientRects().length;
			});
			assert.equal(lines, 1, `${id} title wraps at ${width}px`);
			await capture(`diary-${id}-${width}`);
		}
		await page.locator(".sayori-diary-links a").first().click();
		await page.waitForURL(home + "#diary-stream-title");
		await page.locator(".sayori-diary-sheet h3 a").first().click();
		await page.waitForURL(home + "posts/sayori-diary/**");
		await page.locator(".sayori-diary-article h1").waitFor();
		await page.locator("html:not([aria-busy='true'])").waitFor();
		await capture("diary-entry-" + id);
		assert.equal(await page.locator(".sayori-diary-return a").first().evaluate((a) => a.href), home);
		const translation = page.locator("[data-language-switch]");
		const target = await translation.locator("option:not(:checked)").first().getAttribute("value");
		await translation.selectOption(target);
		await page.waitForURL(origin + target);
		await page.locator(".sayori-diary-article h1").waitFor();
		await page.goto(home + "friends/", { waitUntil: "networkidle" });
		await capture("diary-friends-" + id);
		assert.ok(await page.locator(".sayori-diary-friends-copy pre").evaluateAll(
			(blocks) => blocks.every((block) => block.scrollWidth <= block.clientWidth)), id + " application text");
		await page.locator(".sayori-diary-links a").first().click();
		await page.waitForURL(home);
		console.log("Reviewed", id, "diary, entry, language switch and friends");
	}
}

async function review() {
	const { blogLocales } = await import("../src/utils/blog-locales.mjs");
	fs.mkdirSync(screenshots, { recursive: true });
	const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
	const errors = [];
	try {
		const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: "zh-CN" });
		page.setDefaultTimeout(8000);
		console.log("Chromium", browser.version());
		page.on("pageerror", (error) => errors.push(error.message));
		page.on("response", (response) => {
			if (response.status() >= 400 && response.url().startsWith(origin)) errors.push(response.url());
		});
		await page.route("**/*", (route) => {
			const url = new URL(route.request().url());
			if (url.origin !== origin) return route.abort();
			if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
			const file = path.join(root, decodeURIComponent(url.pathname), url.pathname.endsWith("/") ? "index.html" : "");
			if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
				return route.fulfill({ status: 404, body: "" });
			}
			return route.fulfill({ path: file });
		});
		async function capture(name) {
			await page.waitForLoadState("load");
			await page.evaluate(() => document.fonts.ready);
			await page.screenshot({ path: path.join(screenshots, name + ".png") });
			assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
			if (!await page.evaluate(() => Boolean(window.axe))) {
				await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
			}
			const issues = await page.evaluate(async (tags) => {
				const { violations } = await window.axe.run(document, { runOnly: { type: "tag", values: tags } });
				return violations.map(({ id, nodes }) => [id, nodes.map((node) => [node.target, node.failureSummary])]);
			}, tags);
			if (issues.length) errors.push({ name, issues });
		}

		if (process.env.SITE_VARIANT === "sayori-diary") {
			await reviewDiary(page, capture);
			assert.deepEqual(errors, []);
			return;
		}

		const click = (selector) => page.locator(selector).first().click();
		const escape = () => page.keyboard.press("Escape");
		const focused = async (selector) => assert.ok(await page.locator(selector).evaluate((element) =>
			element === document.activeElement), selector);
		await page.goto(origin, { waitUntil: "networkidle" });
		assert.ok(!await page.locator("#announcement-modal").isVisible());
		await page.keyboard.press("Tab");
		await focused(".skip-link");
		await page.keyboard.press("Enter");
		await focused("main");
		await click(".desk-menu-toggle");
		await click(".desk-more summary");
		await escape();
		await focused(".desk-more summary");
		await escape();
		await focused(".desk-menu-toggle");
		await click("#announcement-entry");
		await capture("announcement");
		await escape();
		await focused("#announcement-entry");
		await click(".desk-menu-toggle");
		await click(".desk-theme");
		await escape();
		await click(".game-links a[href*='osgj-finished']");
		await page.locator("html.dark #post-title").waitFor();
		assert.ok(!await page.locator("#announcement-unread-dot").isVisible());
		await click("#reading-toc summary");
		await click("#reading-node summary");
		assert.equal(await page.locator("#reading-toc[open]").count(), 0);
		await escape();
		await focused("#reading-node summary");
		await page.locator(".game-note").evaluate((note) => note.scrollIntoView({ block: "center" }));
		await page.locator(".game-note img").evaluate((img) => img.decode());
		await capture("article-dark");
		await click(".reading-actions a[href='/']");
		await page.locator(".desk-intro").waitFor();
		await click(".desk-pagination > a:last-child");
		await page.waitForURL(origin + "/2/");
		assert.equal(await page.locator(".game-note").count(), 0);
		await click(".desk-pagination > a:first-child");
		await page.locator(".desk-intro").waitFor();
		await click(".desk-menu-toggle");
		await click(".desk-theme");
		await escape();
		await click("[data-search-open]");
		const input = page.locator("#desk-search-input");
		await input.fill("守望");
		await page.locator("#desk-search li a[href*='osgj-finished']").first().waitFor();
		await capture("search");
		await input.fill('"ξψωχ"');
		await page.locator(".search-status").filter({ hasText: "没有找到" }).waitFor();
		await escape();
		if (await page.locator("#desk-search").isVisible()) await escape();
		await focused("[data-search-open]");
		await click(".desk-menu-toggle");
		await page.locator("#desk-navigation-panel [data-language-switch]").selectOption("/en/");
		await page.waitForURL(origin + "/en/");
		await click("[data-search-open]");
		await input.fill("Watchkeeper");
		await click("#desk-search li a[href*='/en/posts/osgj-finished']");
		await click(".markdown-content a[href='/en/posts/osgj-log-1/']");
		await page.waitForURL(origin + "/en/posts/osgj-log-1/");

		for (const { base, id } of blogLocales) {
			const prefix = base ? "/" + base + "/" : "/";
			const small = ["zh-CN", "de", "fr", "es", "ko"].includes(id);
			// Finish the previous document before resizing, including any Astro view transition.
			await page.goto("about:blank");
			await page.setViewportSize({ width: small ? 320 : 1440, height: small ? 700 : 900 });
			await page.goto(origin + prefix, { waitUntil: "networkidle" });
			await capture("home-" + id);
			const feeds = await page.evaluate(async (prefix) => {
				const home = "https://blog.sayori.org" + prefix;
				return Promise.all(["rss.xml", "atom.xml"].map(async (file) => {
					const xml = await (await fetch(prefix + file)).text();
					const doc = new DOMParser().parseFromString(xml, "application/xml");
					if (doc.querySelector("parsererror")) return false;
					if (file === "rss.xml") {
						return doc.querySelector("channel > link")?.textContent === home &&
							Boolean(doc.querySelector("channel > item"));
					}
					return doc.querySelector('feed > link[rel="self"]')?.getAttribute("href") === home + file &&
						Boolean(doc.querySelector("feed > entry"));
				}));
			}, prefix);
			assert.deepEqual(feeds, [true, true], "RSS and Atom for " + id);
			await page.setViewportSize({ width: 320, height: 700 });
			await click(".game-links a[href*='osgj-finished']");
			await page.locator("#post-title").waitFor();
			await capture("article-" + id);
			// The garden's fragment is an interactive filter, not an HTML element id.
			await click("#reading-node summary");
			await click("#reading-node a[href*='#topic-godot-gamedev']");
			await page.locator('[data-garden-topic="godot-gamedev"][aria-pressed="true"]').waitFor({ state: "attached" });
			console.log("Reviewed", id, "home, feeds and article");
		}
		assert.deepEqual(errors, []);
	} finally {
		await browser.close();
	}
}

review().catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
