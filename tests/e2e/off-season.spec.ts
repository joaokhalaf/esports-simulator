import { expect, test } from "@playwright/test";

test("both Kickoffs lead to the off-season recap, which leads back", async ({
	page,
}) => {
	await page.goto("/simulacoes/kickoff");
	await page.getByRole("link", { name: /Como foi a off-season/ }).click();
	await expect(page).toHaveURL(/\/simulacoes\/off-season$/);
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(
		"Off-season 2026",
	);
	const tabs = page.getByRole("navigation", { name: "Kickoff", exact: true });
	await expect(tabs.locator('[aria-current="page"]')).toHaveText(
		"Off-season 2026",
	);
	await tabs.getByRole("link", { name: "EMEA" }).click();
	await expect(
		page.getByRole("link", { name: /Como foi a off-season/ }),
	).toContainText("Fnatic chega com dois títulos");
	await tabs.getByRole("link", { name: "Off-season 2026" }).click();
	await expect(page.getByRole("article")).toHaveCount(6);
});

test("the recap shows each final with its source and fits a phone", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/simulacoes/off-season");
	const final = page
		.getByRole("region", { name: "Americas" })
		.getByRole("article", { name: "Red Bull Home Ground" });
	await expect(final.getByRole("paragraph").first()).toHaveText("Fnatic3");
	await expect(final.getByRole("paragraph").nth(1)).toHaveText("G2 Esports0");
	await expect(
		final.getByRole("link", { name: "Fonte: THESPIKE" }),
	).toHaveAttribute("href", /thespike\.gg/);
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= window.innerWidth,
		),
	).toBe(true);
});
