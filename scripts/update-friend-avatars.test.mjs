import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

import { AVATAR_MANIFEST, AVATAR_PUBLIC_PATH, avatarFileName, shrinkAvatar } from "./update-friend-avatars.mjs";

const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "public");

test("a large avatar becomes a small WebP and a small one is left alone", async () => {
	const noise = Buffer.alloc(900 * 900 * 3, 0).map((_, index) => (index * 2654435761) >>> 24);
	const large = await sharp(noise, { raw: { width: 900, height: 900, channels: 3 } }).png().toBuffer();
	const small = await shrinkAvatar(large);
	const meta = await sharp(small).metadata();
	assert.equal(meta.format, "webp");
	assert.equal(Math.min(meta.width, meta.height), 320);
	assert.ok(small.length < large.length);
	assert.equal(await shrinkAvatar(Buffer.alloc(2048)), null);
});

test("avatar file names change with the picture, because assets are cached for a year", () => {
	const url = "https://Blog.Example.com/avatar.png";
	assert.match(avatarFileName(url, "a"), /^blog-example-com-[0-9a-f]{10}\.webp$/);
	assert.notEqual(avatarFileName(url, "a"), avatarFileName(url, "b"));
});

test("every small avatar in the list exists and stays small", () => {
	const files = Object.values(JSON.parse(fs.readFileSync(AVATAR_MANIFEST, "utf8")));
	assert.ok(files.length > 0);
	for (const file of files) {
		assert.ok(file.startsWith(AVATAR_PUBLIC_PATH));
		assert.ok(fs.statSync(path.join(publicDir, file)).size < 64 * 1024, `${file} is under 64 KB`);
	}
});
