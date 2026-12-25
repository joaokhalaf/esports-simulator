import { expect, test } from "@playwright/test";

test("Brazil is reachable from home and calendar; confirmed results are not editable", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByRole("button", { name: "Valorant", exact: true }).click();
	await page.getByRole("link", { name: "Calendário completo" }).click();
	await page
		.getByRole("link", { name: "Ver qualificatório brasileiro" })
		.click();
	await expect(
		page.getByRole("heading", {
			name: "Qualificatório brasileiro",
			exact: true,
		}),
	).toBeVisible();
	await page
		.getByRole("button", { name: "Participantes", exact: true })
		.click();
	await expect(
		page
			.getByRole("region", { name: "Participantes brasileiros" })
			.getByRole("listitem"),
	).toHaveCount(16);
	await page
		.getByRole("button", { name: "Resultados das seletivas", exact: true })
		.click();
	const forfeit = page.getByRole("article", {
		name: "Seletiva 2: Master Bank contra 0 intelecto",
	});
	await expect(
		forfeit.getByText("W.O. · Master Bank avança", { exact: true }),
	).toBeVisible();
	await expect(forfeit.getByRole("button")).toHaveCount(0);
	await expect(
		forfeit.getByText("Resultado real · não editável"),
	).toBeVisible();
	await page.goto("/calendario?game=valorant");
	await page
		.getByRole("link", { name: "Ver qualificatório brasileiro" })
		.click();
	await expect(page).toHaveURL(/\/simulacoes\/brasil$/);
});

test("Brazil shows the finished Swiss stage and playoffs with nothing to simulate", async ({
	page,
}) => {
	await page.goto("/simulacoes/brasil");
	const slots = page.getByRole("list", { name: "Vagas brasileiras" });
	await expect(slots.locator("strong")).toHaveText(["2GAME", "Elevate"]);
	await expect(
		page.getByRole("region", { name: "Classificação brasileira" }),
	).toContainText("Classificada");
	const locked = page.getByText("Resultado real", { exact: true });
	const cards = page.getByRole("article");
	await expect(cards.first()).toBeVisible();
	await expect(locked).toHaveCount(await cards.count());
	await page.getByRole("button", { name: "Playoffs", exact: true }).click();
	await expect(locked).toHaveCount(14);
	await expect(
		page.getByRole("button", { name: /Simular|Reiniciar|Desfazer/ }),
	).toHaveCount(0);
	await page.goto("/");
	await expect(
		page
			.getByRole("main")
			.getByRole("link", { name: /Qualificatório brasileiro/ }),
	).toContainText("Ver resultados");
});
