import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import {
	kickoffFormat,
	kickoffRegions,
	kickoffs,
} from "../../packages/api/src/vct/kickoff";
import type { KickoffSnapshot } from "../../packages/api/src/vct/kickoff-results";

const series = (page: Page, label: string) =>
	page.getByRole("article", { name: new RegExp(`^${label}:`) });

async function serveResults(page: Page, snapshot: KickoffSnapshot | null) {
	await page.route("**/rpc/vct/kickoff", (route) =>
		route.fulfill({
			json: { json: { snapshot, storageAvailable: !!snapshot } },
		}),
	);
}

function openingResults(): KickoffSnapshot {
	return {
		collectedAt: new Date().toISOString(),
		matches: kickoffRegions.flatMap((region) => {
			const teams = kickoffs[region].teams;
			const opening = [
				{ key: "u1-1", pair: [teams[0], teams[1]], state: "completed" },
				{ key: "u1-4", pair: [teams[6], teams[7]], state: "inProgress" },
			] as const;
			return kickoffFormat.series.map(({ key, bestOf }) => {
				const known = opening.find((item) => item.key === key);
				const [a, b] = known?.pair ?? [];
				return {
					id: `${region}-${key}`,
					region,
					startTime: "2027-01-14T20:00:00Z",
					bestOf: bestOf === 5 ? 5 : 3,
					state: known?.state ?? "unstarted",
					teams: a && b ? [a, b] : [null, null],
					score:
						known?.state === "completed" ? [1, 2] : known ? [1, 0] : [0, 0],
				};
			});
		}),
	};
}

test("one tap picks the winner, moves both teams and survives a reload", async ({
	page,
}) => {
	await serveResults(page, null);
	await page.goto("/simulacoes/kickoff");
	await series(page, "S1·1")
		.getByRole("button", { name: "LEVIATÁN vence" })
		.click();
	await expect(series(page, "S2·1")).toContainText("LEVIATÁN");
	await expect(series(page, "M1·1")).toContainText("MIBR");
	await series(page, "S1·1").getByRole("button", { name: "2–1" }).click();
	await page.reload();
	await expect(
		series(page, "S1·1").getByRole("button", { name: "2–1" }),
	).toHaveAttribute("aria-pressed", "true");
	await page.getByRole("link", { name: "EMEA", exact: true }).click();
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(
		"VCT EMEA Kickoff 2027",
	);
	await expect(
		page
			.getByRole("navigation", { name: "Região do Kickoff" })
			.locator('[aria-current="page"]'),
	).toHaveText("EMEA");
	await expect(page.getByText("0/31")).toBeVisible();
});

test("the bracket completes, and changing an early pick can be undone", async ({
	page,
}) => {
	await serveResults(page, null);
	await page.goto("/simulacoes/kickoff?region=emea");
	const places = page.getByRole("list", { name: "Vagas no Masters Seul" });
	await expect(places.getByText("A definir")).toHaveCount(3);
	await page.getByRole("button", { name: "Simular restantes" }).click();
	await expect(page.getByText("31/31")).toBeVisible();
	await expect(places.getByText("A definir")).toHaveCount(0);

	await series(page, "S1·1").locator('.sim-team[aria-pressed="false"]').click();
	await expect(page.getByText(/palpites? que dependiam? desta/)).toBeVisible();
	await expect(page.getByText("31/31")).toBeHidden();
	await page
		.locator("[data-sonner-toast]")
		.getByRole("button", { name: "Desfazer" })
		.click();
	await expect(page.getByText("31/31")).toBeVisible();
	await page.getByRole("button", { name: "Reiniciar" }).click();
	await expect(page.getByText("0/31")).toBeVisible();
});

test("official results are locked and a live series stays open for picks", async ({
	page,
}) => {
	await serveResults(page, openingResults());
	await page.goto("/simulacoes/kickoff");
	const finished = series(page, "S1·1");
	await expect(finished).toContainText("Oficial");
	await expect(
		finished.getByRole("button", { name: "MIBR vence" }),
	).toBeDisabled();
	await expect(series(page, "S2·1")).toContainText("MIBR");
	const live = series(page, "S1·4");
	await expect(live).toContainText("Ao vivo · 1–0");
	await live.getByRole("button", { name: "Sentinels vence" }).click();
	await expect(series(page, "S2·4")).toContainText("Sentinels");
	await expect(page.getByText(/Resultados do LoL Esports/)).toBeVisible();
});

test("the simulation keeps working when results and storage are unavailable", async ({
	page,
}) => {
	await serveResults(page, null);
	await page.addInitScript(() => {
		Storage.prototype.setItem = () => {
			throw new Error("blocked");
		};
	});
	await page.goto("/simulacoes/kickoff");
	await expect(page.getByText(/Resultados oficiais fora do ar/)).toBeVisible();
	await series(page, "S1·4")
		.getByRole("button", { name: "Sentinels vence" })
		.click();
	await expect(page.getByRole("alert")).toContainText(
		"Não foi possível salvar",
	);
	await expect(series(page, "S2·4")).toContainText("Sentinels");
});

test("mobile shows one bracket at a time without page overflow", async ({
	page,
}) => {
	await serveResults(page, null);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/simulacoes/kickoff");
	await expect(
		page.getByRole("heading", { name: "Chave inferior" }),
	).toBeHidden();
	await page.getByRole("button", { name: "Inferior", exact: true }).click();
	await expect(
		page.getByRole("heading", { name: "Chave inferior" }),
	).toBeVisible();
	await expect(
		page.getByRole("heading", { name: "Chave superior" }),
	).toBeHidden();
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= innerWidth,
		),
	).toBe(true);
});

test("qualified teams take the open slots as soon as their finals end", async ({
	page,
}) => {
	const snapshot = JSON.parse(
		readFileSync("packages/api/test/fixtures/vlr-americas.json", "utf8"),
	);
	for (const match of snapshot.matches)
		if (match.eventId === 3180 && match.round === "Grand Final")
			Object.assign(match, {
				status: "completed",
				outcome: { kind: "reported-score", score: [3, 1] },
			});
	await serveResults(page, null);
	await page.route("**/rpc/vct/americas", (route) =>
		route.fulfill({ json: { json: { snapshot, storageAvailable: true } } }),
	);
	await page.goto("/simulacoes/kickoff");
	await expect(series(page, "S1·2")).toContainText("9z Globant");
	await expect(series(page, "S1·3")).toContainText("YFP");
	await expect(page.getByText("Vaga LCQ")).toHaveCount(0);
});
