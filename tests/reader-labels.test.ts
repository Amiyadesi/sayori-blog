import assert from "node:assert/strict";
import test from "node:test";

import { commentControls } from "../src/i18n/comment-controls";
import { postActions } from "../src/i18n/post-actions";
import { getFeatureLabels } from "../src/i18n/reader-feedback";
import { blogLocales, extraLocales } from "../src/utils/blog-locales.mjs";
import { getCopyFeedbackMessages } from "../src/utils/copy-feedback";

test("translated articles have localized action, poster, license and metadata text", () => {
	for (const { base } of extraLocales) {
		if (base === "ja") continue; // Japanese has a full dictionary.
		const labels = postActions[base];
		assert.ok(labels, base);
		for (const label of Object.values(labels)) {
			assert.match(label, /\p{L}/u, base);
			assert.doesNotMatch(label, /^(Like|Liked|Likes|Reward|Share|Copy Link|Create Poster|Last edited)$/i);
		}
		assert.notEqual(labels.postLike, labels.postLiked);
	}
});

test("copy feedback, loading controls and persistent music entry use the active edition", () => {
	for (const { id } of blogLocales) {
		const comments = commentControls(id);
		const music = getFeatureLabels(id);
		const copy = getCopyFeedbackMessages(id);
		for (const label of Object.values({ ...comments, ...music, ...copy })) {
			assert.match(label, /\p{L}/u);
		}
		if (id === "en") continue;
		assert.notDeepEqual(comments, commentControls("en"));
		assert.notDeepEqual(music, getFeatureLabels("en"));
		assert.notDeepEqual(copy, getCopyFeedbackMessages("en"));
	}
	assert.equal(getFeatureLabels("pt-BR").music, "Música");
	assert.equal(getCopyFeedbackMessages("fr").success, "Copié");
	assert.equal(getCopyFeedbackMessages("zh-TW").success, "已複製");
	assert.equal(commentControls("ja").load, "コメントを表示");
});
