import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("Valorant qualifiers are reachable from the calendar and the four spots persist", async ({
	page,
}) => {
	await page.addInitScript(() => {
		Math.random = () => 0.25;
	});
	await page.goto("/calendario?game=valorant");
	await page
		.getByRole("link", { name: "Simular classificatórias das Américas" })
		.click();
	await expect(
		page.getByRole("heading", { name: "Classificatórias VCT Americas 2027" }),
	).toBeVisible();

	const regions = page.getByRole("navigation", {
		name: "Regiões da classificatória",
	});
	const stages = page.getByRole("navigation", { name: "Fases da região" });
	const fill = page.getByRole("button", { name: "Simular etapa" });
	const slots = page.getByRole("list", { name: "Vagas no Kickoff" });
	for (const region of [
		"Brasil",
		"América do Norte",
		"LATAM Norte",
		"LATAM Sul",
	]) {
		await regions.getByRole("button", { name: region, exact: true }).click();
		await page
			.getByRole("button", { name: "Criar cenário com equipes de exemplo" })
			.click();
		for (const phase of [
			"Seletiva 1",
			"Seletiva 2",
			"Fase suíça",
			"Playoffs",
		]) {
			await stages.getByRole("button", { name: phase, exact: true }).click();
			await fill.click();
			await expect(fill).toBeDisabled();
		}
	}
	await regions.getByRole("button", { name: "Final LATAM e LCQ" }).click();
	await fill.click();
	await expect(slots.getByText("A definir")).toHaveCount(0);
	await page.getByRole("button", { name: "Desfazer", exact: true }).click();
	await expect(slots.getByText("A definir")).toHaveCount(2);
	await fill.click();
	await page.reload();
	await expect(slots.getByText("A definir")).toHaveCount(0);
});

test("published results are locked, survive scenarios and reload, and support undo", async ({
	page,
}) => {
	await page.goto("/simulacoes/americas");
	const real = page.getByRole("article", {
		name: "Confronto Arashi contra TIME DO B3M",
	});
	await expect(real.getByText("Resultado real")).toBeVisible();
	await expect(
		real.getByRole("button", { name: "Escolher Arashi", exact: true }),
	).toBeDisabled();
	await expect(
		page.getByRole("button", { name: "Simular etapa" }),
	).toBeDisabled();
	await expect(page.getByRole("button", { name: "Limpar placar" })).toHaveCount(
		0,
	);
	await page.getByRole("button", { name: "Seletiva 2", exact: true }).click();
	await page.getByRole("button", { name: "Simular etapa" }).click();
	await page.reload();
	await expect(real.getByText("Resultado real")).toBeVisible();
	await page
		.getByRole("button", { name: "Criar cenário com equipes de exemplo" })
		.click();
	await expect(real).toHaveCount(0);
	await page.getByRole("button", { name: "Desfazer", exact: true }).click();
	await expect(real.getByText("Resultado real")).toBeVisible();
	await page.getByRole("button", { name: "Fase suíça", exact: true }).click();
	await expect(page.getByRole("article")).toHaveCount(8);
});

test("VLR results lock every finished stage and leave the LCQ final open", async ({
	page,
}) => {
	await page.route("**/rpc/vct/americas", (route) =>
		route.fulfill({
			json: {
				json: {
					storageAvailable: true,
					snapshot: {
						...JSON.parse(
							readFileSync(
								"packages/api/test/fixtures/vlr-americas.json",
								"utf8",
							),
						),
						collectedAt: new Date().toISOString(),
					},
				},
			},
		}),
	);
	await page.goto("/simulacoes/americas");
	const slots = page.getByRole("list", { name: "Vagas no Kickoff" });
	await expect(slots.locator("strong")).toHaveText([
		"2Game Esports",
		"Shopify Rebellion Black",
		"9z Globant",
		"A definir",
	]);
	await expect(slots.getByText("Vaga confirmada")).toHaveCount(3);

	await page.getByRole("button", { name: "Playoffs", exact: true }).click();
	await expect(page.getByRole("article")).toHaveCount(14);
	await expect(page.getByText("Resultado real", { exact: true })).toHaveCount(
		14,
	);
	await expect(
		page.getByRole("button", { name: "Simular etapa" }),
	).toBeDisabled();

	await page
		.getByRole("navigation", { name: "Regiões da classificatória" })
		.getByRole("button", { name: "Final LATAM e LCQ" })
		.click();
	await expect(page.getByText("Resultado real", { exact: true })).toHaveCount(
		4,
	);
	const final = page.getByRole("region", { name: "Final do LCQ" });
	await final
		.getByRole("button", { name: "Escolher YFP", exact: true })
		.click();
	await final.getByRole("button", { name: "Confirmar", exact: true }).click();
	await expect(slots.locator("strong").last()).toHaveText("YFP");
	await expect(slots.getByText("Vaga confirmada")).toHaveCount(3);
	await page.setViewportSize({ width: 390, height: 844 });
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
		390,
	);
});
