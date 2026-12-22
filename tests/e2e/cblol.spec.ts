import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import {
	cblolTeams,
	emptyCblolPicks,
	simulateCblol,
} from "../../packages/api/src/cblol/cup";
import type { CblolSnapshot } from "../../packages/api/src/cblol/results";

const row = (page: Page, position: number) =>
	page.locator("tbody tr").nth(position - 1);
async function serveResults(page: Page, snapshot: CblolSnapshot | null) {
	await page.route("**/rpc/cblol/cup", (route) =>
		route.fulfill({
			json: { json: { snapshot, storageAvailable: !!snapshot } },
		}),
	);
}
/** The real 2026 Cup, KaBuM! in LEVIATAN's place. */
const cup2026 = (): CblolSnapshot => ({
	...JSON.parse(
		readFileSync("packages/api/test/fixtures/cblol-cup-2026.json", "utf8"),
	),
	collectedAt: new Date().toISOString(),
});

test("a best of one pick moves the table and survives a reload", async ({
	page,
}) => {
	await serveResults(page, null);
	await page.goto("/calendario");
	await page.getByRole("link", { name: "Simular a Copa CBLOL" }).click();
	await expect(
		page.getByRole("heading", { level: 1, name: "Copa CBLOL 2027" }),
	).toBeVisible();
	await expect(row(page, 1)).toContainText("LOS");
	const opening = page.getByRole("article", { name: "LOS contra FURIA" });
	await opening.getByRole("button", { name: "FURIA vence" }).click();
	await expect(row(page, 1)).toContainText("FURIA");
	await page.reload();
	await expect(row(page, 1)).toContainText("FURIA");
});

test("the play-in feeds the quarterfinals and the podium fills", async ({
	page,
}) => {
	await serveResults(page, null);
	await page.goto("/simulacoes/cblol");
	await page.getByRole("button", { name: "Simular restantes" }).click();
	await expect(page.getByText("28/28")).toBeVisible();
	const fifth =
		(await row(page, 5).locator(".lec-team > div > span").textContent()) ?? "";
	await page.getByRole("link", { name: "Ir para os playoffs" }).click();
	await expect(page.getByText("5º contra 6º", { exact: true })).toBeVisible();
	await expect(
		page.getByRole("article", {
			name: new RegExp(`^5º contra 6º: ${fifth} contra`),
		}),
	).toBeVisible();
	await page.getByRole("button", { name: "Simular restantes" }).click();
	const podium = page.getByRole("list", { name: "Pódio da Copa CBLOL" });
	await expect(podium.getByText("A definir")).toHaveCount(0);
	await page.setViewportSize({ width: 390, height: 844 });
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
		390,
	);
});

test("official results lock the bracket and the first seed's choice", async ({
	page,
}) => {
	await serveResults(page, cup2026());
	await page.goto("/simulacoes/cblol?etapa=playoffs");
	const podium = page.getByRole("list", { name: "Pódio da Copa CBLOL" });
	await expect(podium.locator("strong")).toHaveText([
		"LOUD",
		"RED Kalunga",
		"FURIA",
	]);
	const choice = page.locator(".lec-opponent");
	await expect(choice.getByText("Oficial")).toBeVisible();
	await expect(
		page.getByRole("button", { name: "LOUD", exact: true }),
	).toBeDisabled();
	await expect(
		page.getByRole("button", { name: "Simular restantes" }),
	).toBeDisabled();
});

test("a shared link keeps the first seed's choice automatic after it is used", async ({
	page,
	browser,
}) => {
	await serveResults(page, null);
	const season = simulateCblol(
		{ real: { regular: {}, knockout: {}, path: null }, picks: emptyCblolPicks },
		({ bracket, bestOf }) =>
			bracket === "regular" || bracket === "playIn"
				? [Math.ceil(bestOf / 2), 0]
				: undefined,
	);
	const name = (index: number) =>
		cblolTeams.find(({ id }) => id === season.bracket.entrants[index])?.name ??
		"";
	await page.addInitScript((picks) => {
		localStorage.setItem("cblol-cup-2027-picks-v1", picks);
	}, JSON.stringify(season.picks));
	await page.goto("/simulacoes/cblol?etapa=playoffs");
	const automatic = (target: Page) =>
		target.getByText(/Sem escolha, pega o pior colocado/);
	await expect(automatic(page)).toBeVisible();
	await page.getByRole("button", { name: "Compartilhar", exact: true }).click();
	const url = await page
		.getByRole("textbox", { name: "Link da simulação" })
		.inputValue();

	const other = await browser.newContext();
	const guest = await other.newPage();
	await serveResults(guest, null);
	await guest.goto(url);
	await expect(automatic(guest)).toBeVisible();
	await guest.getByRole("button", { name: "Usar este palpite" }).click();
	await guest.getByRole("link", { name: "2. Entrada e playoffs" }).click();
	await guest
		.getByRole("article", { name: /^Quartas 1:/ })
		.getByRole("button", { name: `${name(2)} vence` })
		.click();
	await guest
		.getByRole("article", { name: /^Quartas 2:/ })
		.getByRole("button", { name: `${name(4)} vence` })
		.click();
	await expect(automatic(guest)).toBeVisible();
	await expect(
		guest.getByRole("article", {
			name: `Semifinal 1: ${name(0)} contra ${name(4)}`,
		}),
	).toBeVisible();
	await other.close();
});
