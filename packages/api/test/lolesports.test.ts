import assert from "node:assert/strict";
import test from "node:test";
import { homeEvents } from "../src/lolesports";

test("the Kickoff source recovers from a changed operation manifest", async () => {
	const original = globalThis.fetch;
	const newHash = "b".repeat(64);
	let queries = 0;
	globalThis.fetch = async (input) => {
		const url = new URL(String(input));
		assert.equal(url.hostname, "lolesports.com");
		if (url.pathname === "/api/gql") {
			queries++;
			if (queries === 1)
				return Response.json({
					errors: [{ extensions: { code: "PERSISTED_QUERY_NOT_IN_LIST" } }],
				});
			assert.equal(
				JSON.parse(url.searchParams.get("extensions") ?? "{}").persistedQuery
					.sha256Hash,
				newHash,
			);
			return Response.json({ data: "events" });
		}
		if (url.pathname === "/pt-BR/")
			return new Response(
				'<script src="/_next/static/chunks/app.js"></script>',
			);
		if (url.pathname.endsWith("app.js"))
			return new Response('Promise.all(["static/chunks/manifest.js"])');
		return new Response(
			`apollo-persisted-query-manifest {"id":"${newHash}","name":"homeEvents"}`,
		);
	};
	try {
		assert.deepEqual(await homeEvents({}), { data: "events" });
		assert.equal(queries, 2);
	} finally {
		globalThis.fetch = original;
	}
});
