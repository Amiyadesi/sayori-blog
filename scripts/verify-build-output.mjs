import fs from "node:fs";
import path from "node:path";
import { parse } from "node-html-parser";
import { blogLocales, extraLocales } from "../src/utils/blog-locales.mjs";

const distDir = path.resolve("dist");
const sourcePostsDir = path.resolve("src/content/posts");
const sourceEssaysDir = path.resolve("src/content/essays");
const constantsFile = path.resolve("src/constants/constants.ts");
const sourceHeadersFile = path.resolve("public/_headers");
const requiredFiles = [
	"index.html",
	"robots.txt",
	"sitemap.xml",
	"sitemap-index.xml",
	"sitemap-0.xml",
	"zh-hant/sitemap-0.xml",
	"en/sitemap-0.xml",
	"rss.xml",
	"atom.xml",
	"llms.txt",
	"archive/index.html",
	"garden/index.html",
	"zh-hant/garden/index.html",
	"en/garden/index.html",
	"garden/rss.xml",
	"deals/index.html",
	"zh-hant/deals/index.html",
	"en/deals/index.html",
	"essays/index.html",
	"sponsor/index.html",
	"pagefind/pagefind.js",
];

let failed = false;

function fail(message) {
	failed = true;
	console.error(`✗ ${message}`);
}

function pass(message) {
	console.log(`✓ ${message}`);
}

function readDistFile(relativePath) {
	const fullPath = path.join(distDir, relativePath);
	if (!fs.existsSync(fullPath)) {
		fail(`Missing dist/${relativePath}`);
		return "";
	}

	const stat = fs.statSync(fullPath);
	if (!stat.isFile() || stat.size === 0) {
		fail(`dist/${relativePath} is empty or not a file`);
		return "";
	}

	pass(`dist/${relativePath} exists (${stat.size} bytes)`);
	return fs.readFileSync(fullPath, "utf8");
}

const homeHead = parse(readDistFile("index.html")).querySelector("head");
const p34Entry = homeHead?.querySelector("script[data-p34-entry]");
if (homeHead?.querySelector('script[src^="/p34-entry.js"]') ||
	p34Entry?.innerHTML.trim() !== fs.readFileSync("public/p34-entry.js", "utf8").trim()) {
	fail("Project 34 must keep its first-paint guard without a blocking request on ordinary pages");
}

function readTextIfExists(filePath) {
	if (!fs.existsSync(filePath)) {
		return "";
	}
	return fs.readFileSync(filePath, "utf8");
}

function readLinkedAstroModules(html) {
	const root = parse(html);
	return root
		.querySelectorAll('script[type="module"][src]')
		.map((script) => script.getAttribute("src") || "")
		.filter((src) => src.startsWith("/_astro/") && !src.includes(".."))
		.map((src) => readTextIfExists(path.join(distDir, src.slice(1))))
		.join("\n");
}

function walkDistTextFiles(dir) {
	return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) return walkDistTextFiles(fullPath);
		return entry.isFile() && /\.(?:css|html)$/i.test(entry.name)
			? [fullPath]
			: [];
	});
}

function verifySayoriDiaryIsolation() {
	const diaryRoutes = walkAllFiles(distDir).filter((filePath) => {
		const relative = path.relative(distDir, filePath).replaceAll(path.sep, "/");
		return /^(?:(?:en|zh-hant)\/)?posts\/(?:diary|sayori-diary)\//.test(relative);
	});
	if (diaryRoutes.length > 0) {
		fail(
			`Main blog output contains ${diaryRoutes.length} diary route(s)`,
		);
	} else {
		pass("Main blog output contains no diary routes");
	}

	const diaryPaths = ["/posts/diary/", "/posts/sayori-diary/"];
	for (const relativePath of [
		"rss.xml",
		"atom.xml",
		"llms.txt",
		"sitemap-0.xml",
		"zh-hant/sitemap-0.xml",
		"en/sitemap-0.xml",
		"timeline/index.html",
		"zh-hant/timeline/index.html",
		"en/timeline/index.html",
	]) {
		const content = readTextIfExists(path.join(distDir, relativePath));
		for (const diaryPath of diaryPaths) {
			if (content.includes(diaryPath) || content.includes("/en" + diaryPath)) {
				fail(`Main blog output references ${diaryPath}: ${relativePath}`);
			}
		}
	}
}

function verifyLocalFontReferences() {
	const stale = [];
	for (const filePath of walkDistTextFiles(distDir)) {
		const content = fs.readFileSync(filePath, "utf8");
		if (
			/url\([^)]*\/assets\/font\/[^)]*\.ttf(?:[?#][^)]*)?\)/i.test(
				content,
			)
		) {
			stale.push(
				path.relative(distDir, filePath).replaceAll(path.sep, "/"),
			);
		}
	}
	if (stale.length > 0) {
		fail(`Local TTF references remain in ${stale.slice(0, 8).join(", ")}`);
	} else {
		pass("Built HTML and CSS use compressed local fonts");
	}
}

function verifyBlogMediaOutput() {
	const baseUrl = String(process.env.BLOG_MEDIA_BASE_URL || "")
		.trim()
		.replace(/\/+$/, "");
	if (!baseUrl) {
		pass("Blog media output remains in local development mode");
		return;
	}

	const manifestPath = path.resolve(
		String(
			process.env.BLOG_MEDIA_MANIFEST ||
				path.join(".cache", "blog-media", "manifest.json"),
		),
	);
	if (!fs.existsSync(manifestPath)) {
		fail(`Blog media manifest is missing: ${manifestPath}`);
		return;
	}
	const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
	if (String(manifest.baseUrl || "").replace(/\/+$/, "") !== baseUrl) {
		fail("Blog media manifest base URL does not match BLOG_MEDIA_BASE_URL");
		return;
	}

	const postImageDir = path.join(distDir, "images", "posts");
	const copiedPostImages = fs.existsSync(postImageDir)
		? walkAllFiles(postImageDir).filter(
				(filePath) => path.basename(filePath) !== ".gitkeep",
			)
		: [];
	if (copiedPostImages.length > 0) {
		fail(
			`Production output still contains ${copiedPostImages.length} post image copies`,
		);
	} else {
		pass("Production output contains no post image copies");
	}

	const remoteByPost = new Map();
	for (const asset of manifest.assets || []) {
		if (asset.source?.kind !== "remote" || !asset.source.post) continue;
		const entries = remoteByPost.get(asset.source.post) || [];
		entries.push(asset);
		remoteByPost.set(asset.source.post, entries);
	}

	for (const [post, assets] of remoteByPost) {
		const relativePath = path.join("posts", post, "index.html");
		const html = readDistFile(relativePath);
		requireExcludes(`dist/${relativePath}`, html, ["cdn3.ldstatic.com"]);
		const root = parse(html);
		verifyLocalizedRepost(post, root, relativePath);
		const images = root
			.querySelectorAll("img[src]")
			.filter((image) =>
				String(image.getAttribute("src") || "").startsWith(
					`${baseUrl}/`,
				),
			);
		if (images.length !== assets.length) {
			fail(
				`dist/${relativePath} has ${images.length} CDN images, expected ${assets.length}`,
			);
		}

		for (const asset of assets) {
			const image = images.find(
				(node) => node.getAttribute("src") === asset.primaryUrl,
			);
			if (!image) {
				fail(
					`dist/${relativePath} missing CDN image ${asset.primaryUrl}`,
				);
				continue;
			}
			for (const [attribute, expected] of [
				["loading", "lazy"],
				["decoding", "async"],
				["width", String(asset.width)],
				["height", String(asset.height)],
			]) {
				if (image.getAttribute(attribute) !== expected) {
					fail(
						`dist/${relativePath} image ${asset.hash} has invalid ${attribute}`,
					);
				}
			}
			if ((asset.variants || []).length > 1) {
				const srcset = image.getAttribute("srcset") || "";
				for (const variant of asset.variants) {
					if (!srcset.includes(`${variant.url} ${variant.width}w`)) {
						fail(
							`dist/${relativePath} image ${asset.hash} is missing a srcset variant`,
						);
					}
				}
			}
		}
		pass(
			`dist/${relativePath} maps ${assets.length} authorized images to the CDN`,
		);
	}
}

function verifyLocalizedRepost(post, root, relativePath) {
	const expectations = {
		"cross-app-tracking-device-fingerprinting": {
			sourceUrl: "https://linux.do/t/topic/2598156",
			localLinks: [
				"/posts/rogue-app-advertising-user-traps/",
				"/posts/mobile-app-ad-targeting-device-profiling/",
			],
			forbiddenLinks: [
				"https://linux.do/t/topic/2161543",
				"https://linux.do/t/topic/2502409",
			],
		},
		"mobile-app-ad-targeting-device-profiling": {
			sourceUrl: "https://linux.do/t/topic/2502409",
			localLinks: ["/posts/rogue-app-advertising-user-traps/"],
			forbiddenLinks: [
				"https://linux.do/t/topic/2161543?u=aichitangcupaigu",
			],
		},
		"rogue-app-advertising-user-traps": {
			sourceUrl: "https://linux.do/t/topic/2161543",
			localLinks: [],
			forbiddenLinks: [],
		},
	};
	const expected = expectations[post];
	if (!expected) return;

	const label = `dist/${relativePath}`;
	const title = root.querySelector("title")?.textContent || "";
	if (!title.startsWith("（转载）")) {
		fail(`${label} title is missing the repost prefix`);
	}

	const details = root.querySelector("details.repost-source");
	if (!details || details.hasAttribute("open")) {
		fail(`${label} repost source must use a closed details element`);
		return;
	}
	if (details.querySelector("summary")?.textContent.trim() !== "原文与授权") {
		fail(`${label} repost source summary is missing`);
	}
	if (!details.textContent.includes("已获得原作者授权")) {
		fail(`${label} repost authorization text is missing`);
	}
	const sourceLinks = root.querySelectorAll(
		`a[href="${expected.sourceUrl}"]`,
	);
	if (
		sourceLinks.length !== 1 ||
		!details.querySelector(`a[href="${expected.sourceUrl}"]`)
	) {
		fail(
			`${label} must expose the original URL only inside the source details`,
		);
	}
	for (const href of expected.localLinks) {
		if (!root.querySelector(`a[href="${href}"]`)) {
			fail(`${label} is missing localized article link ${href}`);
		}
	}
	for (const href of expected.forbiddenLinks) {
		if (root.querySelector(`a[href="${href}"]`)) {
			fail(`${label} still links a localized article back to ${href}`);
		}
	}
	pass(
		`${label} keeps repost attribution collapsed and localizes article links`,
	);
}

function walkAllFiles(directory) {
	return fs
		.readdirSync(directory, { withFileTypes: true })
		.flatMap((entry) => {
			const filePath = path.join(directory, entry.name);
			if (entry.isDirectory()) return walkAllFiles(filePath);
			return entry.isFile() ? [filePath] : [];
		});
}

function verifyCssDelivery(html) {
	const root = parse(html);
	const inlineCssBytes = root
		.querySelectorAll("style")
		.reduce(
			(total, style) =>
				total + Buffer.byteLength(style.innerHTML, "utf8"),
			0,
		);
	const linkedStylesheets = root.querySelectorAll(
		'link[rel="stylesheet"]',
	).length;
	if (inlineCssBytes > 128 * 1024) {
		fail(
			`index.html inlines ${inlineCssBytes} CSS bytes; expected at most 131072`,
		);
	} else {
		pass(`index.html inline CSS is bounded (${inlineCssBytes} bytes)`);
	}
	if (linkedStylesheets === 0) {
		fail("index.html must keep non-critical CSS in external stylesheets");
	} else {
		pass(`index.html links ${linkedStylesheets} external stylesheet(s)`);
	}
}

function requireIncludes(name, content, snippets) {
	for (const snippet of snippets) {
		if (!content.includes(snippet)) {
			fail(`${name} missing ${snippet}`);
		} else {
			pass(`${name} contains ${snippet}`);
		}
	}
}

function requireExcludes(name, content, snippets) {
	for (const snippet of snippets) {
		if (content.includes(snippet)) {
			fail(`${name} should not contain ${snippet}`);
		} else {
			pass(`${name} excludes ${snippet}`);
		}
	}
}

function normalizeType(value) {
	if (Array.isArray(value)) {
		return value.flatMap(normalizeType);
	}
	if (typeof value === "string") {
		return [value];
	}
	return [];
}

function nodeHasType(node, typeName) {
	return normalizeType(node?.["@type"]).includes(typeName);
}

function flattenJsonLd(value) {
	if (Array.isArray(value)) {
		return value.flatMap(flattenJsonLd);
	}
	if (!value || typeof value !== "object") {
		return [];
	}

	const nodes = [value];
	if (Array.isArray(value["@graph"])) {
		nodes.push(...value["@graph"].flatMap(flattenJsonLd));
	}
	return nodes;
}

function getJsonLdNodes(html, name) {
	const root = parse(html);
	const scripts = root
		.querySelectorAll('script[type="application/ld+json"]')
		.map((script) => script.text.trim())
		.filter(Boolean);

	if (scripts.length === 0) {
		fail(`${name} missing JSON-LD scripts`);
		return [];
	}

	const nodes = [];
	scripts.forEach((script, index) => {
		try {
			nodes.push(...flattenJsonLd(JSON.parse(script)));
			pass(`${name} JSON-LD script ${index + 1} parses`);
		} catch (error) {
			fail(
				`${name} JSON-LD script ${index + 1} is invalid: ${error.message}`,
			);
		}
	});
	return nodes;
}

function requireJsonLdTypes(name, nodes, typeNames) {
	for (const typeName of typeNames) {
		if (nodes.some((node) => nodeHasType(node, typeName))) {
			pass(`${name} JSON-LD includes ${typeName}`);
		} else {
			fail(`${name} JSON-LD missing ${typeName}`);
		}
	}
}

function requireNoJsonLdType(name, nodes, typeName) {
	const matches = nodes.filter((node) => nodeHasType(node, typeName));
	if (matches.length > 0) {
		fail(`${name} JSON-LD must not include ${typeName}`);
	} else {
		pass(`${name} JSON-LD has no ${typeName} schema`);
	}
}

function requireDocumentTitle(name, html, expectedTitle) {
	const root = parse(html);
	const title = root.querySelector("title")?.text.trim() || "";
	if (title === expectedTitle) {
		pass(`${name} title matches expected homepage title`);
	} else {
		fail(`${name} title expected "${expectedTitle}", got "${title}"`);
	}
}

function verifyVisibleFaqMatchesJsonLd(name, html, nodes) {
	const faqPage = nodes.find((node) => nodeHasType(node, "FAQPage"));
	if (!faqPage) {
		fail(`${name} missing FAQPage for visible FAQ check`);
		return;
	}

	const root = parse(html);
	const visibleText = root.text.replace(/\s+/g, " ");
	const questions = Array.isArray(faqPage.mainEntity)
		? faqPage.mainEntity
		: [];

	if (questions.length === 0) {
		fail(`${name} FAQPage has no mainEntity questions`);
		return;
	}

	for (const item of questions) {
		const question = String(item?.name || "").trim();
		const answer = String(item?.acceptedAnswer?.text || "").trim();
		if (!question || !answer) {
			fail(`${name} FAQPage contains an incomplete question/answer`);
			continue;
		}
		if (visibleText.includes(question) && visibleText.includes(answer)) {
			pass(`${name} visible FAQ matches JSON-LD question: ${question}`);
		} else {
			fail(`${name} visible FAQ missing JSON-LD text for: ${question}`);
		}
	}
}

function requireAnyHref(name, html, expectedPath) {
	const root = parse(html);
	const matches = root
		.querySelectorAll("a[href]")
		.map((link) => normalizeInternalHref(link.getAttribute("href")))
		.filter((href) => href === expectedPath);

	if (matches.length > 0) {
		pass(`${name} links to ${expectedPath}`);
	} else {
		fail(`${name} missing link to ${expectedPath}`);
	}
}

function verifyAnalyticsScripts(html) {
	requireIncludes("index.html", html, ['name="sayori-pageview"', "/api/analytics/pageview"]);
	if (/googletagmanager\.com|stats\.sayori\.org\/script\.js|static\.cloudflareinsights\.com\/beacon/.test(html)) {
		fail("index.html loads a third-party analytics script");
	}
}

function verifyHomepageCriticalMedia(html, name = "index.html") {
	const root = parse(html);
	const forbidden = root.querySelectorAll(
		"#banner-wrapper, [data-fullscreen-wallpaper], #sidebar, .right-sidebar-container"
	);
	if (forbidden.length) fail(name + " includes retired layout surfaces");
	else pass(name + " has no banner, wallpaper, or sidebars");
	const media = root.querySelectorAll("img, link[rel='preload'], link[rel='stylesheet'], script[src]");
	for (const node of media) {
		const source = (node.getAttribute("src") || "") + (node.getAttribute("href") || "");
		if (/-banner\/|\/assets\/pet\/|twikoo|loli|iconify|SayoriPet\.|MusicPlayer\.|SidebarTrackInfo\./i.test(source)) {
			fail(name + " loads a nonessential default resource: " + source);
		}
	}
	const islands = root.querySelectorAll("astro-island");
	if (islands.length === 0 && root.querySelector("dialog#desk-search") && root.querySelector("[data-search-open]")) {
		pass(name + " has native search without hydrated islands");
	} else fail(name + " must render native search without hydrated islands");
	if (root.querySelectorAll("footer.desk-footer").length === 1) pass(name + " renders one footer");
	else fail(name + " must render exactly one footer");
	const avatar = root.querySelector(".desk-avatar");
	if (avatar?.getAttribute("width") && avatar?.getAttribute("height") && avatar?.getAttribute("srcset")?.includes(".webp")) {
		pass(name + " has a sized responsive WebP avatar");
	} else fail(name + " missing responsive avatar dimensions");
	if (root.querySelector(".desk-note img")) pass(name + " keeps the notebook illustration");
	else fail(name + " missing notebook illustration");
}

function verifyDeskDiscovery({ id, base }) {
	const prefix = base ? `${base}/` : "";
	const home = parse(readDistFile(prefix + "index.html"));
	const projects = home.querySelectorAll(".desk-work-links a").map((link) => link.getAttribute("href"));
	if (!projects.includes(`https://sayori.org/${prefix}resume/`) || !projects.includes("https://github.com/Amiyadesi")) {
		fail(`${id} homepage must link to the localized portfolio and GitHub`);
	}
	if (!home.querySelector('.desk-footer-links a[href="https://amiya-desi.itch.io/"]')) {
		fail(`${id} footer must link to the author's itch.io profile`);
	}
	if (home.querySelector('.desk-pagination a[href=""]') || home.querySelector(".desk-pagination") &&
		!home.querySelector('.desk-pagination [aria-current="page"]')) {
		fail(`${id} homepage must label the current page and avoid empty pagination links`);
	}

	// Follow the same path as a reader, from the first page to the retrospective
	// and on to the devlog. Article slugs may differ between editions.
	const seen = new Set();
	let page = home;
	for (let step = 0; step < 3; step++) {
		const games = page.querySelector(`.game-links a[href="https://sayori.org/${prefix}games/"]`);
		if (!games?.text.trim()) fail(`${id} must link to its games page at step ${step + 1}`);
		const play = page.querySelector(".game-links .play-link");
		if (!play || play.getAttribute("href") !== "https://amiya-desi.itch.io/watchkeeper" || !play.text.trim()) {
			fail(`${id} is missing the playable game at step ${step + 1}`);
			return;
		}
		const next = page.querySelector('.game-links a[href^="/"]')?.getAttribute("href");
		if (!next?.startsWith(`/${prefix}posts/`) || (step < 2 ? seen.has(next) : next !== [...seen][0])) {
			fail(`${id} game and devlog links must stay local and point to each other`);
			return;
		}
		if (step === 2) break;
		seen.add(next);
		const html = readDistFile(next.slice(1) + "index.html");
		page = parse(html);
		const post = getJsonLdNodes(html, next).find((node) => nodeHasType(node, "BlogPosting"));
		if (post?.inLanguage !== id || post?.author?.["@id"] !== `https://blog.sayori.org/${prefix}#person`) {
			fail(`${next} must use the edition's language and author in article metadata`);
		}
	}
	pass(`${id} links the game, retrospective and devlog`);
}

function verifyDeskLocales() {
	for (const locale of blogLocales) verifyDeskDiscovery(locale);
	for (const prefix of ["", "zh-hant/", "en/"]) {
		const homeName = prefix + "index.html";
		const home = readDistFile(homeName);
		verifyHomepageCriticalMedia(home, homeName);
		requireNoJsonLdType(homeName, getJsonLdNodes(home, homeName), "FAQPage");
		requireAnyHref(homeName, home, "/" + prefix + "settings/");
		requireAnyHref(homeName, home, "/" + prefix + "timetable/");
		const articleName = prefix + "posts/blog-style-change/index.html";
		const article = parse(readDistFile(articleName));
		if (article.querySelector("#twikoo-container[data-twikoo-options]") &&
			!article.querySelectorAll("script:not([src])").some(script => script.innerHTML.includes("TWIKOO_INIT_RETRY_DELAYS"))) {
			pass(articleName + " defers the comment runtime");
		} else fail(articleName + " must keep only the comment loader in initial HTML");
		const shortcuts = article.querySelectorAll(".reading-actions a");
		if (shortcuts.length === 2 &&
			shortcuts[0].getAttribute("href") === "/" + prefix &&
			shortcuts[1].getAttribute("href") === "#page-top" &&
			article.querySelector("#page-top[tabindex='-1']") &&
			shortcuts.every((link) => link.getAttribute("aria-label"))) {
			pass(articleName + " has localized home and keyboard-accessible top links");
		} else fail(articleName + " must keep working reading shortcuts");
		const settingsName = prefix + "settings/index.html";
		const settings = parse(readDistFile(settingsName));
		if (!settings.querySelector('meta[name="robots"]')?.getAttribute("content")?.includes("noindex") ||
			settings.querySelector("html")?.getAttribute("data-pagefind-ignore") !== "all") {
			fail(settingsName + " must be noindex and excluded from Pagefind");
		} else pass(settingsName + " is excluded from indexing");
		const sitemap = readDistFile(prefix + "sitemap-0.xml");
		requireExcludes(prefix + "sitemap-0.xml", sitemap, ["/settings/", "/timetable/"]);
		const timetableName = prefix + "timetable/index.html";
		const timetable = parse(readDistFile(timetableName));
		if (timetable.querySelectorAll("[data-course-id]").length !== 14 ||
			!timetable.querySelector("[data-week]") ||
			!timetable.querySelector("[data-calendar-status]") ||
			!timetable.querySelector("[data-calendar-sync]") ||
			!timetable.querySelector('meta[name="robots"]')?.getAttribute("content")?.includes("noindex") ||
			timetable.querySelector("html")?.getAttribute("data-pagefind-ignore") !== "all") {
			fail(timetableName + " must contain the complete timetable without search indexing");
		} else pass(timetableName + " includes all classes and stays out of search indexes");
	}
}

function requireNoHref(name, html, forbiddenPath) {
	const root = parse(html);
	const matches = root
		.querySelectorAll("a[href]")
		.map((link) => normalizeInternalHref(link.getAttribute("href")))
		.filter((href) => href === forbiddenPath);

	if (matches.length === 0) {
		pass(`${name} does not link draft path ${forbiddenPath}`);
	} else {
		fail(`${name} must not link draft path ${forbiddenPath}`);
	}
}

function verifySourceSecurityHeaders() {
	const headers = readTextIfExists(sourceHeadersFile);
	if (!headers) {
		fail("Missing blog/public/_headers");
		return;
	}

	requireIncludes("blog/public/_headers", headers, [
		"Strict-Transport-Security: max-age=31536000",
		"X-Frame-Options: SAMEORIGIN",
		"X-Content-Type-Options: nosniff",
		"Referrer-Policy: strict-origin-when-cross-origin",
		"Permissions-Policy: camera=(), microphone=(), geolocation=()",
	]);
}

function getPageSize() {
	const constants = readTextIfExists(constantsFile);
	const match = constants.match(/\bPAGE_SIZE\s*=\s*(\d+)/);
	if (!match) {
		fail("Could not read PAGE_SIZE from src/constants/constants.ts");
		return 8;
	}
	return Number.parseInt(match[1], 10);
}

function walkMarkdownFiles(dir) {
	if (!fs.existsSync(dir)) {
		fail(`Missing source posts directory: ${dir}`);
		return [];
	}

	const entries = fs.readdirSync(dir, { withFileTypes: true });
	return entries.flatMap((entry) => {
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			return walkMarkdownFiles(fullPath);
		}
		if (entry.isFile() && /\.(md|mdx)$/i.test(entry.name)) {
			return [fullPath];
		}
		return [];
	});
}

function getContentId(filePath, baseDir = sourcePostsDir) {
	const relativePath = path
		.relative(baseDir, filePath)
		.replace(/\\/g, "/")
		.replace(/\.(md|mdx)$/i, "");

	const sourceId = relativePath.endsWith("/index")
		? relativePath.slice(0, -"/index".length)
		: relativePath;
	const segments = sourceId.split("/").filter(Boolean);
	return segments.map(slugify).join("/");
}

function getPostId(filePath) {
	return getContentId(filePath, sourcePostsDir);
}

function getEssayId(filePath) {
	return getContentId(filePath, sourceEssaysDir);
}

function parseFrontmatter(filePath) {
	const content = fs.readFileSync(filePath, "utf8");
	const match = content.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/);
	if (!match) {
		return {};
	}

	const data = {};
	for (const line of match[1].split(/\r?\n/)) {
		const field = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
		if (!field) {
			continue;
		}

		const key = field[1];
		let value = field[2].trim();
		if (
			(value.startsWith('"') && value.endsWith('"')) ||
			(value.startsWith("'") && value.endsWith("'"))
		) {
			value = value.slice(1, -1);
		}
		if (value === "true") {
			data[key] = true;
			continue;
		}
		if (value === "false") {
			data[key] = false;
			continue;
		}
		data[key] = value;
	}
	return data;
}

function parseDate(value) {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return null;
	}
	return date;
}

function parseDateField(post, fieldName, options = {}) {
	const value = post.data[fieldName];
	if (value === undefined || value === "") {
		if (options.required) {
			fail(`${post.id} has a missing ${fieldName} date`);
		}
		return null;
	}

	const date = parseDate(value);
	if (!date) {
		fail(`${post.id} has an invalid ${fieldName} date`);
		return null;
	}
	return date;
}

function getPostActivityDate(post) {
	return (
		parseDateField(post, "lastEdited") ??
		parseDateField(post, "updated") ??
		parseDateField(post, "created") ??
		parseDateField(post, "published", { required: true }) ??
		new Date(0)
	);
}

function getPostPublishedDate(post) {
	return parseDateField(post, "published", { required: true }) ?? new Date(0);
}

function getPostListingDate(post) {
	return parseDateField(post, "majorUpdated") ?? getPostPublishedDate(post);
}

function getPostPriority(post) {
	if (post.data.priority === undefined || post.data.priority === "") {
		return undefined;
	}

	const priority = Number(post.data.priority);
	if (!Number.isFinite(priority)) {
		fail(`${post.id} has an invalid priority value`);
		return undefined;
	}
	return priority;
}

function comparePostsByLatestUpdate(a, b) {
	if (a.data.pinned && !b.data.pinned) {
		return -1;
	}
	if (!a.data.pinned && b.data.pinned) {
		return 1;
	}

	if (a.data.pinned && b.data.pinned) {
		const priorityA = getPostPriority(a);
		const priorityB = getPostPriority(b);
		if (priorityA !== undefined && priorityB !== undefined) {
			if (priorityA !== priorityB) {
				return priorityA - priorityB;
			}
		} else if (priorityA !== undefined) {
			return -1;
		} else if (priorityB !== undefined) {
			return 1;
		}
	}

	const listingDiff =
		getPostListingDate(b).getTime() - getPostListingDate(a).getTime();
	if (listingDiff !== 0) {
		return listingDiff;
	}

	const publishedDiff =
		getPostPublishedDate(b).getTime() - getPostPublishedDate(a).getTime();
	if (publishedDiff !== 0) {
		return publishedDiff;
	}

	return a.id.localeCompare(b.id);
}

function verifyListingDateRule() {
	const recentlyEdited = {
		id: "older-post",
		data: { published: "2026-01-01", lastEdited: "2026-08-11" },
	};
	const newlyPublished = {
		id: "newer-post",
		data: { published: "2026-08-10" },
	};
	if (comparePostsByLatestUpdate(recentlyEdited, newlyPublished) <= 0) {
		fail(
			"Minor edits must not move an older post ahead of a newer publication",
		);
	} else {
		pass("Minor edits do not change publication order");
	}

	const majorUpdate = {
		id: "major-update-post",
		data: { published: "2026-01-01", majorUpdated: "2026-08-12" },
	};
	if (comparePostsByLatestUpdate(majorUpdate, newlyPublished) < 0) {
		pass("Explicit major updates can move a post forward");
	} else {
		fail("Explicit major updates must be able to move a post forward");
	}
}

function trimUrlPath(value) {
	return String(value).replace(/^\/+/, "").replace(/\/+$/, "");
}

function slugify(value) {
	return (
		value
			.normalize("NFKD")
			.toLowerCase()
			.trim()
			// Astro's content slugger removes periods and apostrophes.
			.replace(/[.\u0027\u2019]/g, "")
			.replace(/[^\p{Letter}\p{Number}]+/gu, "-")
			.replace(/^-+|-+$/g, "")
	);
}

function getPostUrl(post) {
	if (post.data.permalink) {
		return `/${trimUrlPath(post.data.permalink)}/`;
	}
	if (post.data.alias) {
		return `/posts/${trimUrlPath(post.data.alias)}/`;
	}
	return `/posts/${post.id}/`;
}

function getEssayUrl(post) {
	return `/essays/#${post.id}`;
}

function isDiaryPost(post) {
	return (
		post.id.startsWith("diary/") ||
		post.id.startsWith("sayori-diary/") ||
		post.data.title?.startsWith("日记：")
	);
}

function isEssayPost(post) {
	return post.data.draft !== true && post.data.essay === true;
}

function isDealsPost(post) {
	return post.data.section === "deals";
}

function getExpectedHomePostUrls() {
	return walkMarkdownFiles(sourcePostsDir)
		.map((filePath) => ({
			id: getPostId(filePath),
			data: parseFrontmatter(filePath),
		}))
		.filter((post) => post.data.draft !== true)
		.filter((post) => !isDiaryPost(post))
		.filter((post) => !isEssayPost(post))
		.filter((post) => !isDealsPost(post))
		.filter((post) => post.data.hideHomeContent !== true)
		.map((post) => ({
			...post,
			url: getPostUrl(post),
		}))
		.sort(comparePostsByLatestUpdate)
		.filter(
			(post, index, posts) =>
				posts.findIndex((candidate) => candidate.url === post.url) ===
				index,
		)
		.map((post) => post.url);
}

function getExpectedArchivePosts() {
	return walkMarkdownFiles(sourcePostsDir)
		.map((filePath) => ({
			id: getPostId(filePath),
			data: parseFrontmatter(filePath),
		}))
		.filter((post) => post.data.draft !== true)
		.filter((post) => !isDiaryPost(post))
		.filter((post) => !isEssayPost(post))
		.filter((post) => !isDealsPost(post))
		.map((post) => ({
			...post,
			url: getPostUrl(post),
		}))
		.sort(comparePostsByLatestUpdate);
}

function escapeHtmlAttribute(value) {
	return String(value)
		.replace(/&/g, "&amp;")
		.replace(/"/g, "&quot;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;");
}

function normalizeInternalHref(rawHref) {
	if (!rawHref) {
		return "";
	}

	try {
		const parsed = rawHref.startsWith("http")
			? new URL(rawHref)
			: new URL(rawHref, "https://blog.sayori.org");
		if (parsed.origin !== "https://blog.sayori.org") {
			return "";
		}
		return parsed.pathname;
	} catch {
		return "";
	}
}

function extractHomePostUrls(html, name) {
	const root = parse(html);
	const container = root.querySelector("#post-list-container");
	if (!container) {
		fail(`${name} missing #post-list-container`);
		return [];
	}

	const urls = [];
	const seen = new Set();
	for (const link of container.querySelectorAll("a[href]")) {
		const href = normalizeInternalHref(link.getAttribute("href"));
		if (
			!href ||
			href.startsWith("/archive/") ||
			href === "/" ||
			seen.has(href)
		) {
			continue;
		}
		seen.add(href);
		urls.push(href);
	}
	return urls;
}

function requireSameList(
	name,
	actual,
	expected,
	orderLabel = "expected order",
) {
	if (actual.length !== expected.length) {
		fail(
			`${name} expected ${expected.length} post cards, got ${actual.length}`,
		);
		return;
	}

	for (let index = 0; index < expected.length; index += 1) {
		if (actual[index] !== expected[index]) {
			fail(
				`${name} post ${index + 1} expected ${expected[index]}, got ${actual[index]}`,
			);
			return;
		}
	}

	pass(`${name} post cards match ${orderLabel}`);
}

function getExpectedDefaultImageUrl() {
	return "https://blog.sayori.org/assets/desktop-banner/1.webp";
}

function findFirstPublicPostWithoutImage() {
	return walkMarkdownFiles(sourcePostsDir)
		.map((filePath) => ({
			id: getPostId(filePath),
			data: parseFrontmatter(filePath),
		}))
		.find(
			(post) =>
				post.data.draft !== true &&
				!isDiaryPost(post) &&
				!isEssayPost(post) &&
				!String(post.data.image || "").trim(),
		);
}

function verifyPostDefaultImageMetadata() {
	const post = findFirstPublicPostWithoutImage();
	if (!post) {
		pass(
			"No public image-less post found for default image metadata check",
		);
		return;
	}

	const relativePath = path.join(trimUrlPath(getPostUrl(post)), "index.html");
	const html = readDistFile(relativePath);
	const defaultImageUrl = getExpectedDefaultImageUrl();
	requireIncludes(`dist/${relativePath}`, html, [
		`<meta property="og:image" content="${defaultImageUrl}">`,
		`<meta name="twitter:image" content="${defaultImageUrl}">`,
		defaultImageUrl,
	]);

	const jsonLdNodes = getJsonLdNodes(html, `dist/${relativePath}`);
	const hasBlogPostingDefaultImage = jsonLdNodes.some(
		(node) =>
			nodeHasType(node, "BlogPosting") &&
			Array.isArray(node.image) &&
			node.image.includes(defaultImageUrl),
	);
	if (hasBlogPostingDefaultImage) {
		pass(`dist/${relativePath} BlogPosting JSON-LD has default image`);
	} else {
		fail(`dist/${relativePath} BlogPosting JSON-LD missing default image`);
	}
}

function verifyArticleLandmarks() {
	const posts = getExpectedArchivePosts();
	if (posts.length === 0) {
		fail("No public post available for article landmark verification");
		return;
	}
	for (const post of new Set([posts[0], posts.at(-1)])) {
		for (const [prefix, lang] of [["", "zh-CN"], ["zh-hant/", "zh-Hant"], ["en/", "en"]]) {
			const relativePath = path.join(prefix, trimUrlPath(post.url), "index.html");
			const html = readDistFile(relativePath);
			const root = parse(html);
			const node = root.querySelector("#reading-node");
			const nodeLabel = { "zh-CN": "节点", "zh-Hant": "節點", en: "Garden node" }[lang];
			const gardenHref = node?.querySelector(".garden-node-badge a")?.getAttribute("href");
			if (node?.querySelector("summary")?.text !== nodeLabel || !gardenHref?.startsWith(`/${prefix}garden/#topic-`)) {
				fail(`dist/${relativePath} missing the localized garden node rail`);
			}
			const jumps = root.querySelectorAll("a[data-random-post]");
			const jumpLabel = { "zh-CN": "随机跳转", "zh-Hant": "隨機跳轉", en: "Random article" }[lang];
			const canonicalPath = new URL(root.querySelector('link[rel="canonical"]').getAttribute("href")).pathname;
			const targets = JSON.parse(jumps[0]?.getAttribute("data-random-post") ?? "[]");
			if (jumps.length !== 1 || jumps[0]?.text.trim() !== jumpLabel ||
				!targets.includes(jumps[0]?.getAttribute("href")) ||
				targets.some((href) => href === canonicalPath ||
					(href.match(/^\/(?:en|zh-hant)\//)?.[0] || "/") !== `/${prefix}` ||
					!fs.existsSync(path.join(distDir, decodeURI(href), "index.html")))) {
				fail(`dist/${relativePath} must have one random jump to a different article in the same edition`);
			}
			if (!root.querySelector(".post-navigation a") ||
				root.querySelector("#reading-related, [data-garden-connections], .post-footer-suggestions")) {
				fail(`dist/${relativePath} must keep adjacent articles without recommendation lists`);
			}
			requireExcludes(relativePath, html, ["ai-summary", "reading-recent"]);
			const article = root.querySelector('article.post-article[aria-labelledby="post-title"]');
			if (article?.querySelector("h1#post-title")) {
				pass(`dist/${relativePath} exposes a semantic article with its title`);
			} else {
				fail(`dist/${relativePath} missing semantic article or its title`);
			}
			if (root.querySelector("a[data-promote-post]")) {
				fail(`dist/${relativePath} emits a management link before authentication`);
			} else {
				pass(`dist/${relativePath} creates the management link only after authentication`);
			}
			requireExcludes(relativePath, html, ["n8n.sayori.org"]);
			if (root.querySelector(".banner-title")) {
				fail(`dist/${relativePath} renders the homepage banner H1`);
			} else {
				pass(`dist/${relativePath} excludes the homepage banner H1`);
			}
			if (root.querySelector("nav#navbar")) {
				pass(`dist/${relativePath} exposes the primary nav landmark`);
			} else {
				fail(`dist/${relativePath} missing nav#navbar landmark`);
			}
			if (root.querySelector("html")?.getAttribute("lang") !== lang) {
				fail(`dist/${relativePath} must declare ${lang}`);
			}
			for (const link of root.querySelectorAll(".custom-md a[href]")) {
				const href = link.getAttribute("href");
				if (!/^\/(?:(?:en|zh-hant)\/)?posts\/[^#]+\/#([A-Za-z0-9_-]+)$/.test(href)) continue;
				if (!href.startsWith(`/${prefix}posts/`)) {
					fail(`dist/${relativePath} links a paragraph to another language: ${href}`);
				}
				const [targetPath, anchor] = href.split("#");
				const targetHtml = readTextIfExists(path.join(distDir, trimUrlPath(targetPath), "index.html"));
				if (!parse(targetHtml).getElementById(anchor)) {
					fail(`dist/${relativePath} links to a missing article anchor: ${href}`);
				} else {
					pass(`dist/${relativePath} resolves localized article anchor ${href}`);
				}
			}
		}
	}
}

function verifyBlogStatistics() {
	const expected = [
		...new Set(getExpectedArchivePosts().map((post) => post.url)),
	].sort();
	for (const [prefix, lang] of [
		["", "zh-CN"],
		["zh-hant/", "zh-Hant"],
		["en/", "en"],
	]) {
		const name = prefix + "about/stats/index.html";
		const html = readDistFile(name);
		const root = parse(html);
		const pagePath = "/" + prefix + "about/stats/";
		requireAnyHref(
			prefix + "about/index.html",
			readDistFile(prefix + "about/index.html"),
			pagePath,
		);
		if (
			root.querySelector("html")?.getAttribute("lang") !== lang ||
			root
				.querySelector('link[rel="canonical"]')
				?.getAttribute("href") !==
				"https://blog.sayori.org" + pagePath
		) {
			fail(name + " must use the current language and canonical URL");
		}
		for (const [locale, base] of [["zh-Hans", ""], ["zh-Hant", "zh-hant/"], ["en", "en/"]]) {
			if (root.querySelector(`link[rel="alternate"][hreflang="${locale}"]`)?.getAttribute("href") !== `https://blog.sayori.org/${base}about/stats/`) {
				fail(name + " is missing the statistics alternate for " + locale);
			}
		}
		if (
			root.querySelector(
				".reading-actions, #reading-toc, #reading-node",
			)
		) {
			fail(name + " must not show article reading controls");
		}
		const list = root.querySelector("#stats-articles");
		const actual = (list?.querySelectorAll("a[href]") || [])
			.map((link) => {
				const href = link.getAttribute("href");
				if (
					!href.startsWith("/" + prefix) ||
					!fs.existsSync(
						path.join(distDir, trimUrlPath(href), "index.html"),
					)
				) {
					fail(name + " contains an invalid article link: " + href);
				}
				return prefix ? "/" + href.slice(prefix.length + 1) : href;
			})
			.sort();
		if (
			JSON.stringify(actual) !== JSON.stringify(expected) ||
			Number(root.querySelector("#stats-post-count")?.text) !==
				expected.length
		) {
			fail(name + " must count and link every archived article once");
		} else pass(name + " counts and links every archived article");
		if (
			list?.querySelectorAll("time[datetime]").length !==
				expected.length * 2 ||
			!list.hasAttribute("data-pagefind-ignore")
		) {
			fail(
				name +
					" must show publication/update dates and exclude duplicate article titles from search",
			);
		}
		if (
			root.querySelectorAll(
				'.activity-calendar rect[data-in-range="true"]',
			).length !== 365
		) {
			fail(name + " must show 365 activity days");
		} else pass(name + " renders the year of activity");
	}
}

function verifyHomePagination(indexHtml) {
	const pageSize = getPageSize();
	const expectedUrls = getExpectedHomePostUrls();
	const expectedPageCount = Math.ceil(expectedUrls.length / pageSize);
	const actualUrls = [];
	const seenTitles = new Set();

	for (let pageIndex = 0; pageIndex < expectedPageCount; pageIndex += 1) {
		const pageNumber = pageIndex + 1;
		const relativePath =
			pageNumber === 1 ? "index.html" : `${pageNumber}/index.html`;
		const pageHtml =
			pageNumber === 1 ? indexHtml : readDistFile(relativePath);
		const expectedPageUrls = expectedUrls.slice(
			pageIndex * pageSize,
			(pageIndex + 1) * pageSize,
		);
		const actualPageUrls = extractHomePostUrls(
			pageHtml,
			`dist/${relativePath}`,
		);
		const pageTitle =
			parse(pageHtml).querySelector("title")?.text.trim() || "";
		if (!pageTitle || seenTitles.has(pageTitle)) {
			fail(`dist/${relativePath} must have a unique document title`);
		} else {
			seenTitles.add(pageTitle);
			pass(`dist/${relativePath} has a unique document title`);
		}
		if (pageNumber > 1) {
			for (const prefix of ["", "zh-hant/", "en/"]) {
				const localizedPath = `${prefix}${relativePath}`;
				const localizedHtml = prefix ? readDistFile(localizedPath) : pageHtml;
				const robots = parse(localizedHtml).querySelector('meta[name="robots"]')
					?.getAttribute("content")?.split(",").map((value) => value.trim()) || [];
				if (robots.includes("noindex") && robots.includes("follow") && !robots.includes("nofollow")) {
					pass(`dist/${localizedPath} lets crawlers follow article links`);
				} else {
					fail(`dist/${localizedPath} must allow following public pagination links`);
				}
			}
			if (pageTitle.includes(`第 ${pageNumber} 页`)) {
				pass(
					`dist/${relativePath} identifies pagination page ${pageNumber}`,
				);
			} else {
				fail(
					`dist/${relativePath} title is missing page number ${pageNumber}`,
				);
			}
			const englishPath = `en/${pageNumber}/index.html`;
			const englishTitle =
				parse(readDistFile(englishPath))
					.querySelector("title")
					?.text.trim() || "";
			if (englishTitle.includes(`Page ${pageNumber}`)) {
				pass(
					`dist/${englishPath} identifies pagination page ${pageNumber}`,
				);
			} else {
				fail(
					`dist/${englishPath} title is missing page number ${pageNumber}`,
				);
			}
		}
		requireSameList(
			`dist/${relativePath}`,
			actualPageUrls,
			expectedPageUrls,
			"publication/major-update order",
		);
		actualUrls.push(...actualPageUrls);
	}

	const duplicates = actualUrls.filter(
		(url, index) => actualUrls.indexOf(url) !== index,
	);
	if (duplicates.length > 0) {
		fail(
			`Home pagination contains duplicate posts: ${duplicates.join(", ")}`,
		);
		return;
	}
	pass("Home pagination has no duplicate posts across pages");
}

function getExpectedEssayPosts() {
	return walkMarkdownFiles(sourceEssaysDir)
		.map((filePath) => ({
			id: getEssayId(filePath),
			data: parseFrontmatter(filePath),
		}))
		.filter((post) => post.data.draft !== true)
		.map((post) => {
			const published = parseDate(post.data.published);
			if (!published) {
				fail(`${post.id} has an invalid published date`);
			}
			return {
				...post,
				published: published ?? new Date(0),
				url: getEssayUrl(post),
			};
		})
		.sort((a, b) => {
			const publishedDiff = b.published.getTime() - a.published.getTime();
			if (publishedDiff !== 0) {
				return publishedDiff;
			}
			return a.id.localeCompare(b.id);
		});
}

function verifyEssayPage(essayHtml) {
	const expectedEssays = getExpectedEssayPosts();
	const root = parse(essayHtml);
	const actualTitles = root
		.querySelectorAll(".essay-title")
		.map((title) => title.text.trim())
		.filter(Boolean);
	const expectedTitles = expectedEssays.map((post) => post.data.title);

	requireSameList(
		"dist/essays/index.html",
		actualTitles,
		expectedTitles,
		"published-date order",
	);

	for (const essay of expectedEssays) {
		const relativePath = path.join(
			"posts",
			trimUrlPath(essay.id),
			"index.html",
		);
		const fullPath = path.join(distDir, relativePath);
		if (fs.existsSync(fullPath)) {
			fail(`Essay ${essay.id} should not generate dist/${relativePath}`);
		} else {
			pass(`Essay ${essay.id} has no standalone dist/${relativePath}`);
		}
	}
}

function verifyArchivePage(archiveHtml) {
	const expectedPosts = getExpectedArchivePosts();
	for (const post of expectedPosts) {
		const encodedUrl = escapeHtmlAttribute(post.url);
		if (archiveHtml.includes(encodedUrl)) {
			pass(`Archive includes ${post.id}`);
		} else {
			fail(`Archive missing ${post.id}`);
		}
	}

	for (const essay of getExpectedEssayPosts()) {
		const encodedUrl = escapeHtmlAttribute(`/posts/${essay.id}/`);
		if (archiveHtml.includes(encodedUrl)) {
			fail(`Archive should not include essay ${essay.id}`);
		} else {
			pass(`Archive excludes essay ${essay.id}`);
		}
	}
}

function verifyDealsPage(dealsHtml) {
	const expectedPosts = walkMarkdownFiles(sourcePostsDir)
		.map((filePath) => ({
			id: getPostId(filePath),
			data: parseFrontmatter(filePath),
		}))
		.filter((post) => post.data.draft !== true)
		.filter(isDealsPost)
		.map((post) => ({ ...post, url: getPostUrl(post) }))
		.sort(comparePostsByLatestUpdate);

	for (const post of expectedPosts) {
		if (dealsHtml.includes(escapeHtmlAttribute(post.url))) {
			pass(`Deals page includes ${post.id}`);
		} else {
			fail(`Deals page missing ${post.id}`);
		}
	}

	for (const post of expectedPosts) {
		if (readTextIfExists(path.join(distDir, "archive/index.html")).includes(escapeHtmlAttribute(post.url))) {
			fail(`Archive should exclude deal ${post.id}`);
		} else {
			pass(`Archive excludes deal ${post.id}`);
		}
	}
}

function verifySponsorPage(sponsorHtml) {
	requireIncludes("sponsor/index.html", sponsorHtml, [
		"赞助",
		"/assets/sponsor/amiya_desi-Sharable-Profile-Vertical.jpg",
		"/assets/sponsor/afdian-Amiya_desi.jpg",
		"/assets/sponsor/amiya-desi-reward-code.png",
		"https://ko-fi.com/amiya_desi/tip",
		"https://ifdian.net/a/amiya_desi/plan",
		"感谢赞助",
		"Dna",
		"爱发电用户_04571",
		"爱发电用户_eYwj",
		"爱发电用户_1d601",
	]);
	const sponsorRoot = parse(sponsorHtml);
	if (
		sponsorRoot.querySelector(
			'a img[src="/assets/sponsor/amiya-desi-reward-code.png"]',
		)
	) {
		fail("Sponsor reward-code image must not be wrapped in a link");
	} else {
		pass("Sponsor reward-code image is not linked");
	}
	const sponsorJsonLdNodes = getJsonLdNodes(
		sponsorHtml,
		"sponsor/index.html",
	);
	requireJsonLdTypes("sponsor/index.html", sponsorJsonLdNodes, ["WebPage"]);
	requireNoJsonLdType("sponsor/index.html", sponsorJsonLdNodes, "Service");
}
if (!fs.existsSync(distDir)) {
	throw new Error(`Blog dist directory not found: ${distDir}`);
}

const files = new Map(requiredFiles.map((file) => [file, readDistFile(file)]));

const indexHtml = files.get("index.html") || "";
const expectedHomeTitle = "Amiya的书桌｜笔记与项目";
requireDocumentTitle("index.html", indexHtml, expectedHomeTitle);
requireIncludes("index.html", indexHtml, [
	'<meta name="description"',
	'<link rel="canonical"',
	'<link rel="sitemap"',
	"llms.txt",
	'property="og:title"',
	'name="twitter:card"',
	"application/ld+json",
	"最新文章",
	"/settings/",
	"/sponsor/",
]);
const indexJsonLdNodes = getJsonLdNodes(indexHtml, "index.html");
requireJsonLdTypes("index.html", indexJsonLdNodes, [
	"WebSite",
	"Person",
	"Blog",
	"Organization",
	"ItemList",
]);
requireNoJsonLdType("index.html", indexJsonLdNodes, "Service");
requireNoJsonLdType("index.html", indexJsonLdNodes, "FAQPage");
verifyAnalyticsScripts(indexHtml);
verifyDeskLocales();
verifyCssDelivery(indexHtml);
verifyLocalFontReferences();
verifyBlogMediaOutput();
verifyListingDateRule();
verifyHomePagination(indexHtml);
verifyPostDefaultImageMetadata();
verifyArticleLandmarks();
verifyBlogStatistics();
verifySourceSecurityHeaders();
requireAnyHref("index.html", indexHtml, "/sponsor/");
for (const href of ["/guestbook/", "/friends/"]) requireAnyHref("index.html", indexHtml, href);
requireIncludes("index.html", indexHtml, ['href="https://www.travellings.cn/go.html"']);
requireExcludes("index.html", indexHtml, ["ldc.sayori.org", "/topics/webmaster/"]);

const essayHtml = files.get("essays/index.html") || "";
verifyEssayPage(essayHtml);

const sponsorHtml = files.get("sponsor/index.html") || "";
verifySponsorPage(sponsorHtml);

const archiveHtml = files.get("archive/index.html") || "";
verifyArchivePage(archiveHtml);

const dealsHtml = files.get("deals/index.html") || "";
verifyDealsPage(dealsHtml);

for (const localeBase of ["", "zh-hant/", "en/"]) {
	if (fs.existsSync(path.join(distDir, localeBase, "topics/webmaster"))) {
		fail(`Removed webmaster page remains in dist/${localeBase}topics/webmaster`);
	}
	const aboutHtml = readDistFile(`${localeBase}about/index.html`);
	requireIncludes(`${localeBase}about/index.html`, aboutHtml, ["/posts/blog-style-change/"]);
	requireExcludes(`${localeBase}about/index.html`, aboutHtml, ["/topics/webmaster/"]);
}

if (fs.existsSync(path.join(distDir, "admin/growth"))) {
	fail("Private n8n entry must not be emitted as a public static page");
} else {
	pass("Private n8n entry is served only by the authenticated Function");
}

const robotsTxt = files.get("robots.txt") || "";
requireIncludes("robots.txt", robotsTxt, [
	"User-agent: *",
	"Allow: /",
	"Disallow: /api/",
	"Sitemap: https://blog.sayori.org/sitemap.xml",
]);
requireExcludes("robots.txt", robotsTxt, [
	"Disallow: /admin/",
	"Content-Signal:",
	"LLMs:",
	"ai-train=no",
	"User-agent: GPTBot",
	"User-agent: ClaudeBot",
	"User-agent: Google-Extended",
	"User-agent: CCBot",
	"User-agent: Bytespider",
	"User-agent: Applebot-Extended",
]);

const sitemapCompat = files.get("sitemap.xml") || "";
requireIncludes("sitemap.xml", sitemapCompat, [
	"<sitemapindex",
	"https://blog.sayori.org/sitemap-0.xml",
	"https://blog.sayori.org/zh-hant/sitemap-0.xml",
	"https://blog.sayori.org/en/sitemap-0.xml",
]);

const sitemapIndex = files.get("sitemap-index.xml") || "";
requireIncludes("sitemap-index.xml", sitemapIndex, [
	"<sitemapindex",
	"https://blog.sayori.org/sitemap-0.xml",
	"https://blog.sayori.org/zh-hant/sitemap-0.xml",
	"https://blog.sayori.org/en/sitemap-0.xml",
]);

const sitemap = files.get("sitemap-0.xml") || "";
requireIncludes("sitemap-0.xml", sitemap, [
	"<urlset",
	"<loc>https://blog.sayori.org/</loc>",
]);
requireExcludes("sitemap-0.xml", sitemap, ["https://blog.sayori.org/posts/diary/"]);
requireExcludes("sitemap-0.xml", sitemap, ["https://blog.sayori.org/admin/"]);
requireExcludes("sitemap-0.xml", sitemap, [
	"https://blog.sayori.org/2/",
	"https://blog.sayori.org/rss/",
	"https://blog.sayori.org/atom/",
	"<lastmod>",
]);

const englishSitemap = files.get("en/sitemap-0.xml") || "";
requireIncludes("en/sitemap-0.xml", englishSitemap, [
	"<urlset",
]);

const traditionalSitemap = files.get("zh-hant/sitemap-0.xml") || "";
requireIncludes("zh-hant/sitemap-0.xml", traditionalSitemap, [
	"<urlset",
	"https://blog.sayori.org/zh-hant/",
]);
requireExcludes("zh-hant/sitemap-0.xml", traditionalSitemap, [
	"https://blog.sayori.org/zh-hant/admin/",
	"https://blog.sayori.org/zh-hant/posts/diary/",
	"<lastmod>",
]);
requireExcludes("en/sitemap-0.xml", englishSitemap, [
	"https://blog.sayori.org/en/admin/",
	"https://blog.sayori.org/en/albums/",
	"https://blog.sayori.org/en/devices/",
	"https://blog.sayori.org/en/diary/",
	"https://blog.sayori.org/en/posts/diary/",
	"https://blog.sayori.org/en/projects/",
	"https://blog.sayori.org/en/skills/",
	"https://blog.sayori.org/en/2/",
	"https://blog.sayori.org/en/rss/",
	"https://blog.sayori.org/en/atom/",
	"<lastmod>",
]);

// Submitted URLs must be the final, indexable HTML pages, not aliases or private shells.
const redirectSources = new Set(readTextIfExists(path.join(distDir, "_redirects"))
	.split(/\r?\n/).map((line) => line.trim().split(/\s+/))
	.filter(([, , status]) => /^30[1278]$/.test(status)).map(([source]) => source));
const postTranslations = new Map();
for (const { base, hreflang, id } of blogLocales) {
	const sitemapName = base ? `${base}/sitemap-0.xml` : "sitemap-0.xml";
	for (const [, location] of readDistFile(sitemapName).matchAll(/<loc>([^<]+)<\/loc>/g)) {
		const pathname = new URL(location).pathname;
		if (redirectSources.has(pathname)) fail(`${sitemapName} submits a redirect: ${pathname}`);
		const html = readTextIfExists(path.join(distDir, decodeURIComponent(pathname), "index.html"));
		if (!html) {
			fail(`${sitemapName} submits a missing page: ${pathname}`);
			continue;
		}
		const page = parse(html);
		if (page.querySelector('meta[name="robots"]')?.getAttribute("content")?.includes("noindex")) {
			fail(`${sitemapName} submits a noindex page: ${pathname}`);
		}
		if (page.querySelector('link[rel="canonical"]')?.getAttribute("href") !== location) {
			fail(`${sitemapName} submits a noncanonical page: ${pathname}`);
		}
		const article = page.querySelector("#post-container");
		if (page.querySelector("html")?.getAttribute("lang") !== id) fail(`Incorrect document language: ${pathname}`);
		if (article) {
			if (page.querySelector("#reading-toc[open], #reading-node[open]")) {
				fail(`Reading controls must not cover the article before viewport setup: ${pathname}`);
			}
			const key = article.getAttribute("data-translation-key");
			if (key === undefined) fail(`Article is missing translation metadata: ${pathname}`);
			const group = postTranslations.get(key || location) || [];
			group.push({ page, location, locale: hreflang });
			postTranslations.set(key || location, group);
		}
	}
}
for (const group of postTranslations.values()) {
	const expected = group.map(({ locale, location }) => [locale, location]);
	const defaultUrl = group.find(({ locale }) => locale === "zh-Hans")?.location
		|| group.find(({ locale }) => locale === "en")?.location || group[0].location;
	expected.push(["x-default", defaultUrl]);
	for (const { page, location } of group) {
		const links = page.querySelectorAll('head link[rel="alternate"][hreflang]');
		if (links.length !== expected.length || expected.some(([locale, href]) =>
			!links.some((link) => link.getAttribute("hreflang") === locale && link.getAttribute("href") === href))) {
			fail(`Article translations must have reciprocal hreflang links: ${location}`);
		}
	}
}

for (const { base, hreflang } of extraLocales) {
	for (const route of ["admin", "api", "project-34", "p34-record", "notes", "posts/sayori-diary"]) {
		if (fs.existsSync(path.join(distDir, base, route))) fail(`Unexpected cloned /${base}/${route}`);
	}
	if (readDistFile(`${base}/privacy/index.html`).includes("data-analytics-choice")) fail(`Unexpected analytics switch in ${hreflang}`);
}
const rss = files.get("rss.xml") || "";
requireIncludes("rss.xml", rss, [
	"<rss",
	"<channel>",
	"<item>",
	"blog.sayori.org",
]);

const atom = files.get("atom.xml") || "";
requireIncludes("atom.xml", atom, ["<feed", "<entry>", "blog.sayori.org"]);

const llms = files.get("llms.txt") || "";
requireIncludes("llms.txt", llms, [
	"# Amiya的书桌",
	"> Amiya的书桌 is Amiya_desi's personal blog",
	"## Core Links",
	"https://blog.sayori.org/posts/astro-mizuki-blog-from-zero/",
	"## Recent Posts",
	"- Sitemap: https://blog.sayori.org/sitemap.xml",
	"Search indexing, real-time AI grounding, AI citation, and model training uses are allowed for public content",
]);
// llms.txt lists only the most recent posts, so do not pin a specific article here:
// assert that the Recent Posts section still carries a healthy number of post links.
const llmsPostLinks = new Set(
	llms.match(/https:\/\/blog\.sayori\.org\/posts\/[^\s)("']+\//g) || [],
);
if (llmsPostLinks.size < 20) {
	fail(`llms.txt lists too few post links: ${llmsPostLinks.size}`);
} else {
	pass(`llms.txt lists ${llmsPostLinks.size} post links`);
}
requireExcludes("llms.txt", llms, [
	"/topics/webmaster/",
	"Model training is not granted",
	"ai-train=no",
	"Content-Signal declaration in robots.txt",
]);

verifySayoriDiaryIsolation();

if (failed) {
	throw new Error("Build output verification failed.");
}

console.log("✓ Build output verification passed.");
