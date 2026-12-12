import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(new URL("./sync-content.js", import.meta.url));
const repoRoot = path.resolve(path.dirname(scriptPath), "..", "..");
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "blog-sync-"));
const isolatedEnv = {
	...process.env,
	SITE_LANG: "zh_CN",
	SITE_BASE: "/",
	BLOG_MEDIA_BASE_URL: "",
	BLOG_MEDIA_MANIFEST: "",
	BLOG_MEDIA_REQUIRED: "",
};

try {
	const fixtureRoot = tmpRoot;
	const fixtureBlog = path.join(tmpRoot, "sayori-blog");
	const fixtureArticles = path.join(tmpRoot, "sayori-articles");

	fs.mkdirSync(path.join(fixtureBlog, "scripts"), { recursive: true });
	fs.cpSync(scriptPath, path.join(fixtureBlog, "scripts", "sync-content.js"));
	fs.cpSync(path.join(path.dirname(scriptPath), "load-env.js"), path.join(fixtureBlog, "scripts", "load-env.js"));
	write(path.join(fixtureBlog, "package.json"), '{"type":"module"}\n');
	write(path.join(fixtureBlog, "src", "utils", "blog-locales.mjs"), fs.readFileSync(new URL("../src/utils/blog-locales.mjs", import.meta.url)));
	for (const status of ["watching", "completed", "planned"]) {
		fs.mkdirSync(path.join(fixtureArticles, "anime", status), { recursive: true });
	}

	write(path.join(fixtureArticles, "posts", "hello", "hello.md"), [
		"---",
		"title: Hello",
		"published: 2026-05-29",
		"description: Test",
		"tags: [test]",
		"category: Test",
		"---",
		"",
		"hello ^af4158",
		"",
		"Another paragraph ^Block_ID",
	].join("\n"));
	write(path.join(fixtureArticles, "posts", "hello", "hello.en.md"), [
		"---",
		"title: Hello in English",
		"published: 2026-05-29",
		"---",
		"",
		"English paragraph ^af4158",
		"",
		"Another English paragraph ^Block_ID",
	].join("\n"));
	write(path.join(fixtureArticles, "posts", "hello", "hello.zh-hant.md"), [
		"---",
		"title: 繁體文章",
		"published: 2026-05-29",
		"lang: zh-Hant",
		"---",
		"",
		"繁體段落 ^af4158",
		"",
		"另一段 ^Block_ID",
	].join("\n"));
	write(path.join(fixtureArticles, "posts", "from-90-to-66.7", "from-90-to-66.7.md"), [
		"---",
		"title: Decimal filename",
		"---",
		"",
		"Referenced paragraph ^decimal",
		"",
		"![[decimal.png]]",
	].join("\n"));
	write(path.join(fixtureArticles, "posts", "from-90-to-66.7", "decimal.png"), "decimal image");
	write(path.join(fixtureArticles, "posts", "re0：game-dev-life", "re0：game-dev-life.md"), "---\ntitle: A fresh start\n---\nHello\n");
	write(path.join(fixtureArticles, "posts", "current-public-plan", "current-public-plan.md"), [
		"---",
		"title: 最近的公开计划书",
		"published: 2026-06-01",
		"description: Test",
		"tags: [test]",
		"category: Test",
		"---",
		"",
		"plan",
	].join("\n"));
	write(path.join(fixtureArticles, "essays", "small-note.md"), [
		"---",
		"title: Small Note",
		"published: 2026-06-02",
		"description: Essay",
		"tags: [note]",
		"category: Notes",
		"---",
		"",
		"essay body",
	].join("\n"));
	write(path.join(fixtureArticles, "posts", "diary", "2026-06-07", "2026-06-07.md"), [
		"---",
		"title: 日记：2026-06-07",
		"published: 2026-06-07",
		"description: Test",
		"tags:",
		"  - test",
		"  - diary",
		"category: Test",
		"---",
		"",
		"See [[计划书]].",
		"See [[Small Note]].",
		"See [[#^answer1|block answer]].",
		"See [[hello#^af4158|paragraph reference]].",
		"See ![[hello#^Block_ID|embedded paragraph reference]].",
		"See [[from-90-to-66.7#^decimal|decimal reference]].",
		"See [[re0：game-dev-life|colon reference]].",
		"Keep inline `[[keep inline link]] ==keep inline highlight== %% keep inline comment %%`.",
		"==highlight me==",
		"%% hide me %%",
		"",
		"^answer1",
		"",
		"```md",
		"%% keep code comment %% [[keep code link]] ==keep code highlight==",
		"```",
		"",
		"~~~md",
		"%% keep tilde code comment %% [[keep tilde code link]] ==keep tilde code highlight==",
		"~~~",
	].join("\n"));
	write(path.join(fixtureArticles, "posts", "space-images", "space-images.md"), [
		"---",
		"title: Space Images",
		'image: "/images/posts/space-images/Pasted%20image%2020260601203747.png"',
		"published: 2026-05-29",
		"description: Test",
		"tags: [test]",
		"category: Test",
		"---",
		"",
		"![[Pasted image 20260601203747.png]]",
		"![[Pasted image 20260601203747.png|320]]",
		"![[Pasted image 20260601203747.png|A pasted screenshot|640x360]]",
		"![[Pasted image 20260601203747.png|width=520|align=center|caption=居中截图说明]]",
		"![[Pasted image 20260601203747.png|480|right|右侧截图说明]]",
		"![[Pasted image 20260601203747.png|https://example.com/guide|800x600|center|外链截图说明]]",
		"![[Pasted image 20260601203747.png|width=800|align=center|caption=反向顺序外链截图|https://example.com/reversed]]",
		"![[second image.jpg|caption=尺寸链接截图|width=320,height=180|link=https://example.com/image]]",
		"![[second image.jpg|caption=不应产生脚本链接|javascript:alert(1)]]",
		"{{spoiler:被遮住的答案|鼠标移上去会看到提示}}",
		"{{黑幕:没有提示的文字}}",
		"{{黑框:黑框文字}}",
		"{{黑框<尖括号黑框>}}",
		"{{黑框<缺少右尖括号}}",
		"{{任意内容也转黑框}}",
		"{{普通黑框|普通提示}}",
		"{{![[second image.jpg|caption=点击后显示的图片]]}}",
		"![[second image.jpg|caption=尖括号链接|link=<https://example.com/angle>]]",
		"",
		":::",
		"![[Pasted image 20260601203747.png|第一张轮播图]]",
		"![第二张轮播图](second image.jpg)",
		":::",
		"",
		":::photo-grid",
		"![[Pasted image 20260601203747.png|左边照片说明]]",
		"![右边照片说明](second image.jpg)",
		":::",
		"",
		":::photo-grid columns=3",
		"![[Pasted image 20260601203747.png|caption=带宽度的左图|width=360]]",
		"![[second image.jpg|caption=右对齐小图|align=right|width=40%]]",
		":::",
	].join("\n"));
	write(path.join(fixtureArticles, "posts", "space-images", "Pasted image 20260601203747.png"), "image");
	write(path.join(fixtureArticles, "posts", "space-images", "second image.jpg"), "second image");
	write(path.join(fixtureArticles, "posts", "shared-image-source", "shared-image-source.md"), [
		"---",
		"title: Shared Image Source",
		"published: 2026-05-28",
		"description: Test",
		"tags: [test]",
		"category: Test",
		"---",
		"",
		"source",
	].join("\n"));
	write(path.join(fixtureArticles, "posts", "shared-image-source", "shared.png"), "shared image");
	write(path.join(fixtureArticles, "posts", "zz-shared-image-copy", "zz-shared-image-copy.md"), [
		"---",
		"title: Shared Image Copy",
		"published: 2026-05-28",
		"description: Test",
		"tags: [test]",
		"category: Test",
		"---",
		"",
		"copy",
	].join("\n"));
	write(path.join(fixtureArticles, "posts", "zz-shared-image-copy", "shared.png"), "shared image");
	write(path.join(fixtureArticles, "posts", "space-images", "shared-reference.md"), [
		"![[shared.png|caption=共享图片|link=https://example.com/shared]]",
	].join("\n"));
	write(path.join(fixtureArticles, "spec", "about.md"), "# About\n");
	write(path.join(fixtureArticles, "site", "profile.json"), JSON.stringify({
		avatar: "profile/avatar.webp",
		name: "Test Name",
		bio: "Test bio",
		links: [{ name: "Home", icon: "material-symbols:home", url: "https://example.com/" }],
	}, null, 2));
	write(path.join(fixtureArticles, "site", "banner.json"), JSON.stringify({
		desktop: ["desktop/1.webp"],
		mobile: ["mobile/1.webp"],
		interval: 7,
	}, null, 2));
	write(path.join(fixtureArticles, "site", "navigation.json"), JSON.stringify({
		links: [
			{ preset: "Home" },
			{
				name: "More",
				url: "#",
				children: [
					{ name: "Visible", url: "/visible/", icon: "material-symbols:link" },
					{ name: "Hidden", url: "/hidden/", visible: false },
					{ name: "Sponsor", url: "/sponsor/", icon: "material-symbols:favorite" },
				],
			},
		],
	}, null, 2));
	write(path.join(fixtureArticles, "site", "announcement.json"), JSON.stringify({
		content: "Test announcement",
		links: [
			{ enable: true, text: "Read", url: "/about/", external: false },
			{ enable: true, text: "Try", url: "https://example.com/", external: true },
		],
	}, null, 2));
	write(path.join(fixtureArticles, "site", "sponsor.md"), [
		"---",
		"title: Sponsor",
		"---",
		"",
		"Support this site.",
	].join("\n"));
	write(path.join(fixtureArticles, "site", "sponsor.json"), JSON.stringify({
		supporters: [
			{ name: "Dna", source: "爱发电" },
			{ name: "爱发电用户_04571", source: "爱发电" },
		],
	}, null, 2));
	write(path.join(fixtureArticles, "site", "music.json"), JSON.stringify({
		shuffle: true,
		tracks: [
			{
				id: 1,
				title: "Test Song",
				artist: "Test Artist",
				cover: "cover/test.webp",
				url: "url/test.mp3",
				youtube: "abc123",
				netease: "123456",
			},
			{ id: 2, title: "Remote cover", cover: "https://p1.music.126.net/album.jpg", url: "https://media.example/song.mp3" },
			{ id: 3, title: "CDN cover", cover: "//cdn.example/album.jpg", lyrics: "https://media.example/song.json" },
		],
	}, null, 2));
	write(path.join(fixtureArticles, "friends", "example-friend.md"), [
		"---",
		"id: 7",
		"title: Example Friend",
		"siteurl: https://friend.example/",
		"imgurl: avatar.webp",
		"desc: Friend site",
		"feedurl: https://friend.example/rss.xml",
		"tags:",
		"  - blog",
		"  - friend",
		"posts:",
		"  - title: Friend Post",
		"    url: https://friend.example/post",
		"    excerpt: A recent friend post",
		"    date: 2026-06-25",
		"---",
		"",
		"notes",
	].join("\n"));
	write(path.join(fixtureArticles, "friends", "hidden-friend.md"), [
		"---",
		"title: Hidden Friend",
		"siteurl: https://hidden.example/",
		"visible: false",
		"---",
	].join("\n"));
	write(path.join(fixtureArticles, "assets", "profile", "avatar.webp"), "avatar");
	write(path.join(fixtureArticles, "assets", "friends", "avatar.webp"), "friend-avatar");
	write(path.join(fixtureArticles, "assets", "banner", "desktop", "1.webp"), "desktop");
	write(path.join(fixtureArticles, "assets", "banner", "mobile", "1.webp"), "mobile");
	write(path.join(fixtureArticles, "assets", "music", "cover", "test.webp"), "cover");
	write(path.join(fixtureArticles, "assets", "music", "url", "test.mp3"), "audio");
	write(path.join(fixtureArticles, "assets", "sponsor", "kofi.jpg"), "kofi");
	write(path.join(fixtureBlog, "public", "images", "posts", "deleted-post", "stale.png"), "stale-post-image");
	write(path.join(fixtureBlog, "public", "assets", "friends", "deleted-avatar.webp"), "stale-friend-avatar");
	write(path.join(fixtureBlog, "src", "data", "anime.ts"), [
		"const localAnimeList = [{ title: \"Old Anime\" }];",
		"export default localAnimeList;",
	].join("\n"));

	const result = spawnSync(process.execPath, [path.join(fixtureBlog, "scripts", "sync-content.js")], {
		cwd: fixtureRoot,
		encoding: "utf8",
		env: {
			...isolatedEnv,
			CONTENT_DIR: path.relative(fixtureBlog, fixtureArticles),
		},
	});

	assert.equal(result.status, 0, result.stderr || result.stdout);
	assert.equal(read(path.join(fixtureBlog, "public", "assets", "profile", "avatar.webp")), "avatar");
	assert.equal(read(path.join(fixtureBlog, "public", "assets", "friends", "avatar.webp")), "friend-avatar");
	assert.equal(read(path.join(fixtureBlog, "public", "assets", "desktop-banner", "1.webp")), "desktop");
	assert.equal(read(path.join(fixtureBlog, "public", "assets", "mobile-banner", "1.webp")), "mobile");
	assert.equal(read(path.join(fixtureBlog, "public", "assets", "music", "url", "test.mp3")), "audio");
	assert.equal(read(path.join(fixtureBlog, "public", "assets", "sponsor", "kofi.jpg")), "kofi");
	assert.equal(
		read(path.join(fixtureBlog, "public", "images", "posts", "space-images", "Pasted image 20260601203747.png")),
		"image",
	);
	assert.equal(
		fs.existsSync(path.join(fixtureBlog, "public", "images", "posts", "deleted-post", "stale.png")),
		false,
	);
	assert.equal(
		fs.existsSync(path.join(fixtureBlog, "public", "assets", "friends", "deleted-avatar.webp")),
		false,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/!\[Pasted image 20260601203747\.png\]\(\/images\/posts\/space-images\/Pasted%20image%2020260601203747\.png\)/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<img src="\/images\/posts\/space-images\/Pasted%20image%2020260601203747\.png" alt="Pasted image 20260601203747\.png" width="320" \/>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<img src="\/images\/posts\/space-images\/Pasted%20image%2020260601203747\.png" alt="A pasted screenshot" width="640" height="360" \/>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<figure class="sayori-figure sayori-figure--center" style="--sayori-image-width: 520px;">\n<img src="\/images\/posts\/space-images\/Pasted%20image%2020260601203747\.png" alt="居中截图说明" loading="lazy" width="520" decoding="async" \/>\n<figcaption>居中截图说明<\/figcaption>\n<\/figure>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<figure class="sayori-figure sayori-figure--right" style="--sayori-image-width: 480px;">\n<img src="\/images\/posts\/space-images\/Pasted%20image%2020260601203747\.png" alt="右侧截图说明" loading="lazy" width="480" decoding="async" \/>\n<figcaption>右侧截图说明<\/figcaption>\n<\/figure>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<figure class="sayori-figure sayori-figure--center" style="--sayori-image-width: 800px;">\n<a href="https:\/\/example\.com\/guide" target="_blank" rel="noopener noreferrer"><img src="\/images\/posts\/space-images\/Pasted%20image%2020260601203747\.png" alt="外链截图说明" loading="lazy" width="800" height="600" decoding="async" \/><\/a>\n<figcaption><a href="https:\/\/example\.com\/guide" target="_blank" rel="noopener noreferrer">外链截图说明<\/a><\/figcaption>\n<\/figure>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<figure class="sayori-figure sayori-figure--center" style="--sayori-image-width: 800px;">\n<a href="https:\/\/example\.com\/reversed" target="_blank" rel="noopener noreferrer"><img src="\/images\/posts\/space-images\/Pasted%20image%2020260601203747\.png" alt="反向顺序外链截图" loading="lazy" width="800" decoding="async" \/><\/a>\n<figcaption><a href="https:\/\/example\.com\/reversed" target="_blank" rel="noopener noreferrer">反向顺序外链截图<\/a><\/figcaption>\n<\/figure>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<figure class="sayori-figure sayori-figure--center" style="--sayori-image-width: 320px;">\n<a href="https:\/\/example\.com\/image" target="_blank" rel="noopener noreferrer"><img src="\/images\/posts\/space-images\/second%20image\.jpg" alt="尺寸链接截图" loading="lazy" width="320" height="180" decoding="async" \/><\/a>\n<figcaption><a href="https:\/\/example\.com\/image" target="_blank" rel="noopener noreferrer">尺寸链接截图<\/a><\/figcaption>\n<\/figure>/,
	);
	assert.doesNotMatch(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/href="javascript:/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<span class="sayori-spoiler" tabindex="0" data-tooltip="鼠标移上去会看到提示" aria-label="鼠标移上去会看到提示">被遮住的答案<\/span>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<span class="sayori-spoiler" tabindex="0">没有提示的文字<\/span>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<span class="sayori-spoiler" tabindex="0">黑框文字<\/span>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<span class="sayori-spoiler" tabindex="0">尖括号黑框<\/span>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<span class="sayori-spoiler" tabindex="0">缺少右尖括号<\/span>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<span class="sayori-spoiler" tabindex="0">任意内容也转黑框<\/span>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<span class="sayori-spoiler" tabindex="0" data-tooltip="普通提示" aria-label="普通提示">普通黑框<\/span>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<figure class="sayori-spoiler-image">[\s\S]*<button type="button" class="sayori-spoiler-image__toggle" aria-expanded="false" aria-label="点击显示图片 \/ Reveal image">[\s\S]*<img class="sayori-spoiler-image__media" src="\/images\/posts\/space-images\/second%20image\.jpg" alt="点击后显示的图片"[\s\S]*<figcaption>点击后显示的图片<\/figcaption>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<figcaption><a href="https:\/\/example\.com\/angle" target="_blank" rel="noopener noreferrer">尖括号链接<\/a><\/figcaption>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "shared-reference.md")),
		/<figure class="sayori-figure sayori-figure--center">\n<a href="https:\/\/example\.com\/shared" target="_blank" rel="noopener noreferrer"><img src="\/images\/posts\/shared-image-source\/shared\.png" alt="共享图片" loading="lazy" decoding="async" \/><\/a>\n<figcaption><a href="https:\/\/example\.com\/shared" target="_blank" rel="noopener noreferrer">共享图片<\/a><\/figcaption>\n<\/figure>/,
	);
	assert.equal(
		fs.existsSync(path.join(fixtureBlog, "public", "images", "posts", "shared-image-source", "shared.png")),
		true,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<div class="sayori-photo-grid" style="--photo-grid-columns: 2;">[\s\S]*<img src="\/images\/posts\/space-images\/Pasted%20image%2020260601203747\.png" alt="左边照片说明" loading="lazy" decoding="async" \/>[\s\S]*<figcaption>左边照片说明<\/figcaption>[\s\S]*<img src="\/images\/posts\/space-images\/second%20image\.jpg" alt="右边照片说明" loading="lazy" decoding="async" \/>[\s\S]*<figcaption>右边照片说明<\/figcaption>[\s\S]*<\/div>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<div class="sayori-photo-carousel" data-sayori-carousel>[\s\S]*data-carousel-prev[\s\S]*<div class="sayori-photo-carousel-track"[^>]*>[\s\S]*<figcaption>第一张轮播图<\/figcaption>[\s\S]*<figcaption>第二张轮播图<\/figcaption>[\s\S]*data-carousel-next[\s\S]*<\/div>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md")),
		/<div class="sayori-photo-grid" style="--photo-grid-columns: 3;">[\s\S]*<figure class="sayori-photo-grid-item" style="--sayori-image-width: 360px;">[\s\S]*<img src="\/images\/posts\/space-images\/Pasted%20image%2020260601203747\.png" alt="带宽度的左图" loading="lazy" width="360" decoding="async" \/>[\s\S]*<figcaption>带宽度的左图<\/figcaption>[\s\S]*<figure class="sayori-photo-grid-item sayori-figure--right" style="--sayori-image-width: 40%;">[\s\S]*<img src="\/images\/posts\/space-images\/second%20image\.jpg" alt="右对齐小图" loading="lazy" decoding="async" \/>[\s\S]*<figcaption>右对齐小图<\/figcaption>[\s\S]*<\/div>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "diary", "2026-06-07", "index.md")),
		/See \[计划书\]\(\/posts\/current-public-plan\/\)\./,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "diary", "2026-06-07", "index.md")),
		/See \[Small Note\]\(\/essays\/#small-note\)\./,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "diary", "2026-06-07", "index.md")),
		/See \[block answer\]\(#answer1\)\./,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "diary", "2026-06-07", "index.md")),
		/<span id="answer1"><\/span>/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "diary", "2026-06-07", "index.md")),
		/<mark>highlight me<\/mark>/,
	);
	assert.doesNotMatch(
		read(path.join(fixtureBlog, "src", "content", "posts", "diary", "2026-06-07", "index.md")),
		/hide me/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "diary", "2026-06-07", "index.md")),
		/%% keep code comment %% \[\[keep code link\]\] ==keep code highlight==/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "diary", "2026-06-07", "index.md")),
		/`\[\[keep inline link\]\] ==keep inline highlight== %% keep inline comment %%`/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "posts", "diary", "2026-06-07", "index.md")),
		/%% keep tilde code comment %% \[\[keep tilde code link\]\] ==keep tilde code highlight==/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "essays", "small-note.md")),
		/essay body/,
	);
	assert.match(
		read(path.join(fixtureBlog, "src", "content", "site", "sponsor.md")),
		/Support this site\./,
	);

	const generated = read(path.join(fixtureBlog, "src", "generated", "obsidian-config.ts"));
	assert.match(generated, /profileConfigOverride/);
	assert.match(generated, /"Test Name"/);
	assert.match(generated, /"\/assets\/profile\/avatar.webp"/);
	assert.match(generated, /"\/assets\/desktop-banner\/1.webp"/);
	assert.match(generated, /navBarConfigOverride/);
	assert.match(generated, /LinkPreset\.Home/);
	assert.match(generated, /"Visible"/);
	assert.doesNotMatch(generated, /"Hidden"/);
	assert.match(generated, /"Sponsor"/);
	assert.match(generated, /"Test announcement"/);
	assert.match(generated, /"links"/);
	assert.match(generated, /"Read"/);
	assert.match(generated, /"Try"/);
	assert.match(generated, /sponsorConfigOverride/);
	assert.match(generated, /"Dna"/);
	assert.match(generated, /"爱发电用户_04571"/);
	assert.match(generated, /"abc123"/);
	assert.match(generated, /"123456"/);
	assert.ok(generated.includes('"cover": "https://p1.music.126.net/album.jpg"'));
	assert.ok(generated.includes('"cover": "//cdn.example/album.jpg"'));
	assert.ok(generated.includes('"url": "https://media.example/song.mp3"'));
	assert.ok(generated.includes('"lyrics": "https://media.example/song.json"'));

	const generatedFriends = read(path.join(fixtureBlog, "src", "generated", "friends.ts"));
	assert.match(generatedFriends, /Example Friend/);
	assert.match(generatedFriends, /"\/assets\/friends\/avatar.webp"/);
	assert.match(generatedFriends, /"blog"/);
	assert.match(generatedFriends, /"friend"/);
	assert.match(generatedFriends, /FriendPostItem/);
	assert.match(generatedFriends, /screenshotUrl/);
	assert.match(generatedFriends, /feedurl/);
	assert.match(generatedFriends, /https:\/\/friend\.example\/rss\.xml/);
	assert.match(generatedFriends, /\/api\/screenshot\?url=/);
	assert.match(generatedFriends, /Friend Post/);
	assert.match(generatedFriends, /A recent friend post/);
	assert.match(generatedFriends, /getShuffledFriendsList/);
	assert.doesNotMatch(generatedFriends, /Hidden Friend/);

	const generatedScreenshotTargets = read(path.join(fixtureBlog, "functions", "_generated", "friend-screenshot-targets.js"));
	assert.match(generatedScreenshotTargets, /allowedFriendScreenshotUrls/);
	assert.match(generatedScreenshotTargets, /https:\/\/friend\.example\//);
	assert.doesNotMatch(generatedScreenshotTargets, /hidden\.example/);

	const generatedFriendUpdateSources = read(path.join(fixtureBlog, "functions", "_generated", "friend-update-sources.js"));
	assert.match(generatedFriendUpdateSources, /friendUpdateSources/);
	assert.match(generatedFriendUpdateSources, /Example Friend/);
	assert.match(generatedFriendUpdateSources, /https:\/\/friend\.example\/rss\.xml/);
	assert.match(generatedFriendUpdateSources, /Friend Post/);
	assert.doesNotMatch(generatedFriendUpdateSources, /Hidden Friend/);

	const generatedAnime = read(path.join(fixtureBlog, "src", "data", "anime.ts"));
	assert.match(generatedAnime, /const localAnimeList: AnimeItem\[\] = \[\];/);
	assert.doesNotMatch(generatedAnime, /Old Anime/);

	const mediaHash = "a".repeat(64);
	const secondMediaHash = "b".repeat(64);
	const sharedMediaHash = "c".repeat(64);
	assert.ok(read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md"))
		.includes('image: "/images/posts/space-images/Pasted%20image%2020260601203747.png"'));
	const mediaManifestPath = path.join(fixtureBlog, ".cache", "blog-media", "manifest.json");
	write(
		mediaManifestPath,
		JSON.stringify(
			{
				version: 1,
				baseUrl: "https://img.sayori.org/blog/v1",
				assets: [
					{
						source: {
							kind: "local",
							path: "posts/space-images/Pasted image 20260601203747.png",
							publicPath: "/images/posts/space-images/Pasted%20image%2020260601203747.png",
						},
						width: 1280,
						height: 720,
						primaryUrl: `https://img.sayori.org/blog/v1/${mediaHash}/1280.webp`,
						variants: [
							{
								width: 640,
								height: 360,
								url: `https://img.sayori.org/blog/v1/${mediaHash}/640.webp`,
							},
							{
								width: 1280,
								height: 720,
								url: `https://img.sayori.org/blog/v1/${mediaHash}/1280.webp`,
							},
						],
					},
					{
						source: {
							kind: "local",
							path: "posts/space-images/second image.jpg",
							publicPath: "/images/posts/space-images/second%20image.jpg",
						},
						width: 900,
						height: 600,
						primaryUrl: `https://img.sayori.org/blog/v1/${secondMediaHash}/900.webp`,
						variants: [
							{
								width: 640,
								height: 427,
								url: `https://img.sayori.org/blog/v1/${secondMediaHash}/640.webp`,
							},
							{
								width: 900,
								height: 600,
								url: `https://img.sayori.org/blog/v1/${secondMediaHash}/900.webp`,
							},
						],
					},
					{
						source: {
							kind: "local",
							path: "posts/shared-image-source/shared.png",
							publicPath: "/images/posts/shared-image-source/shared.png",
						},
						width: 640,
						height: 480,
						primaryUrl: `https://img.sayori.org/blog/v1/${sharedMediaHash}/640.webp`,
						variants: [
							{
								width: 640,
								height: 480,
								url: `https://img.sayori.org/blog/v1/${sharedMediaHash}/640.webp`,
							},
						],
					},
				],
			},
			null,
			2,
		),
	);

	const remoteResult = spawnSync(process.execPath, [path.join(fixtureBlog, "scripts", "sync-content.js")], {
		cwd: fixtureRoot,
		encoding: "utf8",
		env: {
			...isolatedEnv,
			CONTENT_DIR: path.relative(fixtureBlog, fixtureArticles),
			BLOG_MEDIA_BASE_URL: "https://img.sayori.org/blog/v1",
			BLOG_MEDIA_MANIFEST: mediaManifestPath,
		},
	});
	assert.equal(remoteResult.status, 0, remoteResult.stderr || remoteResult.stdout);
	assert.equal(
		fs.existsSync(path.join(fixtureBlog, "public", "images", "posts", "space-images", "Pasted image 20260601203747.png")),
		false,
	);
	const remoteMarkdown = read(path.join(fixtureBlog, "src", "content", "posts", "space-images", "index.md"));
	assert.ok(remoteMarkdown.includes('image: "https://img.sayori.org/blog/v1/' + mediaHash + '/1280.webp"'));
	assert.match(
		remoteMarkdown,
		new RegExp(`!\\[Pasted image 20260601203747\\.png\\]\\(https://img\\.sayori\\.org/blog/v1/${mediaHash}/1280\\.webp\\)`),
	);
	assert.match(
		remoteMarkdown,
		new RegExp(
			`<img src="https://img\\.sayori\\.org/blog/v1/${mediaHash}/1280\\.webp"[^>]*srcset="https://img\\.sayori\\.org/blog/v1/${mediaHash}/640\\.webp 640w, https://img\\.sayori\\.org/blog/v1/${mediaHash}/1280\\.webp 1280w"[^>]*decoding="async"`,
		),
	);

	for (const [lang, base, paragraph] of [
		["zh_CN", "/", "hello"],
		["zh_TW", "/zh-hant/", "繁體段落"],
		["en", "/en/", "English paragraph"],
	]) {
		const localizedResult = spawnSync(process.execPath, [path.join(fixtureBlog, "scripts", "sync-content.js")], {
			cwd: fixtureRoot,
			encoding: "utf8",
			env: { ...isolatedEnv, CONTENT_DIR: fixtureArticles, SITE_LANG: lang, SITE_BASE: base },
		});
		assert.equal(localizedResult.status, 0, localizedResult.stderr || localizedResult.stdout);
		const references = read(path.join(fixtureBlog, "src", "content", "posts", "diary", "2026-06-07", "index.md"));
		assert.ok(references.includes(`[paragraph reference](${base}posts/hello/#af4158)`));
		assert.ok(references.includes(`[embedded paragraph reference](${base}posts/hello/#Block_ID)`));
		assert.ok(references.includes(`[decimal reference](${base}posts/from-90-to-667/#decimal)`));
		assert.ok(references.includes(`[colon reference](${base}posts/re0game-dev-life/)`));
		assert.ok(references.includes("[block answer](#answer1)"));
		const target = read(path.join(fixtureBlog, "src", "content", "posts", "hello", "index.md"));
		assert.ok(target.includes(`${paragraph}<span id="af4158"></span>`));
		assert.ok(target.includes('<span id="Block_ID"></span>'));
		assert.doesNotMatch(target, /\^af4158|\^Block_ID/);
		const decimalTarget = read(path.join(fixtureBlog, "src", "content", "posts", "from-90-to-66.7", "index.md"));
		assert.ok(decimalTarget.includes("(/images/posts/from-90-to-66-7/decimal.png)"));
	}
	write(path.join(fixtureArticles, "posts", "hello", "hello.ja.md"), "---\ntitle: こんにちは\nlang: ja\ntranslationKey: posts/hello/hello\n---\n翻訳された本文。\n");
	const ja = spawnSync(process.execPath, [path.join(fixtureBlog, "scripts", "sync-content.js")], {
		cwd: fixtureRoot, encoding: "utf8",
		env: { ...isolatedEnv, CONTENT_DIR: fixtureArticles, SITE_LANG: "ja", SITE_BASE: "/ja/" },
	});
	assert.equal(ja.status, 0, ja.stderr || ja.stdout);
	assert.match(read(path.join(fixtureBlog, "src/content/posts/hello/index.md")), /翻訳された本文/);
	assert.equal(fs.existsSync(path.join(fixtureBlog, "src/content/posts/from-90-to-66.7/index.md")), false);
} finally {
	fs.rmSync(tmpRoot, { recursive: true, force: true });
}

function write(filePath, content) {
	fs.mkdirSync(path.dirname(filePath), { recursive: true });
	fs.writeFileSync(filePath, content);
}

function read(filePath) {
	return fs.readFileSync(filePath, "utf8");
}
