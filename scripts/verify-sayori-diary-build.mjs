import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { parse } from "node-html-parser";
import { coreLocales } from "../src/utils/blog-locales.mjs";

const dist = path.resolve("dist");
const required = [
	"index.html",
	"zh-hant/index.html",
	"en/index.html",
	"robots.txt",
	"rss.xml",
	"atom.xml",
	"sitemap.xml",
	"sitemap-0.xml",
	"zh-hant/sitemap-0.xml",
	"en/sitemap-0.xml",
	"llms.txt",
	"assets/js/twikoo.all.min.js",
	"zh-hant/assets/js/twikoo.all.min.js",
	"en/assets/js/twikoo.all.min.js",
	"friends/index.html",
	"zh-hant/friends/index.html",
	"en/friends/index.html",
];

for (const file of required) {
	assert.ok(
		fs.statSync(path.join(dist, file)).size > 0,
		`missing dist/${file}`,
	);
}

for (const route of [
	"admin",
	"archive",
	"essays",
	"garden",
	"notes",
	"project-34",
	"p34-record",
	"p34-space.css",
	"settings",
	"timetable",
	"sponsor",
	"topics",
	"api",
	"sayori-diary",
]) {
	assert.ok(
		!fs.existsSync(path.join(dist, route)),
		`unexpected diary route: /${route}/`,
	);
	assert.ok(
		!fs.existsSync(path.join(dist, "en", route)),
		`unexpected diary route: /en/${route}/`,
	);
	assert.ok(
		!fs.existsSync(path.join(dist, "zh-hant", route)),
		`unexpected diary route: /zh-hant/${route}/`,
	);
}

for (const unexpected of [
	"assets/music",
	"assets/profile",
	"assets/desktop-banner",
	"images/posts/diary",
	"pagefind",
	"pio",
]) {
	assert.ok(!fs.existsSync(path.join(dist, unexpected)), `unexpected diary asset: ${unexpected}`);
	assert.ok(!fs.existsSync(path.join(dist, "en", unexpected)), `unexpected English diary asset: ${unexpected}`);
	assert.ok(!fs.existsSync(path.join(dist, "zh-hant", unexpected)), `unexpected Traditional Chinese diary asset: ${unexpected}`);
}

for (const { base } of coreLocales) {
	const root = path.join(dist, base);
	const prefix = base ? `/${base}/` : "/";
	const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
	assert.equal(JSON.parse(read("manifest.webmanifest")).name, "Sayori's Diary");
	for (const feed of ["rss", "atom"]) {
		assert.ok(read(`${feed}/index.html`).includes(prefix + feed + ".xml"));
		assert.ok(read(feed + ".xml").includes("posts/sayori-diary/"));
	}
	const articles = walk(path.join(root, "posts/sayori-diary"))
		.filter((file) => file.endsWith("index.html"))
		.map((file) => path.relative(root, file));
	assert.ok(articles.length, `no public diary posts for ${prefix}`);
	for (const file of ["index.html", "friends/index.html", "404.html", ...articles]) {
		const html = read(file);
		assert.ok(!html.includes("/assets/home/amiya-desk.png"), `stale blog logo in ${file}`);
		const doc = parse(html);
		const links = doc.querySelectorAll(".sayori-diary-return a").map((a) => a.getAttribute("href"));
		assert.ok(links.includes(prefix), `missing notebook link in ${file}`);
		assert.ok(links.includes("https://sayori.org" + prefix), `missing homepage in ${file}`);
		assert.ok(links.includes("https://blog.sayori.org" + prefix), `missing desk in ${file}`);
		if (file === "404.html") continue;
		const options = doc.querySelectorAll("[data-language-switch] option");
		assert.equal(options.length, coreLocales.length);
		for (const option of options) {
			const target = path.join(dist, option.getAttribute("value"), "index.html");
			assert.ok(fs.existsSync(target), `missing language target ${target}`);
		}
	}
}

const totalBytes = walk(dist).reduce(
	(total, file) => total + fs.statSync(file).size,
	0,
);
assert.ok(totalBytes < 38 * 1024 * 1024, `diary build too large: ${totalBytes} bytes`);

// Validate the final CSS after font compression and asset pruning.
for (const file of walk(dist).filter((file) => file.endsWith(".css"))) {
	const css = fs.readFileSync(file, "utf8");
	for (const match of css.matchAll(/url\(\s*["']?([^\s"')]+)["']?\s*\)/g)) {
		const url = match[1].split(/[?#]/)[0];
		if (!/\.(?:woff2?|ttf|otf)$/i.test(url) || /^(?:https?:|\/\/)/.test(url)) continue;
		const asset = url.startsWith("/") ? path.join(dist, decodeURIComponent(url)) : path.resolve(path.dirname(file), decodeURIComponent(url));
		assert.ok(fs.existsSync(asset), `${path.relative(dist, file)} references missing font: ${url}`);
	}
}

const textFiles = walk(dist).filter((file) =>
	/\.(?:html|xml|txt)$/i.test(file),
);
for (const file of textFiles) {
	const content = fs.readFileSync(file, "utf8");
	assert.ok(
		!/blog\.sayori\.org\/api\/(?!twikoo\b)/.test(content),
		`${path.relative(dist, file)} references a main blog API`,
	);
}

for (const feed of [
	"rss.xml",
	"atom.xml",
	"llms.txt",
	"sitemap-0.xml",
	"zh-hant/sitemap-0.xml",
	"en/sitemap-0.xml",
]) {
	const content = fs.readFileSync(path.join(dist, feed), "utf8");
	assert.ok(
		!content.includes("/posts/diary/"),
		`${feed} includes main blog content`,
	);
}

console.log("[verify-sayori-diary-build] passed");

function walk(dir) {
	return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const item = path.join(dir, entry.name);
		return entry.isDirectory() ? walk(item) : [item];
	});
}
