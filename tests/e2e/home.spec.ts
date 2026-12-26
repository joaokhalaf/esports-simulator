import { expect, test } from "@playwright/test";

test("home filters tournaments, handles no results and links to official sources", async ({
	page,
}) => {
	await page.goto("/");
	await expect(page.getByRole("heading", { level: 1 })).toContainText(
		"Simule os campeonatos de LoL e Valorant",
	);
	const search = page.getByRole("textbox", { name: "Buscar campeonato" });
	await page
		.getByRole("button", { name: "League of Legends", exact: true })
		.click();
	await search.fill("LCS");
	await expect(page.locator(".home-event")).toHaveCount(1);
	await expect(page.locator(".home-event")).toContainText("LCS 2027");
	await expect(page.locator(".home-event")).toHaveAttribute(
		"href",
		/^https:\/\/lolesports.com\//,
	);
	await search.fill("nenhum torneio assim");
	await expect(page.getByText("Nenhum campeonato encontrado")).toBeVisible();
	await page.getByRole("button", { name: "Limpar filtros" }).click();
	await expect(search).toHaveValue("");
	await page.getByRole("button", { name: "Valorant", exact: true }).click();
	await page.getByRole("combobox", { name: "Região" }).selectOption("Américas");
	await expect(page.locator(".home-event")).toHaveCount(1);
	await expect(page.locator(".home-event")).toContainText("Kickoff Americas");
	await page.getByRole("link", { name: "Simular Kickoff Americas" }).click();
	await expect(
		page.getByRole("heading", { level: 1, name: "VCT Americas Kickoff 2027" }),
	).toBeVisible();
	await page.goBack();
	await page.getByRole("button", { name: "Valorant", exact: true }).click();
	await page.getByRole("link", { name: "Calendário completo" }).click();
	await expect(page).toHaveURL(/\/calendario\?game=valorant$/);
});

test("the theme follows the system until chosen, then persists across tabs", async ({
	page,
	context,
}) => {
	const errors: string[] = [];
	page.on("console", (message) => {
		if (message.text().includes("script tag")) errors.push(message.text());
	});
	const root = page.locator("html");
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/");
	await expect(root).not.toHaveClass(/dark/);
	await page.emulateMedia({ colorScheme: "dark" });
	await expect(root).toHaveClass(/dark/);

	const other = await context.newPage();
	await other.goto("/");
	const toggle = page.getByRole("button", {
		name: "Alternar tema claro e escuro",
	});
	await other.emulateMedia({ colorScheme: "dark" });
	await toggle.click();
	await expect(root).not.toHaveClass(/dark/);
	await expect(other.locator("html")).not.toHaveClass(/dark/);
	await page.reload();
	await expect(toggle).toBeVisible();
	await expect(root).not.toHaveClass(/dark/);
	expect(errors).toEqual([]);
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
		.getByRole("main")
		.getByRole("link", { name: /^Worlds 2026/ })
		.click();
	await expect(page).toHaveURL(/\/simulacoes\/worlds$/);
	await expect(
		page.getByRole("button", { name: "Fase suíça", exact: true }),
	).toBeVisible();
});

test("every page keeps the championship strip and the home resumes saved picks", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/simulacoes/kickoff");
	await page.getByRole("button", { name: "LEVIATÁN vence" }).first().click();
	const strip = page.getByRole("navigation", { name: "Simuladores" });
	for (const name of [
		"LEC Winter",
		"Kickoff EMEA",
		"Qualificatório BR",
		"Classificatórias",
		"Worlds 2026",
	]) {
		await strip.getByRole("link", { name, exact: true }).click();
		const current = strip.locator('[aria-current="page"]');
		await expect(current).toHaveText(name);
		await expect(current).toBeInViewport({ ratio: 0.9 });
	}
	await page.getByRole("link", { name: "bracket", exact: true }).click();
	await expect(
		page.getByRole("main").getByRole("link", { name: /^VCT Americas Kickoff/ }),
	).toContainText("Continuar · 1");
});

test("the theme toggle switches and survives a reload", async ({ page }) => {
	await page.goto("/");
	const html = page.locator("html");
	const wasDark = await html.evaluate((node) =>
		node.classList.contains("dark"),
	);
	await page.getByRole("button", { name: "Alternar tema" }).click();
	const expected = wasDark ? /light/ : /dark/;
	await expect(html).toHaveClass(expected);
	await page.reload();
	await expect(html).toHaveClass(expected);
});
