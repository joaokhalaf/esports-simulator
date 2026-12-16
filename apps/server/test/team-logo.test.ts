import assert from "node:assert/strict";
import test from "node:test";
import { teamLogo } from "../src/team-logo";

const reply = (status: number, type: string) =>
	(async () =>
		new Response(status === 302 ? null : "logo", {
			status,
			headers: { "Content-Type": type, Location: "https://example.com/" },
		})) as typeof fetch;

test("team logos are copied from the official source only", async () => {
	const asked: string[] = [];
	const ok = await teamLogo("1704714951336_KC.png", async (url) => {
		asked.push(String(url));
		return new Response("logo", { headers: { "Content-Type": "image/png" } });
	});
	assert.equal(ok.status, 200);
	assert.equal(ok.headers.get("content-type"), "image/png");
	assert.match(ok.headers.get("cache-control") ?? "", /max-age/);
	assert.deepEqual(asked, [
		"https://static.lolesports.com/teams/1704714951336_KC.png",
	]);
	const generic = await teamLogo("2g.png", reply(200, "binary/octet-stream"));
	assert.equal(generic.headers.get("content-type"), "image/png");
	for (const file of ["../secret.png", "a/b.png", "x.svg", ".png", "a.png?x"])
		assert.equal((await teamLogo(file, reply(200, "image/png"))).status, 404);
	assert.equal((await teamLogo("a.png", reply(200, "text/html"))).status, 404);
	assert.equal((await teamLogo("a.png", reply(302, "image/png"))).status, 404);
	const down = await teamLogo("a.png", async () => {
		throw new Error("offline");
	});
	assert.equal(down.status, 502);
});
