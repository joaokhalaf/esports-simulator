import { expect, test } from "@playwright/test";

test("home filters tournaments, handles no results and links to official sources", async ({
	page,
}) => {
	await page.goto("/");
	await expect(page.getByRole("heading", { level: 1 })).toContainText(
		"O próximo capítulo",
	);
	const search = page.getByRole("textbox", { name: "Buscar campeonato" });
	await page
		.getByRole("button", { name: "L League of Legends", exact: true })
		.click();
	await search.fill("CBLOL");
	await expect(page.locator(".home-event")).toHaveCount(1);
	await expect(page.locator(".home-event")).toContainText("CBLOL 2027");
	await expect(page.locator(".home-event")).toHaveAttribute(
		"href",
		/^https:\/\/lolesports.com\//,
	);
	await search.fill("nenhum torneio assim");
	await expect(page.getByText("Nenhum campeonato encontrado")).toBeVisible();
	await page.getByRole("button", { name: "Limpar filtros" }).click();
	await expect(search).toHaveValue("");
	await page.getByRole("button", { name: "V VALORANT", exact: true }).click();
	await page.getByRole("combobox", { name: "Região" }).selectOption("Américas");
	await expect(page.locator(".home-event")).toHaveCount(1);
	await expect(page.locator(".home-event")).toContainText("Kickoff Americas");
	await page.getByRole("link", { name: "Simular Kickoff Americas" }).click();
	await expect(
		page.getByRole("heading", { level: 1, name: "VCT Americas Kickoff 2027" }),
	).toBeVisible();
	await page.goBack();
	await page
		.getByRole("link", {
			name: "Planeje sua torcida Explore o calendário completo",
		})
		.click();
	await expect(page).toHaveURL(/\/calendario\?game=valorant$/);
});

test("mobile home fits the screen and preserves access to the Worlds simulator", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/");
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= innerWidth,
		),
	).toBe(true);
	await page
		.getByRole("link", { name: "Abrir simulador", exact: true })
		.click();
	await expect(page).toHaveURL(/\/simulacoes\/worlds$/);
	await expect(
		page.getByRole("button", { name: "Fase suíça", exact: true }),
	).toBeVisible();
});
