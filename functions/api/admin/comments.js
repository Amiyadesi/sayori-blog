import {
	fromBase64Url,
	handleError,
	json,
	requireAdmin,
	requireSameOrigin,
	signValue,
	toBase64Url,
} from "../../_lib/admin.js";
import {
	hashValue,
	lookupIpInfo,
	normalizeIpInfoResponse,
} from "../../_lib/analytics.js";
import {
	forwardTwikoo,
	getTwikooAdminToken,
	readTwikooJson,
} from "../../_lib/twikoo.js";

const DEFAULT_PER_PAGE = 80;
const MAX_PER_PAGE = 100;
const MAX_PAGES = 5;
const MODERATION_STATES = new Set(["pending", "approved", "rejected", "manual_review"]);
const MODERATION_FILTERS = { queue: "MODERATION_QUEUE", rejected: "MODERATION_REJECTED" };
const COMMENT_ACTION_TOKEN_MAX_AGE_SECONDS = 60 * 60;
const COMMENT_ID_PATTERN = /^[A-Za-z0-9_-]{6,128}$/;
const QUESTION_PATTERN =
	/[?？]|(吗|怎么|如何|为什么|为啥|啥|什么|有没有|能不能|可不可以|是否|怎样|哪里|哪位|请问)/;
const EMPTY_IP_REVIEW = Object.freeze({
	present: false,
	maskedIp: "",
	countryCode: "",
	countryName: "",
	flag: "",
	region: "",
	city: "",
	asn: "",
	organization: "",
	isp: "",
	connectionType: "",
	isVpn: false,
	isProxy: false,
	isTor: false,
	isThreat: false,
	riskScore: 0,
	riskLevel: "unknown",
	riskLabels: [],
	riskSignalsKnown: false,
	source: "none",
});

function clampInteger(value, fallback, min, max) {
	const number = Number.parseInt(value, 10);
	if (!Number.isFinite(number)) return fallback;
	return Math.min(Math.max(number, min), max);
}

export function normalizeCommentQuery(url) {
	const search = url.searchParams;
	return {
		per: clampInteger(search.get("per"), DEFAULT_PER_PAGE, 1, MAX_PER_PAGE),
		pages: clampInteger(search.get("pages"), MAX_PAGES, 1, MAX_PAGES),
	};
}

function decodeEntities(value) {
	return value
		.replace(/&nbsp;/g, " ")
		.replace(/&amp;/g, "&")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'");
}

function stripHtml(value) {
	return decodeEntities(
		String(value || "")
			.replace(/<br\s*\/?>/gi, "\n")
			.replace(/<[^>]+>/g, " ")
			.replace(/\s+/g, " ")
			.trim(),
	);
}

function normalizePath(value) {
	const raw = String(value || "").trim();
	if (!raw) return "";
	let pathname = raw;
	try {
		pathname = new URL(raw).pathname;
	} catch {
		pathname = raw.split("?")[0].split("#")[0];
	}
	if (!pathname.startsWith("/")) pathname = `/${pathname}`;
	return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

export function canonicalCommentPath(value) {
	return normalizePath(value) || "未知页面";
}

function rawCommentId(comment) {
	const value = firstText(comment, ["_id", "id", "commentId"]);
	return COMMENT_ID_PATTERN.test(value) ? value : "";
}

export async function createCommentActionToken(env, commentId, now = Date.now()) {
	if (!env.SESSION_SECRET || !COMMENT_ID_PATTERN.test(String(commentId || ""))) return "";
	const payload = toBase64Url(
		JSON.stringify({
			id: String(commentId),
			exp: Math.floor(now / 1000) + COMMENT_ACTION_TOKEN_MAX_AGE_SECONDS,
		}),
	);
	return `${payload}.${await signValue(env.SESSION_SECRET, payload)}`;
}

async function readCommentActionToken(env, token, now = Date.now()) {
	const parts = String(token || "").split(".");
	if (parts.length !== 2 || !parts[0] || !parts[1] || !env.SESSION_SECRET) {
		throw json({ success: false, error: "评论审核令牌无效或已过期" }, { status: 403 });
	}
	try {
		const [payloadPart, signaturePart] = parts;
		const expected = await signValue(env.SESSION_SECRET, payloadPart);
		if (expected !== signaturePart) throw new Error("signature mismatch");
		const payload = JSON.parse(fromBase64Url(payloadPart));
		if (
			!COMMENT_ID_PATTERN.test(String(payload?.id || "")) ||
			Number(payload.exp || 0) < Math.floor(now / 1000)
		) {
			throw new Error("expired payload");
		}
		return String(payload.id);
	} catch {
		throw json({ success: false, error: "评论审核令牌无效或已过期" }, { status: 403 });
	}
}

function commentStatus(comment) {
	return comment.isSpam === true ? "hidden" : "visible";
}

function sanitizeModeration(meta) {
	if (!MODERATION_STATES.has(meta?.status)) return undefined;
	return {
		status: meta.status,
		manual: meta.manual === true,
		queued: meta.queued === true,
		reviewedAt: Number(meta.reviewedAt) || 0,
		result: meta.result ? {
			verdict: cleanString(meta.result.verdict, 12),
			category: cleanString(meta.result.category, 32),
			reason: cleanString(meta.result.reason, 120),
			model: cleanString(meta.result.model, 160),
			apiError: cleanString(meta.result.api_error, 64),
		} : null,
	};
}

function cleanString(value, maxLength) {
	return String(value || "")
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, maxLength);
}

function firstText(comment, keys) {
	for (const key of keys) {
		const value = key
			.split(".")
			.reduce((current, part) => current?.[part], comment);
		if (typeof value === "string" && value.trim()) {
			return value.trim();
		}
		if (typeof value === "number") {
			return String(value);
		}
	}
	return "";
}

export function getCommentIp(comment) {
	const value = firstText(comment, [
		"ip",
		"ipAddress",
		"clientIp",
		"remoteAddress",
		"headers.cf-connecting-ip",
		"headers.x-real-ip",
	]);
	if (!value) return "";
	const first = value.split(",")[0].trim();
	return /^[0-9a-fA-F:.]+$/.test(first) ? first.slice(0, 80) : "";
}

export function maskIp(ip) {
	const value = cleanString(ip, 80);
	if (/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) {
		const parts = value.split(".");
		return `${parts[0]}.${parts[1]}.${parts[2]}.x`;
	}
	if (/^[0-9a-fA-F:]+$/.test(value) && value.includes(":")) {
		const parts = value.split(":").filter(Boolean);
		return [...parts.slice(0, 4), "xxxx", "xxxx", "xxxx", "xxxx"].join(":");
	}
	return "";
}

function flagFromCountry(countryCode) {
	const code = cleanString(countryCode, 2).toUpperCase();
	if (!/^[A-Z]{2}$/.test(code)) return "";
	try {
		return String.fromCodePoint(
			...code.split("").map((char) => 127397 + char.charCodeAt(0)),
		);
	} catch {
		return "";
	}
}

function boolValue(value) {
	return value === true || value === 1 || value === "1" || value === "true";
}

function normalizeCommentIpHints(comment) {
	const info = normalizeIpInfoResponse({
		location: {
			country: {
				code: firstText(comment, ["country", "countryCode", "country_code"]),
				name: firstText(comment, ["countryName", "country_name"]),
			},
			region: firstText(comment, ["region", "province"]),
			city: firstText(comment, ["city"]),
		},
		network: {
			asn: firstText(comment, ["asn", "AS"]),
			organization: firstText(comment, ["organization", "org"]),
			isp: firstText(comment, ["isp"]),
			type: firstText(comment, ["connectionType", "type"]),
		},
		security: {
			is_vpn: boolValue(comment.isVpn || comment.is_vpn || comment.vpn),
			is_proxy: boolValue(comment.isProxy || comment.is_proxy || comment.proxy),
			is_tor: boolValue(comment.isTor || comment.is_tor || comment.tor),
			is_threat: boolValue(comment.isThreat || comment.is_threat || comment.threat),
		},
	});
	return withRiskFields(info);
}

function withRiskFields(info) {
	const flags = {
		isVpn: Boolean(info.isVpn),
		isProxy: Boolean(info.isProxy),
		isTor: Boolean(info.isTor),
		isThreat: Boolean(info.isThreat),
	};
	if (info.riskSignalsKnown === false) {
		return {
			...info,
			...flags,
			flag: flagFromCountry(info.countryCode),
			riskScore: null,
			riskLevel: "unknown",
			riskLabels: [],
			riskSignalsKnown: false,
		};
	}
	let score = 0;
	if (flags.isThreat) score += 80;
	if (flags.isTor) score += 70;
	if (flags.isProxy) score += 45;
	if (flags.isVpn) score += 35;
	const networkText = `${info.connectionType || ""} ${info.organization || ""}`.toLowerCase();
	if (/(hosting|datacenter|data center|cloud|vps)/.test(networkText)) score += 15;
	score = Math.min(score, 100);
	const labels = [];
	if (flags.isVpn) labels.push("VPN");
	if (flags.isProxy) labels.push("Proxy");
	if (flags.isTor) labels.push("Tor");
	if (flags.isThreat) labels.push("Threat");
	if (info.connectionType) labels.push(info.connectionType);
	return {
		...info,
		flag: flagFromCountry(info.countryCode),
		riskScore: score,
		riskLevel:
			score >= 70 ? "high" : score >= 35 ? "medium" : score > 0 ? "low" : "normal",
		riskLabels: labels,
		riskSignalsKnown: true,
	};
}

export function buildIpReview(comment, enrichedInfo = null) {
	const ip = getCommentIp(comment);
	if (!ip) return { ...EMPTY_IP_REVIEW };
	const hinted = withRiskFields(enrichedInfo || normalizeCommentIpHints(comment));
	return {
		present: true,
		maskedIp: maskIp(ip),
		countryCode: cleanString(hinted.countryCode, 12),
		countryName: cleanString(hinted.countryName, 80),
		flag: cleanString(hinted.flag, 8),
		region: cleanString(hinted.region, 120),
		city: cleanString(hinted.city, 120),
		asn: cleanString(hinted.asn, 40),
		organization: cleanString(hinted.organization, 160),
		isp: cleanString(hinted.isp, 160),
		connectionType: cleanString(hinted.connectionType, 80),
		isVpn: Boolean(hinted.isVpn),
		isProxy: Boolean(hinted.isProxy),
		isTor: Boolean(hinted.isTor),
		isThreat: Boolean(hinted.isThreat),
		riskScore:
			hinted.riskSignalsKnown === false
				? null
				: Number(hinted.riskScore || 0),
		riskLevel: hinted.riskLevel || "normal",
		riskLabels: Array.isArray(hinted.riskLabels)
			? hinted.riskLabels.map((item) => cleanString(item, 40)).filter(Boolean)
			: [],
		riskSignalsKnown: hinted.riskSignalsKnown !== false,
		source: cleanString(hinted.source || (enrichedInfo ? "ipinfo" : "twikoo"), 32),
	};
}

export function sanitizeComment(comment, enrichedInfo = null, actionToken = "") {
	const text = stripHtml(comment.commentText || comment.comment);
	const email = String(comment.mail || comment.email || "").trim().slice(0, 160);
	return {
		url: canonicalCommentPath(comment.url),
		nick: String(comment.nick || "匿名").slice(0, 80),
		email,
		commentText: text.slice(0, 500),
		created: Number(comment.created || 0),
		status: commentStatus(comment),
		moderation: sanitizeModeration(comment.moderation),
		isQuestion: QUESTION_PATTERN.test(text),
		ipReview: buildIpReview(comment, enrichedInfo),
		...(actionToken ? { actionToken } : {}),
	};
}

function sortByCreatedDesc(items) {
	return items.sort((a, b) => Number(b.created || 0) - Number(a.created || 0));
}

async function requestTwikooAdmin(env, payload) {
	const token = getTwikooAdminToken(env);
	if (!token) {
		throw json(
			{
				success: false,
				error: "Cloudflare 缺少 TWIKOO_ADMIN_PASSWORD，不能读取 Twikoo 评论统计",
			},
			{ status: 500 },
		);
	}
	const response = await forwardTwikoo(env, {
		...payload,
		accessToken: token,
	});
	const data = await readTwikooJson(response);
	if (!response.ok || !data || (data.code && data.code !== 0)) {
		throw json(
			{
				success: false,
				error: data?.message || `Twikoo 管理接口请求失败：${response.status}`,
			},
			{ status: 502 },
		);
	}
	return data;
}

async function sanitizeAdminComment(env, comment, enrichedInfo = null) {
	return sanitizeComment(comment, enrichedInfo, await createCommentActionToken(env, rawCommentId(comment)));
}

async function enrichCommentIpReviews(env, comments) {
	if (!env.SAYORI_ANALYTICS_DB || !env.ANALYTICS_HASH_SECRET) {
		return Promise.all(comments.map((comment) => sanitizeAdminComment(env, comment)));
	}
	const enriched = [];
	for (const comment of comments) {
		const ip = getCommentIp(comment);
		if (!ip) {
			enriched.push(await sanitizeAdminComment(env, comment));
			continue;
		}
		try {
			const ipHash = await hashValue(env.ANALYTICS_HASH_SECRET, `ip:${ip}`);
			const info = await lookupIpInfo(env, ip, ipHash, Date.now(), null);
			enriched.push(await sanitizeAdminComment(env, comment, info));
		} catch {
			enriched.push(await sanitizeAdminComment(env, comment));
		}
	}
	return enriched;
}

async function loadAdminComments(env, query) {
	const firstPage = await requestTwikooAdmin(env, {
		event: "COMMENT_GET_FOR_ADMIN",
		per: query.per,
		page: 1,
	});
	const total = Number(firstPage.count || 0);
	const pageCount = Math.min(query.pages, Math.max(1, Math.ceil(total / query.per)));
	const remainingPages = [];
	for (let page = 2; page <= pageCount; page += 1) {
		remainingPages.push(
			requestTwikooAdmin(env, {
				event: "COMMENT_GET_FOR_ADMIN",
				per: query.per,
				page,
			}),
		);
	}
	const results = [firstPage, ...(await Promise.all(remainingPages))];
	const rawComments = results.flatMap((result) => result.data || []);
	return {
		total,
		comments: await enrichCommentIpReviews(env, rawComments),
	};
}

async function loadTypedCount(env, type) {
	const result = await requestTwikooAdmin(env, {
		event: "COMMENT_GET_FOR_ADMIN",
		per: 1,
		page: 1,
		type,
	});
	return Number(result.count || 0);
}

function summarizeTopPages(comments) {
	const pages = new Map();
	for (const comment of comments) {
		const current = pages.get(comment.url) || {
			url: comment.url,
			count: 0,
			questionCount: 0,
			latestCreated: 0,
		};
		current.count += 1;
		if (comment.isQuestion) current.questionCount += 1;
		current.latestCreated = Math.max(current.latestCreated, comment.created || 0);
		pages.set(comment.url, current);
	}
	return Array.from(pages.values())
		.sort((a, b) => b.count - a.count || b.latestCreated - a.latestCreated)
		.slice(0, 10);
}

export function buildCommentStats(total, visible, hidden, comments) {
	const sorted = sortByCreatedDesc([...comments]);
	const recentQuestions = sorted.filter((comment) => comment.isQuestion).slice(0, 10);
	const riskyComments = sorted
		.filter((comment) => comment.ipReview?.riskScore > 0 || comment.ipReview?.present)
		.sort((a, b) => (b.ipReview?.riskScore || 0) - (a.ipReview?.riskScore || 0) || b.created - a.created)
		.slice(0, 20);
	return {
		success: true,
		summary: {
			total,
			visible,
			hidden,
			loaded: comments.length,
			questionCount: comments.filter((comment) => comment.isQuestion).length,
			ipReviewed: comments.filter((comment) => comment.ipReview?.present).length,
			ipRisky: comments.filter((comment) => (comment.ipReview?.riskScore || 0) >= 35).length,
			sampled: comments.length < total,
		},
		topPages: summarizeTopPages(comments),
		recentQuestions,
		riskyComments,
		recentComments: sorted.slice(0, 20),
	};
}

export async function onRequestGet(context) {
	try {
		await requireAdmin(context.request, context.env);
		const url = new URL(context.request.url);
		const query = normalizeCommentQuery(url);
		const filter = url.searchParams.get("moderation");
		if (Object.hasOwn(MODERATION_FILTERS, filter)) {
			const page = clampInteger(url.searchParams.get("page"), 1, 1, 10000);
			const list = await requestTwikooAdmin(context.env, {
				event: "COMMENT_GET_FOR_ADMIN", type: MODERATION_FILTERS[filter], per: 20, page,
			});
			return json({
				success: true, page, more: page * 20 < Number(list.count || 0),
				comments: await enrichCommentIpReviews(context.env, list.data || []),
			});
		}
		const [{ total, comments }, visible, hidden, moderation] = await Promise.all([
			loadAdminComments(context.env, query),
			loadTypedCount(context.env, "VISIBLE"),
			loadTypedCount(context.env, "HIDDEN"),
			requestTwikooAdmin(context.env, { event: "MODERATION_STATUS" }).catch(() => null),
		]);
		return json({
			...buildCommentStats(total, visible, hidden, comments),
			moderation: moderation?.date ? {
				enabled: moderation.enabled === true,
				configured: moderation.queueConfigured === true,
				date: cleanString(moderation.date, 10),
				openai: { calls: Number(moderation.openai?.calls) || 0, failures: Number(moderation.openai?.failures) || 0 },
				groq: { calls: Number(moderation.groq?.calls) || 0, failures: Number(moderation.groq?.failures) || 0 },
			} : null,
		});
	} catch (error) {
		return handleError(error);
	}
}

export async function onRequestPost(context) {
	try {
		await requireAdmin(context.request, context.env);
		requireSameOrigin(context.request);
		const body = await context.request.json().catch(() => null);
		const action = String(body?.action || "").trim().toLowerCase();
		if (action === "enable") {
			if (typeof body.enabled !== "boolean") {
				throw json({ success: false, error: "审核开关无效" }, { status: 400 });
			}
			await requestTwikooAdmin(context.env, { event: "MODERATION_ENABLE", enabled: body.enabled });
			return json({ success: true, enabled: body.enabled });
		}
		if (!["delete", "keep", "reject", "review"].includes(action)) {
			throw json({ success: false, error: "不支持的审核操作" }, { status: 400 });
		}
		const commentId = await readCommentActionToken(context.env, body?.actionToken);
		const event = {
			delete: "COMMENT_DELETE_FOR_ADMIN",
			keep: "COMMENT_SET_FOR_ADMIN",
			reject: "COMMENT_SET_FOR_ADMIN",
			review: "MODERATION_REVIEW_AGAIN",
		}[action];
		const data = await requestTwikooAdmin(context.env, {
			event,
			id: commentId,
			...(action === "keep" || action === "reject" ? { set: { isSpam: action === "reject" } } : {}),
		});
		if (data.updated?.matchedCount === 0 || data.deleted === 0) {
			throw json({ success: false, error: "评论不存在" }, { status: 404 });
		}
		return json({
			success: true,
			action,
			status: { delete: "deleted", keep: "kept", reject: "rejected", review: "queued" }[action],
			result: action === "delete" ? { deleted: Number(data.deleted || 0) } : undefined,
		});
	} catch (error) {
		return handleError(error);
	}
}
