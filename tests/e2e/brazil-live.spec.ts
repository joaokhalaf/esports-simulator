import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("VLR cache shows partial, unavailable and forfeit outcomes without changing predictions", async ({
	page,
}) => {
	await page.route("**/rpc/vct/brazil", (route) =>
		route.fulfill({
			json: {
				json: {
					storageAvailable: true,
					snapshot: {
						id: `vlr-br-${"a".repeat(64)}`,
						collectedAt: new Date().toISOString(),
						events: [
							{ id: 3187, count: 3 },
							{ id: 3183, count: 0 },
						],
						matches: [
							{
								id: "vlr-1",
								eventId: 3187,
								url: "https://www.vlr.gg/1/test",
								teams: ["Equipe A", "Equipe B"],
								stage: "Qualifier #2",
								round: "Final",
								status: "live",
								outcome: { kind: "reported-score", score: [1, 0] },
							},
							{
								id: "vlr-2",
								eventId: 3187,
								url: "https://www.vlr.gg/2/test",
								teams: ["Equipe C", "Equipe D"],
								stage: "Qualifier #2",
								round: "Semifinal",
								status: "completed",
								outcome: { kind: "unavailable" },
							},
							{
								id: "vlr-3",
								eventId: 3187,
								url: "https://www.vlr.gg/3/test",
								teams: ["Equipe E", "Equipe F"],
								stage: "Qualifier #2",
								round: "Semifinal",
								status: "completed",
								outcome: { kind: "forfeit", winner: 1 },
							},
						],
					},
				},
			},
		}),
	);
	await page.goto("/simulacoes/brasil");
	await page
		.getByRole("button", { name: "Simular etapa", exact: true })
		.click();
	const before = await page.evaluate(() =>
		localStorage.getItem("vct-brazil-2027-draft-v1"),
	);
	await page
		.getByRole("button", { name: "Partidas · VLR", exact: true })
		.click();
	await expect(
		page.getByText("Em andamento · placar parcial", { exact: true }),
	).toBeVisible();
	await expect(
		page.getByText("Placar não informado", { exact: true }),
	).toBeVisible();
	await expect(
		page.getByText("W.O. · Equipe F", { exact: true }),
	).toBeVisible();
	await expect(
		page.getByText(
			"O VLR ainda não publicou partidas da fase suíça/playoffs.",
			{ exact: true },
		),
	).toBeVisible();
	expect(
		await page.evaluate(() => localStorage.getItem("vct-brazil-2027-draft-v1")),
	).toBe(before);
	await page.setViewportSize({ width: 390, height: 844 });
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
		390,
	);
});
test("missing or unavailable cache keeps curated data and simulation available", async ({
	page,
}) => {
	await page.route("**/rpc/vct/brazil", (route) =>
		route.fulfill({
			json: { json: { snapshot: null, storageAvailable: false } },
		}),
	);
	await page.goto("/simulacoes/brasil");
	await page
		.getByRole("button", { name: "Partidas · VLR", exact: true })
		.click();
	await expect(
		page.getByText(
			"Coleta indisponível. A base curada e sua simulação continuam disponíveis.",
			{ exact: true },
		),
	).toBeVisible();
	await page
		.getByRole("button", { name: "Resultados das seletivas", exact: true })
		.click();
	await expect(
		page.getByRole("article", {
			name: "Seletiva 2: Master Bank contra 0 intelecto",
		}),
	).toBeVisible();
});

test("the official bracket opens locked and leaves saved picks in their own scenario", async ({
	page,
}) => {
	await page.route("**/rpc/vct/brazil", (route) =>
		route.fulfill({
			json: {
				json: {
					storageAvailable: true,
					snapshot: {
						...JSON.parse(
							readFileSync(
								"packages/api/test/fixtures/vlr-brazil-final.json",
								"utf8",
							),
						),
						collectedAt: new Date(Date.now() - 6 * 3_600_000).toISOString(),
					},
				},
			},
		}),
	);
	await page.goto("/simulacoes/brasil");
	const places = page.getByRole("list", { name: "Vagas brasileiras" });
	await expect(places.locator("strong")).toHaveText(["2GAME", "Elevate"]);
	await expect(page.getByRole("article")).toHaveCount(20);
	await expect(page.getByText("Resultado real", { exact: true })).toHaveCount(
		20,
	);
	for (const choice of await page
		.getByRole("button", { name: /^Escolher/ })
		.all())
		await expect(choice).toBeDisabled();

	await page.getByRole("button", { name: "Do início", exact: true }).click();
	await expect(places.getByText("A definir", { exact: true })).toHaveCount(2);
	await page
		.getByRole("button", { name: "Simular etapa", exact: true })
		.click();
	await expect(page.getByText("Seu palpite", { exact: true })).not.toHaveCount(
		0,
	);
	const saved = await page.evaluate(() =>
		localStorage.getItem("vct-brazil-2027-draft-v1"),
	);
	await page
		.getByRole("button", { name: "Resultado oficial", exact: true })
		.click();
	await page.getByRole("button", { name: "Playoffs", exact: true }).click();
	await expect(page.getByRole("article")).toHaveCount(14);
	await expect(places.locator("strong")).toHaveText(["2GAME", "Elevate"]);
	expect(
		await page.evaluate(() => localStorage.getItem("vct-brazil-2027-draft-v1")),
	).toBe(saved);

	await page.reload();
	await expect(
		page.getByRole("button", { name: "Do início", exact: true }),
	).toHaveAttribute("aria-pressed", "true");
	await page
		.getByRole("button", { name: "Partidas · VLR", exact: true })
		.click();
	await expect(page.getByText("34 partidas")).toBeVisible();
	await expect(page.getByText(/podem estar desatualizados/)).toHaveCount(0);
});
