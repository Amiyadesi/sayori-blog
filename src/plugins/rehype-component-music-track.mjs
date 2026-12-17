/// <reference types="mdast" />
import { h, s } from "hastscript";
import { getBuildLocale } from "../utils/blog-locales.mjs";

const [play, pause, loading, mute, volume, progress] = {
	"zh-CN": ["播放", "暂停", "加载中", "静音", "调整音量", "调整播放进度"],
	"zh-Hant": ["播放", "暫停", "載入中", "靜音", "調整音量", "調整播放進度"],
	en: ["Play", "Pause", "Loading", "Mute", "Volume", "Playback position"],
	ja: ["再生", "一時停止", "読み込み中", "ミュート", "音量", "再生位置"],
	fr: ["Lire", "Mettre en pause", "Chargement", "Couper le son", "Volume", "Position de lecture"],
	ko: ["재생", "일시정지", "불러오는 중", "음소거", "음량", "재생 위치"],
	es: ["Reproducir", "Pausar", "Cargando", "Silenciar", "Volumen", "Posición de reproducción"],
	de: ["Abspielen", "Pausieren", "Lädt", "Stummschalten", "Lautstärke", "Wiedergabeposition"],
	"pt-BR": ["Reproduzir", "Pausar", "Carregando", "Silenciar", "Volume", "Posição de reprodução"],
}[getBuildLocale(process.env.SITE_LANG).id];

function textOrEmpty(value) {
	return typeof value === "string" ? value.trim() : "";
}

/**
 * @param {Record<string, string>} properties
 * @param {import('mdast').RootContent[]} children
 */
export function MusicTrackComponent(properties, children) {
	if (Array.isArray(children) && children.length !== 0) {
		return h(
			"div",
			{ class: "hidden" },
			'Invalid directive. ("music-track" must be a leaf directive)',
		);
	}

	const title = textOrEmpty(properties.title);
	const artist = textOrEmpty(properties.artist);
	const cover = textOrEmpty(properties.cover);
	const netease = textOrEmpty(properties.netease);
	const youtube = textOrEmpty(properties.youtube);
	const link = textOrEmpty(properties.link);

	if (!title || !artist) {
		return h(
			"div",
			{ class: "hidden" },
			'Invalid directive. ("title" and "artist" are required)',
		);
	}

	return h(
		"div",
		{
			class: "music-track-card no-styling paper-note paper-note-plain paper-tape",
			"data-music-track": "",
			"data-paper-tear": "drop",
			"data-state": "idle",
			"data-title": title,
			"data-artist": artist,
			...(cover ? { "data-cover": cover } : {}),
			...(netease ? { "data-netease": netease } : {}),
			...(youtube ? { "data-youtube": youtube } : {}),
			...(link ? { "data-link": link } : {}),
		},
		[
			cover
				? h("img", {
						class: "music-track-cover",
						src: cover,
						alt: "",
						sizes: "44px",
						loading: "lazy",
						decoding: "async",
					})
				: h("span", { class: "music-track-cover", "aria-hidden": "true" }, "♫"),
			h("div", { class: "music-track-meta" }, [
				h("div", { class: "music-track-title" }, title),
				h("div", { class: "music-track-artist" }, artist),
				h("div", { class: "music-track-volume" }, [
					h("button", {
						type: "button",
						"data-music-track-volume-toggle": "",
						"aria-label": mute,
						"aria-pressed": "false",
					}, [
						s("svg", {
							width: 17, height: 17, viewBox: "0 0 24 24",
							fill: "none", stroke: "currentColor", strokeWidth: 1.8,
							strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true",
						}, [
							s("path", { d: "M3 9h4l5-5v16l-5-5H3Z" }),
							s("path", { class: "sound-on", d: "M16 8q3 4 0 8m3-11q6 7 0 14" }),
							s("path", { class: "sound-off", d: "m16 9 6 6m0-6-6 6" }),
						]),
					]),
					h("input", {
						type: "range",
						max: 100,
						value: 70,
						"data-music-track-volume-slider": "",
						"aria-label": volume,
					}),
				]),
				h("div", { class: "music-track-seek" }, [
					h("input", {
						type: "range",
						value: 0,
						disabled: true,
						"data-music-track-progress-slider": "",
						"aria-label": progress,
					}),
					h("span", { class: "music-track-time" }, "0:00 / --:--"),
				]),
			]),
			h("button", {
				type: "button",
				class: "music-track-play",
				"data-music-track-play": "",
				"data-idle": play,
				"data-playing": pause,
				"data-loading": loading,
				"aria-label": `${play} ${title}`,
			}, [
				s("svg", { width: 18, height: 18, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": "true" }, [
					s("path", { class: "play", d: "M6 3 21 12 6 21Z" }),
					s("path", { class: "pause", d: "M5 4h5v16H5zm9 0h5v16h-5z" }),
					s("path", { class: "loading", d: "M2 10h4v4H2zm8 0h4v4h-4zm8 0h4v4h-4z" }),
				]),
			]),
		],
	);
}
