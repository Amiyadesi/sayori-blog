import assert from "node:assert/strict";
import { test } from "node:test";

import { musicTrackCopy } from "../src/i18n/music-track.mjs";
import { MusicTrackComponent } from "../src/plugins/rehype-component-music-track.mjs";
import { musicPlayerStore } from "../src/stores/musicPlayerStore";
import { blogLocales } from "../src/utils/blog-locales.mjs";

class AudioStub extends EventTarget {
	private source = "";
	sources: string[] = [];
	get src() {
		return this.source;
	}
	set src(value: string) {
		this.sources.push(value);
		this.source = value;
	}
	preload = "";
	volume = 1;
	muted = false;
	loop = false;
	paused = true;
	currentTime = 0;
	duration = 180;
	playCount = 0;
	load() {}
	removeAttribute(name: string) {
		assert.equal(name, "src");
		this.source = "";
	}
	async play() {
		this.playCount++;
		this.paused = false;
		this.dispatchEvent(new Event("play"));
	}
	pause() {
		if (this.paused) return;
		this.paused = true;
		this.dispatchEvent(new Event("pause"));
	}
}

test("music stays paused when late media data arrives, and reopens idle after closing", async () => {
	const window = Object.assign(new EventTarget(), {
		location: { search: "?music=netease" },
	});
	const saved = new Map<string, string>();
	Object.assign(globalThis, {
		window,
		document: new EventTarget(),
		Audio: AudioStub,
		localStorage: {
			getItem: (key: string) => saved.get(key) ?? null,
			setItem: (key: string, value: string) => saved.set(key, value),
		},
	});
	try {
		await musicPlayerStore.initialize();
		const audio = musicPlayerStore.getAudio() as unknown as AudioStub;
		assert.equal(
			audio.src,
			"",
			"opening the player must not start media requests",
		);
		musicPlayerStore.playTrack({
			id: 99,
			title: "Test",
			artist: "Test",
			cover: "",
			url: "/test.mp3",
			duration: 180,
		});
		assert.equal(audio.src, "/test.mp3");
		musicPlayerStore.pause();
		audio.dispatchEvent(new Event("loadeddata"));
		assert.equal(
			audio.playCount,
			0,
			"late data must not undo the reader's pause",
		);
		assert.equal(musicPlayerStore.getState().willAutoPlay, false);
		musicPlayerStore.play();
		assert.equal(musicPlayerStore.getState().isPlaying, true);
		musicPlayerStore.playTrack({
			id: 100,
			title: "Fallback",
			artist: "Test",
			cover: "",
			url: "/fallback.mp3",
			youtube: "CAL4WMpBNs0",
			duration: 180,
		});
		audio.dispatchEvent(new Event("loadeddata"));
		audio.dispatchEvent(new Event("error"));
		assert.equal(musicPlayerStore.getState().externalProvider, "youtube");
		assert.equal(
			musicPlayerStore.getState().isPlaying,
			true,
			"a real playback error can still switch to the existing fallback",
		);
		musicPlayerStore.playTrack({
			id: 100,
			title: "Embed",
			artist: "Test",
			cover: "",
			url: "",
			youtube: "CAL4WMpBNs0",
			duration: 180,
		});
		assert.equal(musicPlayerStore.getState().externalProvider, "youtube");
		musicPlayerStore.destroy();
		assert.ok(
			audio.sources.every(Boolean),
			"clearing audio must remove src, not load the current document as media",
		);
		assert.equal(musicPlayerStore.getState().isPlaying, false);
		assert.equal(musicPlayerStore.getState().isLoading, false);
		assert.equal(musicPlayerStore.getState().willAutoPlay, false);
		assert.equal(musicPlayerStore.getState().externalPlayerUrl, "");
		await musicPlayerStore.initialize();
		assert.equal(musicPlayerStore.getAudio()?.src, "");
		assert.equal(musicPlayerStore.getState().isPlaying, false);
	} finally {
		musicPlayerStore.destroy();
		for (const key of ["window", "document", "Audio", "localStorage"])
			Reflect.deleteProperty(globalThis, key);
	}
});

test("single-track repeat replays ended inline tracks and stops when disabled", async () => {
	const window = Object.assign(new EventTarget(), {
		location: { search: "?music=netease" },
	});
	const saved = new Map<string, string>();
	Object.assign(globalThis, {
		window,
		document: new EventTarget(),
		Audio: AudioStub,
		localStorage: {
			getItem: (key: string) => saved.get(key) ?? null,
			setItem: (key: string, value: string) => saved.set(key, value),
		},
	});
	try {
		await musicPlayerStore.initialize();
		const audio = musicPlayerStore.getAudio() as unknown as AudioStub;
		musicPlayerStore.setRepeatMode(1);
		assert.equal(audio.loop, true);

		musicPlayerStore.playTrack({
			id: 201,
			title: "Inline Loop",
			artist: "Amiya",
			cover: "",
			url: "/inline-loop.mp3",
			duration: 95,
		});
		audio.dispatchEvent(new Event("loadeddata"));
		assert.equal(musicPlayerStore.getState().isPlaying, true);
		assert.equal(audio.loop, true);

		audio.currentTime = 94.5;
		const playsBeforeEnd = audio.playCount;
		audio.dispatchEvent(new Event("ended"));
		assert.equal(audio.currentTime, 0);
		assert.equal(audio.playCount, playsBeforeEnd + 1);
		assert.equal(musicPlayerStore.getState().isPlaying, true);

		musicPlayerStore.setRepeatMode(0);
		assert.equal(audio.loop, false);
		audio.currentTime = 95;
		audio.paused = true;
		audio.dispatchEvent(new Event("ended"));
		assert.equal(musicPlayerStore.getState().isPlaying, false);
		assert.equal(musicPlayerStore.getState().currentSong.title, "Inline Loop");
	} finally {
		musicPlayerStore.destroy();
		for (const key of ["window", "document", "Audio", "localStorage"])
			Reflect.deleteProperty(globalThis, key);
	}
});

test("inline music track component renders all 9 locales with loop, collapse and volume controls", () => {
	const previousLang = process.env.SITE_LANG;
	try {
		assert.equal(Object.keys(musicTrackCopy).length, blogLocales.length);
		for (const locale of blogLocales) {
			process.env.SITE_LANG = locale.build;
			const tree = MusicTrackComponent(
				{
					title: "Paper Crown",
					artist: "Galaxy Fish",
					netease: "3343165734",
				},
				[],
			);
			const copy = musicTrackCopy[locale.id];
			const html = JSON.stringify(tree);
			assert.equal(tree.properties?.["data-collapsed"], undefined);
			assert.ok(html.includes(copy.loop), `${locale.id} missing loop label`);
			assert.ok(html.includes(copy.collapse), `${locale.id} missing collapse label`);
			assert.ok(html.includes(copy.expand), `${locale.id} missing expand label`);
			assert.ok(html.includes(copy.volumeTrigger), `${locale.id} missing volume trigger label`);
			assert.ok(html.includes(copy.mute), `${locale.id} missing mute label`);
			assert.ok(html.includes(copy.unmute), `${locale.id} missing unmute label`);
			assert.ok(html.includes(copy.progress), `${locale.id} missing progress label`);
		}
	} finally {
		if (previousLang === undefined) delete process.env.SITE_LANG;
		else process.env.SITE_LANG = previousLang;
	}
});
