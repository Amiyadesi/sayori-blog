import fs from "node:fs";
import path from "node:path";

const dist = path.resolve("dist");
const localeRoots = [dist, path.join(dist, "zh-hant"), path.join(dist, "en")];
const removedRoutes = [
	"about",
	"albums",
	"admin",
	"anime",
	"archive",
	"diary",
	"devices",
	"essays",
	"guestbook",
	"garden",
	"notes",
	"p34-record",
	"project-34",
	"settings",
	"timetable",
	"projects",
	"skills",
	"sponsor",
	"timeline",
	"topics",
	"deals",
	"privacy",
	"api",
	"sayori-diary",
];

for (const localeRoot of localeRoots) {
	if (!fs.existsSync(localeRoot)) continue;
	for (const route of removedRoutes) {
		fs.rmSync(path.join(localeRoot, route), {
			recursive: true,
			force: true,
		});
	}
	const postsRoot = path.join(localeRoot, "posts");
	if (!fs.existsSync(postsRoot)) continue;
	for (const entry of fs.readdirSync(postsRoot, { withFileTypes: true })) {
		if (!entry.name.startsWith("sayori-diary")) {
			fs.rmSync(path.join(postsRoot, entry.name), {
				recursive: true,
				force: true,
			});
		}
	}
}

for (const root of [
	path.join(dist, "assets"),
	path.join(dist, "images"),
	path.join(dist, "zh-hant", "assets"),
	path.join(dist, "zh-hant", "images"),
	path.join(dist, "en", "assets"),
	path.join(dist, "en", "images"),
]) {
	if (!fs.existsSync(root)) continue;
	const relativeRoot = path.relative(dist, root).replaceAll("\\", "/");
	const keep = relativeRoot.endsWith("assets")
		? new Set(["font", "pet", "js"])
		: new Set(["posts"]);
	for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
		if (!keep.has(entry.name)) {
			fs.rmSync(path.join(root, entry.name), { recursive: true, force: true });
		}
	}
	if (relativeRoot.endsWith("assets")) {
		for (const font of fs.readdirSync(path.join(root, "font"), {
			withFileTypes: true,
		})) {
			if (!/^ZenMaruGothic-Medium\.(?:ttf|woff2)$/.test(font.name)) {
				fs.rmSync(path.join(root, "font", font.name), {
					recursive: true,
					force: true,
				});
			}
		}
		const scriptsRoot = path.join(root, "js");
		if (fs.existsSync(scriptsRoot)) {
			for (const script of fs.readdirSync(scriptsRoot, { withFileTypes: true })) {
				if (script.name !== "twikoo.all.min.js") {
					fs.rmSync(path.join(scriptsRoot, script.name), {
						recursive: true,
						force: true,
					});
				}
			}
		}
	}
	if (relativeRoot.endsWith("images")) {
		const postsRoot = path.join(root, "posts");
		if (fs.existsSync(postsRoot)) {
			for (const entry of fs.readdirSync(postsRoot, { withFileTypes: true })) {
				if (entry.name !== "sayori-diary") {
					fs.rmSync(path.join(postsRoot, entry.name), {
						recursive: true,
						force: true,
					});
				}
			}
		}
	}
}

for (const root of localeRoots) {
	if (!fs.existsSync(root)) continue;
	for (const directory of ["pio", "data", "third-party/three"]) {
		fs.rmSync(path.join(root, directory), { recursive: true, force: true });
	}
	// The public redirect list currently consists of blog post aliases.
	const redirects = path.join(root, "_redirects");
	if (fs.existsSync(redirects)) {
		const keep = fs.readFileSync(redirects, "utf8").split("\n")
			.filter((line) => line.trim() && !/^\/(?:[^/]+\/)?posts\/(?!sayori-diary\/)/.test(line));
		if (keep.length) fs.writeFileSync(redirects, keep.join("\n") + "\n");
		else fs.unlinkSync(redirects);
	}

	// The blog's Project 34 files sit alongside index.html and depend on
	// assets outside the diary's allowed set, including its own font.
	for (const filename of fs.readdirSync(root)) {
		if (/^p34-.*\.(?:css|js)$/.test(filename)) fs.unlinkSync(path.join(root, filename));
	}

	const manifest = path.join(root, "manifest.webmanifest");
	if (!fs.existsSync(manifest)) continue;
	const app = JSON.parse(fs.readFileSync(manifest, "utf8"));
	app.name = "Sayori's Diary";
	app.short_name = "Sayori's Diary";
	app.description = root === path.join(dist, "en")
		? "Sayori's public notes, letters, and little everyday moments"
		: "Sayori 的" + (root === dist ? "公开日记" : "公開日記");
	app.background_color = "#fffdf7";
	app.theme_color = "#dceff2";
	fs.writeFileSync(manifest, JSON.stringify(app, null, "\t") + "\n");
}

console.log("[prune-sayori-diary] kept only public Sayori diary routes");
