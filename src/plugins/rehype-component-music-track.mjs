/// <reference types="mdast" />
import { h, s } from "hastscript";
import { getMusicTrackCopy } from "../i18n/music-track.mjs";
import { getBuildLocale } from "../utils/blog-locales.mjs";

function textOrEmpty(value) {
	return typeof value === "string" ? value.trim() : "";
}

/**
 * @param {number} size
 * @param {import('hast').ElementContent[]} children
 * @param {Record<string, string | number>} [extra]
 */
function lineIcon(size, children, extra = {}) {
	return s(
		"svg",
		{
			width: size,
			height: size,
			viewBox: "0 0 24 24",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: 1.8,
			strokeLinecap: "round",
			strokeLinejoin: "round",
			"aria-hidden": "true",
			...extra,
		},
		children,
	);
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

	const copy = getMusicTrackCopy(getBuildLocale(process.env.SITE_LANG).id);

	return h(
		"div",
		{
			class: "music-track-card no-styling",
			role: "region",
			"aria-label": `${copy.region} ${title}`,
			tabindex: "-1",
			"data-music-track": "",
			"data-state": "idle",
			"data-loop": "false",
			"data-muted": "false",
			"data-title": title,
			"data-artist": artist,
			...(cover ? { "data-cover": cover } : {}),
			...(netease ? { "data-netease": netease } : {}),
			...(youtube ? { "data-youtube": youtube } : {}),
			...(link ? { "data-link": link } : {}),
		},
		[
			h(
				"button",
				{
					type: "button",
					class: "music-track-pill",
					"data-music-track-expand": "",
					"aria-expanded": "false",
					"aria-label": `${copy.expand} ${title}`,
					title: copy.expand,
				},
				[
					h("span", { class: "music-track-pill-icon", "aria-hidden": "true" }, [
						lineIcon(
							14,
							[
								s("path", { d: "M9 18V6l11-2v12" }),
								s("circle", { cx: 6.5, cy: 18, r: 2.5 }),
								s("circle", { cx: 17.5, cy: 16, r: 2.5 }),
							],
							{ class: "music-track-note" },
						),
						h("span", { class: "music-track-eq" }, [
							h("i"),
							h("i"),
							h("i"),
						]),
					]),
					h("span", { class: "music-track-pill-title" }, title),
				],
			),
			h("div", { class: "music-track-body" }, [
				h(
					"button",
					{
						type: "button",
						class: cover ? "music-track-play has-cover" : "music-track-play",
						"data-music-track-play": "",
						"data-idle": copy.play,
						"data-playing": copy.pause,
						"data-loading": copy.loading,
						"aria-label": `${copy.play} ${title}`,
						title: copy.play,
					},
					[
						...(cover
							? [
									h("img", {
										class: "music-track-cover",
										src: cover,
										alt: "",
										sizes: "34px",
										loading: "lazy",
										decoding: "async",
									}),
								]
							: []),
						lineIcon(
							16,
							[
								s("path", { class: "play", d: "M7.5 5.5v13l11-6.5Z" }),
								s("path", { class: "pause", d: "M8.5 5.5v13M15.5 5.5v13" }),
								s("path", {
									class: "loading",
									d: "M6 12h.01M12 12h.01M18 12h.01",
									strokeWidth: 2.6,
								}),
							],
							{ strokeWidth: 1.9 },
						),
					],
				),
				h("div", { class: "music-track-info" }, [
					h("div", { class: "music-track-title", title }, title),
					h("div", { class: "music-track-artist", title: artist }, artist),
				]),
				h("div", { class: "music-track-seek" }, [
					h("input", {
						type: "range",
						min: 0,
						max: 100,
						step: 1,
						value: 0,
						disabled: true,
						"data-music-track-progress-slider": "",
						"aria-label": copy.progress,
					}),
					h("span", { class: "music-track-time" }, "0:00 / --:--"),
				]),
				h("div", { class: "music-track-actions" }, [
					h(
						"button",
						{
							type: "button",
							class: "music-track-btn music-track-loop",
							"data-music-track-loop": "",
							"aria-label": copy.loop,
							"aria-pressed": "false",
							title: copy.loop,
						},
						[
							lineIcon(15, [
								s("path", { d: "M17 3l3 3-3 3" }),
								s("path", { d: "M4 11V9a3 3 0 0 1 3-3h13" }),
								s("path", { d: "M7 21l-3-3 3-3" }),
								s("path", { d: "M20 13v2a3 3 0 0 1-3 3H4" }),
								s("path", { d: "M11 10.5 12.2 9.5v5" }),
							]),
						],
					),
					h("div", { class: "music-track-volume", "data-open": "false" }, [
						h(
							"button",
							{
								type: "button",
								class: "music-track-btn music-track-volume-trigger",
								"data-music-track-volume-trigger": "",
								"aria-label": copy.volumeTrigger,
								"aria-expanded": "false",
								"aria-haspopup": "true",
								title: copy.volumeTrigger,
							},
							[
								lineIcon(15, [
									s("path", { d: "M3 9.5h4l5-4.5v14l-5-4.5H3Z" }),
									s("path", {
										class: "sound-on",
										d: "M15.8 8.8a4.8 4.8 0 0 1 0 6.4M18.6 6a8.6 8.6 0 0 1 0 12",
									}),
									s("path", {
										class: "sound-off",
										d: "m16 9.5 5 5m0-5-5 5",
									}),
								]),
							],
						),
						h(
							"div",
							{
								class: "music-track-volume-popover",
								"data-music-track-volume-popover": "",
								hidden: true,
							},
							[
								h(
									"button",
									{
										type: "button",
										class: "music-track-btn music-track-mute",
										"data-music-track-volume-toggle": "",
										"data-mute": copy.mute,
										"data-unmute": copy.unmute,
										"aria-label": copy.mute,
										"aria-pressed": "false",
										title: copy.mute,
									},
									[
										lineIcon(14, [
											s("path", { d: "M3 9.5h4l5-4.5v14l-5-4.5H3Z" }),
											s("path", {
												class: "sound-on",
												d: "M15.8 8.8a4.8 4.8 0 0 1 0 6.4",
											}),
											s("path", {
												class: "sound-off",
												d: "m16 9.5 5 5m0-5-5 5",
											}),
										]),
									],
								),
								h("input", {
									type: "range",
									min: 0,
									max: 100,
									step: 1,
									value: 70,
									"data-music-track-volume-slider": "",
									"aria-label": copy.volume,
								}),
							],
						),
					]),
					h(
						"button",
						{
							type: "button",
							class: "music-track-btn music-track-collapse",
							"data-music-track-collapse": "",
							"aria-expanded": "true",
							"aria-label": copy.collapse,
							title: copy.collapse,
						},
						[
							lineIcon(15, [
								s("path", { d: "M15 9l5-5M15 9h4M15 9V5" }),
								s("path", { d: "M9 15l-5 5M9 15H5M9 15v4" }),
							]),
						],
					),
				]),
			]),
		],
	);
}
