import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

test("diary pruning retains compressed fonts referenced by all three locales", () => {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "sayori-diary-prune-"));
	try {
		for (const locale of ["", "en", "zh-hant"]) {
			const fonts = path.join(root, "dist", locale, "assets/font");
			fs.mkdirSync(fonts, { recursive: true });
			for (const name of ["ZenMaruGothic-Medium.ttf", "ZenMaruGothic-Medium.woff2", "unused.ttf"]) {
				fs.writeFileSync(path.join(fonts, name), "fixture");
			}
		}
		execFileSync(process.execPath, [fileURLToPath(new URL("prune-sayori-diary.mjs", import.meta.url))], { cwd: root });
		for (const locale of ["", "en", "zh-hant"]) {
			const fonts = path.join(root, "dist", locale, "assets/font");
			assert.ok(fs.existsSync(path.join(fonts, "ZenMaruGothic-Medium.woff2")));
			assert.ok(!fs.existsSync(path.join(fonts, "unused.ttf")));
		}
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
});

test("diary builds keep diary routes and avoid exporting the blog's Project 34, aliases and app name", () => {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "sayori-diary-variant-"));
	try {
		const dist = path.join(root, "dist", "en");
		const diaryAlias = "/en/posts/sayori-diary/old/ /en/posts/sayori-diary/new/ 301";
		for (const dir of ["project-34", "garden", "notes", "friends", "posts/sayori-diary"]) {
			fs.mkdirSync(path.join(dist, dir), { recursive: true });
		}
		fs.writeFileSync(path.join(dist, "p34-space.css"), "fixture");
		fs.writeFileSync(path.join(dist, "_redirects"), "/en/posts/old/ /en/posts/new/ 301\n" + diaryAlias);
		fs.writeFileSync(path.join(dist, "manifest.webmanifest"), JSON.stringify({ name: "Blog", icons: [] }));
		execFileSync(process.execPath, [fileURLToPath(new URL("prune-sayori-diary.mjs", import.meta.url))], { cwd: root });
		for (const file of ["p34-space.css", "project-34", "garden", "notes"]) {
			assert.ok(!fs.existsSync(path.join(dist, file)), file);
		}
		assert.ok(fs.existsSync(path.join(dist, "friends")));
		assert.ok(fs.existsSync(path.join(dist, "posts/sayori-diary")));
		assert.equal(fs.readFileSync(path.join(dist, "_redirects"), "utf8").trim(), diaryAlias);
		const app = JSON.parse(fs.readFileSync(path.join(dist, "manifest.webmanifest"), "utf8"));
		assert.equal(app.name, "Sayori's Diary");
		assert.deepEqual(app.icons, []);
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
});
