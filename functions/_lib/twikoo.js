export function twikooBaseUrl(env) {
	return (env.TWIKOO_BASE_URL || "https://comments.sayori.org").replace(/\/+$/, "");
}

export function getTwikooAdminToken(env) {
	return typeof env.TWIKOO_ADMIN_PASSWORD === "string"
		? env.TWIKOO_ADMIN_PASSWORD.trim()
		: "";
}

export async function forwardTwikoo(env, payload, headers = {}) {
	return fetch(twikooBaseUrl(env), {
		method: "POST",
		headers: {
			"content-type": "application/json",
			accept: "application/json",
			...headers,
		},
		body: JSON.stringify(payload),
	});
}

export async function signedTwikooVisitor(env, request) {
	const secret = env.TWIKOO_CLIENT_IP_SECRET;
	const ip = request.headers.get("cf-connecting-ip");
	if (!secret || !ip || !/^[a-f0-9:.]{3,45}$/i.test(ip)) return {};
	const timestamp = String(Math.floor(Date.now() / 1000));
	const encoder = new TextEncoder();
	const key = await crypto.subtle.importKey(
		"raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
	);
	const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(timestamp + "." + ip));
	return {
		"x-sayori-visitor-ip": ip,
		"x-sayori-visitor-time": timestamp,
		"x-sayori-visitor-signature": Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join(""),
	};
}

export async function readTwikooJson(response) {
	return response.clone().json().catch(() => null);
}
