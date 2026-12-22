// Makes small local copies of the friends' avatars, so the friends page does not load the full-size originals.
// Run it after adding a friend or when an avatar changes: CONTENT_DIR=<articles> pnpm run update-friend-avatars
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

import { parseFrontmatter } from "./check-friends.mjs";

const blogRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const AVATAR_PUBLIC_PATH = "/assets/friend-avatars/";
export const AVATAR_MANIFEST = path.join(blogRoot, "src", "data", "friend-avatars.json");
const AVATAR_DIR = path.join(blogRoot, "public", "assets", "friend-avatars");
const SHORT_SIDE = 320;
const KEEP_ORIGINAL_BELOW = 24 * 1024;
const MAX_BYTES = 12 * 1024 * 1024;
const TIMEOUT_MS = 60000;
const CONCURRENCY = 6;

/** Returns a small still WebP, or null when the original is already small enough to use as it is. */
export async function shrinkAvatar(source) {
	if (source.length <= KEEP_ORIGINAL_BELOW) {return null;}
	const small = await sharp(source, { limitInputPixels: 64_000_000 })
		.rotate()
		.resize({ width: SHORT_SIDE, height: SHORT_SIDE, fit: "outside", withoutEnlargement: true })
		.webp({ quality: 82, effort: 6 })
		.toBuffer();
	return small.length < source.length * 0.8 ? small : null;
}

export function avatarFileName(url, bytes) {
	const host = new URL(url).hostname.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
	return `${host}-${createHash("sha256").update(bytes).digest("hex").slice(0, 10)}.webp`;
}

async function download(url) {
	const response = await fetch(url, {
		headers: { accept: "image/*", "user-agent": "Mozilla/5.0 (compatible; FriendAvatarThumbnailer/1.0)" },
		signal: AbortSignal.timeout(TIMEOUT_MS),
	});
	if (!response.ok) {throw new Error(`HTTP ${response.status}`);}
	const bytes = Buffer.from(await response.arrayBuffer());
	if (bytes.length > MAX_BYTES) {throw new Error(`larger than ${MAX_BYTES} bytes`);}
	return bytes;
}

function readAvatarUrls(friendsDir) {
	const urls = fs.readdirSync(friendsDir, { recursive: true })
		.filter((name) => /\.mdx?$/i.test(name))
		.map((name) => parseFrontmatter(fs.readFileSync(path.join(friendsDir, name), "utf8")))
		.filter((friend) => friend.visible !== "false")
		.map((friend) => String(friend.imgurl ?? friend.avatar ?? "").trim())
		.filter((url) => /^https?:\/\//i.test(url));
	return [...new Set(urls)].sort();
}

async function main() {
	const contentDir = path.resolve(blogRoot, process.env.CONTENT_DIR || "content");
	const urls = readAvatarUrls(path.join(contentDir, "friends"));
	const previous = fs.existsSync(AVATAR_MANIFEST) ? JSON.parse(fs.readFileSync(AVATAR_MANIFEST, "utf8")) : {};
	const next = {};
	fs.mkdirSync(AVATAR_DIR, { recursive: true });

	const queue = [...urls];
	await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
		while (queue.length) {
			const url = queue.shift();
			try {
				const source = await download(url);
				const small = await shrinkAvatar(source);
				if (!small) {
					console.log(`keep   ${Math.round(source.length / 1024)}K ${url}`);
					continue;
				}
				const file = avatarFileName(url, small);
				fs.writeFileSync(path.join(AVATAR_DIR, file), small);
				next[url] = AVATAR_PUBLIC_PATH + file;
				console.log(`shrink ${Math.round(source.length / 1024)}K -> ${Math.round(small.length / 1024)}K ${url}`);
			} catch (error) {
				// A site that is down for a moment keeps the copy it already had.
				if (previous[url]) {next[url] = previous[url];}
				console.warn(`skip   ${url}: ${error.cause?.code || error.message}`);
			}
		}
	}));

	const used = new Set(Object.values(next).map((file) => path.basename(file)));
	for (const file of fs.readdirSync(AVATAR_DIR)) {
		if (!used.has(file)) {fs.rmSync(path.join(AVATAR_DIR, file));}
	}
	const sorted = Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b)));
	fs.writeFileSync(AVATAR_MANIFEST, `${JSON.stringify(sorted, null, "\t")}\n`);
	console.log(`${used.size} of ${urls.length} avatars use a small copy`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {await main();}
