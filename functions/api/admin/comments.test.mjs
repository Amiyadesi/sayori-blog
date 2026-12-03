import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createSessionCookie } from "../../_lib/admin.js";
import { signedTwikooVisitor } from "../../_lib/twikoo.js";
import {
	buildIpReview,
	buildCommentStats,
	canonicalCommentPath,
	createCommentActionToken,
	getCommentIp,
	maskIp,
	normalizeCommentQuery,
	onRequestGet,
	onRequestPost,
	sanitizeComment,
} from "./comments.js";

describe("admin comment stats", () => {
	it("limits dashboard metadata to the review fields", () => {
		const comment = sanitizeComment({
			isSpam: true,
			moderation: { status: "manual_review", reviewedAt: 123, result: {
				verdict: "review", category: "other", reason: "限流", model: "verified-model",
				api_error: "groq:http_429", raw: "never exposed",
			}, claim: "never exposed" },
		});
		assert.equal(comment.moderation.status, "manual_review");
		assert.equal(comment.moderation.result.apiError, "groq:http_429");
		assert.equal(JSON.stringify(comment).includes("never exposed"), false);
	});

	it("signs only the Cloudflare-set visitor address", async () => {
		const headers = new Headers({ "cf-connecting-ip": "192.0.2.17", "x-sayori-visitor-ip": "192.0.2.18" });
		const request = new Request("https://blog.sayori.org/api/twikoo", { headers });
		assert.deepEqual(await signedTwikooVisitor({}, request), {});
		const signed = await signedTwikooVisitor({ TWIKOO_CLIENT_IP_SECRET: "test-only-visitor-secret" }, request);
		assert.equal(signed["x-sayori-visitor-ip"], "192.0.2.17");
		assert.match(signed["x-sayori-visitor-signature"], /^[a-f0-9]{64}$/);
	});
	it("normalizes comment paths", () => {
		assert.equal(
			canonicalCommentPath("/posts/blog-author-9-questions-answer/"),
			"/posts/blog-author-9-questions-answer",
		);
		assert.equal(
			canonicalCommentPath(
				"https://blog.sayori.org/posts/blog-author-9-questions-answer/",
			),
			"/posts/blog-author-9-questions-answer",
		);
	});

	it("clamps Twikoo admin pagination query values", () => {
		const query = normalizeCommentQuery(
			new URL("https://blog.sayori.org/api/admin/comments?per=500&pages=20"),
		);
		assert.deepEqual(query, { per: 100, pages: 5 });
	});

	it("sanitizes comments for the admin dashboard without exposing raw Twikoo fields", () => {
		const comment = sanitizeComment({
			_id: "comment-id",
			url: "/posts/blog-author-9-questions-answer/",
			nick: "Visitor",
			mail: " visitor@example.com ",
			ip: "203.0.113.10",
			comment: "<p>这个怎么处理？</p>",
			created: 1760000000000,
			isSpam: true,
		});

		assert.equal(comment.url, "/posts/blog-author-9-questions-answer");
		assert.equal(comment.commentText, "这个怎么处理？");
		assert.equal(comment.email, "visitor@example.com");
		assert.equal(comment.status, "hidden");
		assert.equal(comment.isQuestion, true);
		assert.equal(comment.ipReview.present, true);
		assert.equal(comment.ipReview.maskedIp, "203.0.113.x");
		assert.equal(JSON.stringify(comment).includes("203.0.113.10"), false);
		assert.equal(JSON.stringify(comment).includes("comment-id"), false);
	});

	it("builds masked IP review summaries without exposing raw IP", () => {
		const review = buildIpReview({
			ip: "2001:db8:85a3::8a2e:370:7334",
			country: "US",
			region: "California",
			city: "Los Angeles",
			isp: "Example ISP",
			isProxy: true,
		});

		assert.equal(getCommentIp({ ip: "203.0.113.10, 198.51.100.1" }), "203.0.113.10");
		assert.equal(maskIp("203.0.113.10"), "203.0.113.x");
		assert.equal(review.present, true);
		assert.equal(review.maskedIp.startsWith("2001:db8:85a3"), true);
		assert.equal(review.countryCode, "US");
		assert.equal(review.flag, "🇺🇸");
		assert.equal(review.riskLevel, "medium");
		assert.deepEqual(review.riskLabels, ["Proxy"]);
		assert.equal(JSON.stringify(review).includes("7334"), false);
	});

	it("builds aggregate stats from sanitized comments", () => {
		const comments = [
			sanitizeComment({
				_id: "1",
				url: "/posts/a",
				nick: "A",
				comment: "请问可以这样吗？",
				created: 3,
			}),
			sanitizeComment({
				_id: "2",
				url: "/posts/a",
				nick: "B",
				comment: "普通评论",
				created: 2,
			}),
			sanitizeComment({
				_id: "3",
				url: "/posts/b",
				nick: "C",
				comment: "第二个问题？",
				created: 1,
				isSpam: true,
			}),
		];

		const stats = buildCommentStats(10, 8, 2, comments);
		assert.equal(stats.summary.total, 10);
		assert.equal(stats.summary.loaded, 3);
		assert.equal(stats.summary.sampled, true);
		assert.equal(stats.summary.questionCount, 2);
		assert.equal(stats.summary.ipReviewed, 0);
		assert.equal(stats.summary.ipRisky, 0);
		assert.equal(stats.topPages[0].url, "/posts/a");
		assert.equal(stats.topPages[0].count, 2);
		assert.equal(stats.recentQuestions[0].nick, "A");
		assert.equal(stats.recentComments[0].created, 3);
	});

	it("includes risky IP review samples in aggregate stats", () => {
		const comments = [
			sanitizeComment({
				url: "/posts/a",
				nick: "A",
				comment: "普通评论",
				created: 1,
				ip: "203.0.113.10",
				isVpn: true,
			}),
		];

		const stats = buildCommentStats(1, 1, 0, comments);

		assert.equal(stats.summary.ipReviewed, 1);
		assert.equal(stats.summary.ipRisky, 1);
		assert.equal(stats.riskyComments[0].ipReview.maskedIp, "203.0.113.x");
		assert.equal(JSON.stringify(stats).includes("203.0.113.10"), false);
	});

	it("keeps IP.SB-only reviews at unknown risk", () => {
		const review = buildIpReview(
			{ ip: "1.1.1.1" },
			{
				countryCode: "US",
				asn: "AS13335",
				organization: "Cloudflare, Inc.",
				riskSignalsKnown: false,
				source: "ipsb",
			},
		);

		assert.equal(review.riskSignalsKnown, false);
		assert.equal(review.riskScore, null);
		assert.equal(review.riskLevel, "unknown");
		assert.deepEqual(review.riskLabels, []);
		assert.equal(review.source, "ipsb");
	});

	it("creates opaque short-lived action tokens", async () => {
		const token = await createCommentActionToken(
			{ SESSION_SECRET: "test-only-session-secret" },
			"comment-id",
			1_760_000_000_000,
		);
		assert.equal(token.includes("comment-id"), false);
		assert.equal(token.split(".").length, 2);
	});

	it("includes an action token in authenticated comment summaries", async () => {
		const env = {
			SESSION_SECRET: "test-only-session-secret",
			TWIKOO_ADMIN_PASSWORD: "test-only-password",
		};
		const cookie = (await createSessionCookie(env, { login: "Amiyadesi" })).split(";", 1)[0];
		const previousFetch = globalThis.fetch;
		globalThis.fetch = async () =>
			new Response(
				JSON.stringify({
					code: 0,
					count: 1,
					data: [{ _id: "comment-id", comment: "广告", created: 1 }],
				}),
				{ status: 200, headers: { "content-type": "application/json" } },
			);
		try {
			const response = await onRequestGet({
				request: new Request("https://blog.sayori.org/api/admin/comments" , { headers: { cookie } }),
				env,
			});
			const data = await response.json();
			assert.equal(response.status, 200);
			assert.equal(typeof data.recentComments[0].actionToken, "string");
			assert.equal(data.recentComments[0].actionToken.includes("comment-id"), false);
		} finally {
			globalThis.fetch = previousFetch;
		}
	});

	it("routes authenticated approve, reject, review, delete and toggle actions through Twikoo admin", async () => {
		const env = {
			ADMIN_GITHUB_LOGIN: "Amiyadesi",
			SESSION_SECRET: "test-only-session-secret",
			TWIKOO_ADMIN_PASSWORD: "test-only-password",
			TWIKOO_BASE_URL: "https://comments.sayori.org",
		};
		const cookie = (await createSessionCookie(env, { login: "Amiyadesi" })).split(";", 1)[0];
		const payloads = [];
		const previousFetch = globalThis.fetch;
		globalThis.fetch = async (_url, options) => {
			payloads.push(JSON.parse(options.body));
			return new Response(JSON.stringify({ code: 0, deleted: 1 }), {
				status: 200,
				headers: { "content-type": "application/json" },
			});
		};
		try {
			for (const action of ["keep", "delete", "reject", "review", "enable"]) {
				const token = await createCommentActionToken(env, `comment-${action}`);
				const response = await onRequestPost({
					request: new Request("https://blog.sayori.org/api/admin/comments", {
						method: "POST",
						headers: {
							cookie,
							origin: "https://blog.sayori.org",
							"content-type": "application/json",
						},
						body: JSON.stringify({ action, actionToken: token, enabled: false }),
					}),
					env,
				});
				assert.equal(response.status, 200);
				assert.equal((await response.json()).success, true);
			}
		} finally {
			globalThis.fetch = previousFetch;
		}
		assert.deepEqual(payloads.map((payload) => payload.event), [
			"COMMENT_SET_FOR_ADMIN",
			"COMMENT_DELETE_FOR_ADMIN",
			"COMMENT_SET_FOR_ADMIN",
			"MODERATION_REVIEW_AGAIN",
			"MODERATION_ENABLE",
		]);
		assert.deepEqual(payloads[2].set, { isSpam: true });
		assert.equal(payloads[4].enabled, false);
		assert.deepEqual(payloads[0].set, { isSpam: false });
	});

	it("rejects cross-origin comment actions", async () => {
		const env = { SESSION_SECRET: "test-only-session-secret" };
		const cookie = (await createSessionCookie(env, { login: "Amiyadesi" })).split(";", 1)[0];
		const response = await onRequestPost({
			request: new Request("https://blog.sayori.org/api/admin/comments", {
				method: "POST",
				headers: {
					cookie,
					origin: "https://example.com",
					"content-type": "application/json",
				},
				body: JSON.stringify({ action: "delete", actionToken: "invalid" }),
			}),
			env,
		});
		assert.equal(response.status, 403);
	});
});
