import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createDb } from "@esports-simulator/db";
import { latestVctResults, publishVctResults } from "@esports-simulator/db/vct";
import { createRouterClient } from "@orpc/server";
import { vctRouter } from "../src/routers/vct";
import { validateVctSnapshot } from "../src/vct/results";
import {
	collectVlrAmericas,
	parseVlrEvent,
	VLR_MAX_BYTES,
} from "../src/vct/vlr";

const page = (id: number) =>
	readFileSync(
		new URL(`./fixtures/vlr-americas-${id}.html.txt`, import.meta.url),
		"utf8",
	);
const brazil = page(3183);
const now = new Date("2026-12-18T02:50:00Z");
const fixtureFetch = (async (url: string | URL | Request) =>
	new Response(page(Number(String(url).match(/matches\/(\d+)\//)?.[1])), {
		headers: { "Content-Type": "text/html" },
	})) as typeof fetch;
const firstStatus = '<div class="ml-status">Completed</div>';
const emptyNote = /<div class="match-item-note">\s*<\/div>/;

test("PostgreSQL migration, conditional cache write and public read adapter", {
	skip: !process.env.TEST_DATABASE_URL,
}, async () => {
	const url = process.env.TEST_DATABASE_URL ?? "";
	const parsed = new URL(url);
	assert.ok(
		["localhost", "127.0.0.1"].includes(parsed.hostname) &&
			parsed.pathname === "/worlds_mvp",
	);
	const db = createDb({ DATABASE_URL: url });
	try {
		const snapshot = await collectVlrAmericas(fixtureFetch, now);
		await publishVctResults(db, "americas", snapshot);
		await publishVctResults(db, "americas", {
			...snapshot,
			collectedAt: new Date(now.getTime() - 1000).toISOString(),
		});
		assert.deepEqual(await latestVctResults(db, "americas"), snapshot);
		const client = createRouterClient(vctRouter, {
			context: { db, session: null, isAdmin: false },
		});
		assert.deepEqual((await client.americas()).snapshot, snapshot);
	} finally {
		await db.$client.query("DELETE FROM vct_results WHERE id = $1", [
			"americas",
		]);
		await db.$client.end();
	}
});

test("real VLR pages keep every series, finished scores and pending finals", () => {
	const swiss = parseVlrEvent(brazil, 3183);
	assert.equal(swiss.count, 34);
	assert.ok(
		swiss.matches.every(
			(m) => m.status === "completed" && m.outcome.kind === "reported-score",
		),
	);
	assert.deepEqual(
		parseVlrEvent(page(3188), 3188).matches.map(({ teams, outcome }) => ({
			teams,
			outcome,
		})),
		[
			{
				teams: ["9z Globant", "LEONES"],
				outcome: { kind: "reported-score", score: [3, 0] },
			},
		],
	);
	const lcq = parseVlrEvent(page(3180), 3180).matches;
	assert.deepEqual(
		lcq.map(({ round, status }) => [round, status]),
		[
			["Round Robin", "completed"],
			["Round Robin", "completed"],
			["Round Robin", "completed"],
			["Grand Final", "upcoming"],
		],
	);
	assert.equal(lcq[3]?.outcome.kind, "unavailable");
});
test("wrong event, changed count, duplicate matches, invalid scores/status/links fail closed", () => {
	assert.throws(() => parseVlrEvent(brazil, 3179));
	assert.throws(() => parseVlrEvent(brazil.replace("(34)", "(35)"), 3183));
	assert.throws(() =>
		parseVlrEvent(brazil.replace("/791702/", "/791701/"), 3183),
	);
	assert.throws(() =>
		parseVlrEvent(
			brazil.replace('href="/791701/', 'href="https://evil.invalid/791701/'),
			3183,
		),
	);
	assert.throws(() =>
		parseVlrEvent(
			brazil.replace(firstStatus, '<div class="ml-status">Unknown</div>'),
			3183,
		),
	);
	assert.throws(() =>
		parseVlrEvent(
			brazil.replace(/(match-item-vs-team-score[^>]*>\s*)2/, "$1bogus"),
			3183,
		),
	);
	assert.throws(() => parseVlrEvent("<h1>Challenge</h1>", 3183));
});
test("live scores remain partial; explicit forfeits have a winner and no map score", () => {
	const live = parseVlrEvent(
		brazil.replace(firstStatus, '<div class="ml-status">LIVE</div>'),
		3183,
	).matches[0];
	assert.equal(live?.status, "live");
	const note = (text: string) =>
		parseVlrEvent(
			brazil.replace(emptyNote, `<div class="match-item-note">${text}</div>`),
			3183,
		).matches[0]?.outcome;
	assert.deepEqual(note("forfeit"), { kind: "forfeit", winner: 0 });
	assert.equal(note("won the series")?.kind, "reported-score");
});
test("collector uses fixed HTTPS URLs, rejects redirects and produces stable content versions", async () => {
	const requests: string[] = [];
	const fetcher = (async (url, options) => {
		requests.push(String(url));
		assert.equal(options?.redirect, "manual");
		assert.ok(options?.signal);
		return fixtureFetch(url, options);
	}) as typeof fetch;
	const first = await collectVlrAmericas(fetcher, now);
	const next = await collectVlrAmericas(
		fixtureFetch,
		new Date(now.getTime() + 300_000),
	);
	assert.equal(first.id, next.id);
	assert.notEqual(first.collectedAt, next.collectedAt);
	assert.equal(requests.length, 6);
	assert.ok(
		requests.every(
			(u) =>
				u.startsWith("https://www.vlr.gg/event/matches/") &&
				u.endsWith("?series_id=all"),
		),
	);
	assert.deepEqual(
		validateVctSnapshot(JSON.parse(JSON.stringify(first))),
		first,
	);
	assert.throws(() =>
		validateVctSnapshot({ ...first, matches: first.matches.slice(1) }),
	);
});
test("upstream errors, non-HTML, oversized bodies and partial event failures reject collection", async () => {
	for (const response of [
		new Response(null, {
			status: 302,
			headers: { Location: "https://example.com/" },
		}),
		new Response("denied", { status: 403 }),
		new Response("{}", { headers: { "Content-Type": "application/json" } }),
		new Response("x".repeat(VLR_MAX_BYTES + 1), {
			headers: { "Content-Type": "text/html" },
		}),
	]) {
		await assert.rejects(
			collectVlrAmericas((async () => response) as typeof fetch, now),
		);
	}
	await assert.rejects(
		collectVlrAmericas(
			(async (url) =>
				String(url).includes("/3183/")
					? fixtureFetch(url)
					: new Response("offline", { status: 503 })) as typeof fetch,
			now,
		),
	);
});
