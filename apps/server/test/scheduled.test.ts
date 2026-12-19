import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { URL } from "node:url";
import { Response } from "miniflare";
import { createTestRuntime } from "./runtime";

const page = (url: string) =>
	readFileSync(
		new URL(
			`../../../packages/api/test/fixtures/vlr-americas-${url.match(/matches\/(\d+)\//)?.[1]}.html.txt`,
			import.meta.url,
		),
		"utf8",
	);

test("the scheduled Worker stores VLR results even when the other sources fail", async () => {
	const mf = await createTestRuntime(undefined, ({ url }) =>
		new URL(url).hostname === "www.vlr.gg"
			? new Response(page(url), {
					headers: { "Content-Type": "text/html" },
				})
			: new Response("unavailable", { status: 503 }),
	);
	try {
		const worker = await mf.getWorker();
		const { outcome } = await worker.scheduled({ cron: "*/5 * * * *" });
		assert.equal(outcome, "exception");
		const response = await mf.dispatchFetch(
			"http://localhost/rpc/vct/americas",
			{
				method: "POST",
				headers: { "content-type": "application/json" },
				body: '{"json":{}}',
			},
		);
		assert.equal(response.status, 200);
		assert.match(await response.text(), /"id":"vlr-americas-[a-f0-9]{64}"/);
	} finally {
		await mf.dispose();
	}
});
