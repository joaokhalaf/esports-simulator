import { z } from "zod";

const SITE = "https://lolesports.com";
const ENDPOINT = `${SITE}/api/gql`;
let operationId =
	"e4da9fd0ab89ecdb783912d74799688d1f52f1edc9b87497d3409c74d9b4291a";

async function read(url: string, init?: RequestInit) {
	const response = await fetch(url, {
		...init,
		signal: AbortSignal.timeout(12000),
	});
	if (!response.ok)
		throw new Error(`LoL Esports respondeu HTTP ${response.status}.`);
	const body = await response.text();
	if (body.length > 8_000_000)
		throw new Error("Resposta da Riot excedeu o tamanho esperado.");
	return body;
}

// Read the site's public manifest; never execute downloaded JavaScript.
async function discoverOperation() {
	const html = await read(`${SITE}/pt-BR/`);
	const scripts = [
		...html.matchAll(
			/<script[^>]+src="(\/_next\/static\/chunks\/[\w.-]+\.js)"/g,
		),
	]
		.map((m) => m[1])
		.filter((s): s is string => !!s)
		.slice(0, 60);
	const chunks = await Promise.all(
		scripts.map(async (path) => read(`${SITE}${path}`)),
	);
	const candidates = new Set<string>();
	for (const chunk of chunks)
		for (const m of chunk.matchAll(/"(static\/chunks\/[\w.-]+\.js)"/g))
			if (m[1]) candidates.add(m[1]);
	for (const path of [...candidates].slice(0, 40)) {
		const content = await read(`${SITE}/_next/${path}`);
		if (!content.includes("apollo-persisted-query-manifest")) continue;
		const id = content.match(/"id":"([a-f0-9]{64})","name":"homeEvents"/)?.[1];
		if (id) {
			operationId = id;
			return;
		}
	}
	throw new Error(
		"O site alterou o manifesto de consultas. A importação precisa ser atualizada.",
	);
}

async function query(variables: Record<string, unknown>): Promise<unknown> {
	const url = new URL(ENDPOINT);
	url.searchParams.set("operationName", "homeEvents");
	url.searchParams.set(
		"variables",
		JSON.stringify({ hl: "pt-BR", ...variables }),
	);
	url.searchParams.set(
		"extensions",
		JSON.stringify({
			persistedQuery: { version: 1, sha256Hash: operationId },
		}),
	);
	return JSON.parse(
		await read(url.toString(), {
			headers: {
				"content-type": "application/json",
				"apollographql-client-name": "Esports Web",
				"apollographql-client-version": "1.0",
			},
		}),
	);
}

const errorsSchema = z.object({
	errors: z
		.array(
			z.object({
				extensions: z.object({ code: z.string().optional() }).optional(),
			}),
		)
		.optional(),
});

/** Runs the public events query of lolesports.com, which covers LoL and Valorant. */
export async function homeEvents(variables: Record<string, unknown>) {
	const payload = await query(variables);
	if (
		errorsSchema
			.parse(payload)
			.errors?.some((e) => e.extensions?.code?.startsWith("PERSISTED_QUERY"))
	) {
		await discoverOperation();
		return query(variables);
	}
	return payload;
}

const homeEventsSchema = z.object({
	data: z.object({
		esports: z.object({
			events: z.array(
				z.object({
					id: z.string(),
					startTime: z.string(),
					state: z.string(),
					tournament: z.object({ id: z.string() }),
					matchTeams: z
						.array(
							z.object({
								teamId: z.string(),
								name: z.string(),
								code: z.string(),
								image: z.string().nullable(),
								result: z.object({ gameWins: z.number() }).nullable(),
							}),
						)
						.length(2),
					match: z.object({ strategy: z.object({ count: z.number() }) }),
				}),
			),
			pages: z.object({
				older: z.string().nullable(),
				newer: z.string().nullable(),
			}),
		}),
	}),
});

/** Reads a full homeEvents page. Slots without a team yet become null. */
export function parseHomeEvents(payload: unknown) {
	const { events, pages } = homeEventsSchema.parse(payload).data.esports;
	if (pages.older || pages.newer)
		throw new Error("A fonte devolveu uma lista parcial de partidas.");
	return events.map((event) => ({
		id: event.id,
		tournamentId: event.tournament.id,
		startTime: event.startTime,
		bestOf: event.match.strategy.count,
		state: event.state,
		teams: event.matchTeams.map(({ teamId, name, code, image }) =>
			teamId === "0"
				? null
				: {
						sourceId: teamId,
						name,
						code,
						image: (image ?? "").replace(/^http:/, "https:"),
					},
		),
		score: event.matchTeams.map(({ result }) => result?.gameWins ?? 0),
	}));
}
