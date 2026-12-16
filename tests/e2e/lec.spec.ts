import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import type { LecMatch, LecSnapshot } from "../../packages/api/src/lec/results";
import {
	lecRegular,
	lecSchedule,
	lecTeams,
} from "../../packages/api/src/lec/winter";

const game = (page: Page, home: string, away: string) =>
	page.getByRole("article", { name: `${home} contra ${away}` });
const row = (page: Page, position: number) =>
	page.locator("tbody tr").nth(position - 1);

async function serveResults(page: Page, snapshot: LecSnapshot | null) {
	await page.route("**/rpc/lec/winter", (route) =>
		route.fulfill({
			json: { json: { snapshot, storageAvailable: !!snapshot } },
		}),
	);
}
const source = (id: string) => {
	const team = lecTeams.find((item) => item.id === id);
	if (!team) throw new Error(id);
	const { sourceId, name, code, image } = team;
	return { sourceId, name, code, image };
};
function openingResults(): LecSnapshot {
	return {
		collectedAt: new Date().toISOString(),
		matches: lecRegular.series.map(({ key, slots }, index): LecMatch => {
			const [home, away] = slots.map((slot) =>
				slot.from === "entrant" ? (lecTeams[slot.index]?.id ?? "") : "",
			);
			return {
				id: key,
				startTime: lecSchedule.get(key) ?? "",
				bestOf: 3,
				state:
					index === 0 ? "completed" : index === 1 ? "inProgress" : "unstarted",
				teams: [source(home ?? ""), source(away ?? "")],
				score: index === 0 ? [1, 2] : index === 1 ? [1, 0] : [0, 0],
			};
		}),
	};
}
type Played = [string, number, number, string];
function finishedSplit(): LecSnapshot {
	const { summer }: { summer: { regular: Played[]; playoffs: Played[] } } =
		JSON.parse(
			readFileSync("packages/api/test/fixtures/lec-2026.json", "utf8"),
		);
	return {
		collectedAt: new Date().toISOString(),
		matches: [...summer.regular, ...summer.playoffs].map(
			([home, won, lost, away], index): LecMatch => ({
				id: String(index),
				startTime: new Date(Date.UTC(2027, 0, 15, index)).toISOString(),
				bestOf: index < summer.regular.length ? 3 : 5,
				state: "completed",
				teams: [source(home), source(away)],
				score: [won, lost],
			}),
		),
	};
}

test("a pick moves the table at once and survives a reload", async ({
	page,
}) => {
	await serveResults(page, null);
	await page.goto("/");
	await page.getByRole("button", { name: "League of Legends" }).click();
	await page.getByRole("link", { name: "Simular LEC Winter 2027" }).click();
	await expect(row(page, 1)).toContainText("Karmine Corp");
	const opening = game(page, "Team Vitality", "GIANTX");
	await opening.getByRole("button", { name: "GIANTX vence" }).click();
	await expect(row(page, 1)).toContainText("GIANTX");
	await expect(row(page, 10)).toContainText("Team Vitality");
	await opening.getByRole("button", { name: "2–1" }).click();
	await page.reload();
	await expect(row(page, 1)).toContainText("2–1");
	await page.getByRole("button", { name: /^Semana 2/ }).click();
	await expect(game(page, "Shifters", "SK Gaming")).toBeVisible();
	await expect(opening).toBeHidden();
});

test("playoffs wait for the table, then run to a champion", async ({
	page,
}) => {
	await serveResults(page, null);
	await page.goto("/simulacoes/lec?etapa=playoffs");
	await expect(page.getByText("Faltam 45 jogos")).toBeVisible();
	await expect(
		page
			.getByRole("navigation", { name: "Etapa da LEC" })
			.locator('[aria-current="page"]'),
	).toHaveText("2. Playoffs");
	await expect(page.locator(".sim-team:enabled")).toHaveCount(0);
	await page.getByRole("button", { name: "Simular jogos que faltam" }).click();

	const semi = page.getByRole("article", { name: /^Semifinal 1:/ });
	const choice = page.getByRole("group", { name: /escolhe quem enfrenta/ });
	const third = choice.getByRole("button", { name: /^3º/ });
	const name = (await third.innerText()).split("· ")[1] ?? "";
	await expect(semi).not.toContainText(name);
	await third.click();
	await expect(semi).toContainText(name);

	await page.getByRole("button", { name: "Simular restantes" }).click();
	const places = page.getByRole("list", { name: "Pódio da LEC" });
	await expect(page.getByText("8/8")).toBeVisible();
	await expect(places.getByText("A definir")).toHaveCount(0);

	await semi.locator('.sim-team[aria-pressed="false"]').click();
	await expect(page.getByText("8/8")).toBeHidden();
	await page
		.locator("[data-sonner-toast]")
		.getByRole("button", { name: "Desfazer" })
		.click();
	await expect(page.getByText("8/8")).toBeVisible();
	await page.getByRole("button", { name: "Reiniciar" }).click();
	await expect(page.getByText("0/8")).toBeVisible();
	await page.getByRole("link", { name: "1. Fase de pontos" }).click();
	await expect(page.getByText("45/45")).toBeVisible();
	await expect(
		page.getByRole("link", { name: "Ir para os playoffs" }),
	).toBeVisible();
});

test("official games are locked and a live one stays open", async ({
	page,
}) => {
	await serveResults(page, openingResults());
	await page.goto("/simulacoes/lec");
	const finished = game(page, "Team Vitality", "GIANTX");
	await expect(finished).toContainText("Oficial");
	await expect(
		finished.getByRole("button", { name: "Team Vitality vence" }),
	).toBeDisabled();
	await expect(row(page, 1)).toContainText("GIANTX");
	const live = game(page, "Movistar KOI", "Karmine Corp");
	await expect(live).toContainText("Ao vivo · 1–0");
	await live.getByRole("button", { name: "Movistar KOI vence" }).click();
	await expect(row(page, 1)).toContainText("Movistar KOI");
});

test("a finished split shows the real table, choice and champion", async ({
	page,
}) => {
	await serveResults(page, finishedSplit());
	await page.goto("/simulacoes/lec");
	await expect(row(page, 5)).toContainText("Natus Vincere");
	await expect(row(page, 5)).toContainText("Atrás por % de jogos vencidos");
	await page.getByRole("link", { name: "2. Playoffs" }).click();
	await expect(
		page.getByRole("button", { name: "4º · GIANTX" }),
	).toBeDisabled();
	await expect(
		page.getByRole("list", { name: "Pódio da LEC" }).getByRole("listitem"),
	).toContainText(["G2 Esports", "Movistar KOI", "Karmine Corp"]);
});

test("the LEC keeps working offline and fits a phone", async ({ page }) => {
	await serveResults(page, null);
	await page.addInitScript(() => {
		Storage.prototype.setItem = () => {
			throw new Error("blocked");
		};
	});
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/simulacoes/lec");
	await expect(page.getByText(/Resultados oficiais fora do ar/)).toBeVisible();
	await page.getByRole("button", { name: "Simular restantes" }).click();
	await expect(page.getByRole("alert")).toContainText(
		"Não foi possível salvar",
	);
	const fits = () =>
		page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
	await expect(page.getByRole("table")).toBeHidden();
	await page.getByRole("button", { name: "Tabela", exact: true }).click();
	await expect(page.getByRole("table")).toBeVisible();
	expect(await fits()).toBe(true);
	await page.getByRole("link", { name: "Ir para os playoffs" }).click();
	await page.getByRole("button", { name: "Inferior", exact: true }).click();
	await expect(
		page.getByRole("heading", { name: "Chave superior" }),
	).toBeHidden();
	expect(await fits()).toBe(true);
});
