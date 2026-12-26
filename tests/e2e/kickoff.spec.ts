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
			.getByRole("navigation", { name: "Kickoff", exact: true })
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
	await expect(places).toHaveCount(0);
	await page.getByRole("button", { name: "Simular restantes" }).click();
	await expect(page.getByText("31/31")).toBeVisible();
	await expect(places.getByRole("listitem")).toHaveCount(3);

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

test("the podium shows both finalists until the grand final is decided", async ({
	page,
}) => {
	await serveResults(page, null);
	await page.goto("/simulacoes/kickoff");
	await page.getByRole("button", { name: "Simular restantes" }).click();
	const final = series(page, "Grande final");
	const places = page.getByRole("list", { name: "Vagas no Masters Seul" });
	await expect(places.getByText("Campeão", { exact: true })).toBeVisible();
	await final.locator('.sim-team[aria-pressed="true"]').click();
	await expect(places.getByText("Na grande final")).toHaveCount(2);
	await expect(places.getByText("Campeão", { exact: true })).toHaveCount(0);
	for (const name of await final.locator(".sim-name").allTextContents())
		await expect(places).toContainText(name);
	await expect(page.getByText("A definir")).toHaveCount(0);
});

test("following a team draws its way and marks every loss", async ({
	page,
}) => {
	await serveResults(page, null);
	await page.goto("/simulacoes/kickoff");
	const pick = (label: string, team: string) =>
		series(page, label)
			.getByRole("button", { name: `${team} vence` })
			.click();
	await pick("S1·1", "LEVIATÁN");
	await pick("S2·1", "NRG");
	const follow = page.getByRole("button", { name: "Ver trajetória: LEVIATÁN" });
	await follow.click();
	await expect(
		page.getByText("1 vitória e 1 derrota. Próxima série: M1·4."),
	).toBeVisible();
	const lines = page.locator(".path-area > svg path");
	await expect(lines).toHaveCount(2);
	await expect(page.locator(".path-area path[data-lost]")).toHaveCount(1);
	await expect(page.locator(".sim-card[data-traced]")).toHaveCount(3);

	const end = await lines.last().evaluate((path) => {
		if (!(path instanceof SVGPathElement)) throw new Error("no path");
		const { x, y } = path.getPointAtLength(path.getTotalLength());
		const box = path.ownerSVGElement?.getBoundingClientRect();
		return { x: x + (box?.left ?? 0), y: y + (box?.top ?? 0) };
	});
	const row = await series(page, "M1·4")
		.getByRole("button", { name: "LEVIATÁN vence" })
		.boundingBox();
	expect(end.x).toBeCloseTo(row?.x ?? 0, 0);
	expect(end.y).toBeCloseTo((row?.y ?? 0) + (row?.height ?? 0) / 2, 0);

	await follow.click();
	await expect(lines).toHaveCount(0);

	await page.setViewportSize({ width: 390, height: 844 });
	await follow.click();
	await expect(
		page.getByRole("heading", { name: "Chave do meio" }),
	).toBeVisible();
	await expect(series(page, "M1·4")).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
		390,
	);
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
	await expect(page.getByText(/Resultados oficiais/)).toHaveCount(0);

	await serveResults(page, {
		...openingResults(),
		collectedAt: "2026-12-01T12:00:00.000Z",
	});
	await page.reload();
	await expect(page.getByText(/Resultados oficiais atrasados/)).toBeVisible();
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
