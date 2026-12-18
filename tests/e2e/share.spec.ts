import { expect, type Page, test } from "@playwright/test";

const pixel = Buffer.from(
	"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
	"base64",
);
const share = (page: Page) =>
	page.getByRole("button", { name: "Compartilhar", exact: true });
const sharedUrl = (page: Page) =>
	page.getByRole("textbox", { name: "Link da simulação" }).inputValue();
const fill = (page: Page) =>
	page.getByRole("button", { name: "Simular restantes", exact: true }).click();

test.beforeEach(({ page }) =>
	page.route("**/api/team-logo/**", (route) =>
		route.fulfill({ contentType: "image/png", body: pixel }),
	),
);

test("a complete Kickoff is shared as a link and an image, and opens locked elsewhere", async ({
	page,
	browser,
	context,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await page.goto("/simulacoes/kickoff?region=emea");
	await expect(share(page)).toBeDisabled();
	await fill(page);
	const podium = page.getByRole("list", { name: "Vagas no Masters Seul" });
	const names = await podium.locator("strong").allTextContents();
	await share(page).click();
	const dialog = page.getByRole("dialog", { name: "Compartilhar simulação" });
	await expect(
		dialog.getByRole("img", { name: `Campeão: ${names[0]}` }),
	).toBeVisible();
	const download = page.waitForEvent("download");
	await dialog.getByRole("link", { name: "Baixar imagem" }).click();
	expect((await download).suggestedFilename()).toBe("bracket-kickoff-emea.png");
	await dialog.getByRole("button", { name: "Copiar link" }).click();
	await expect(
		dialog.getByRole("button", { name: "Link copiado" }),
	).toBeVisible();
	const url = await sharedUrl(page);
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);

	const other = await browser.newContext({
		viewport: { width: 390, height: 844 },
	});
	const guest = await other.newPage();
	await guest.goto(url);
	await expect(guest.getByText("Simulação compartilhada.")).toBeVisible();
	await expect(
		guest
			.getByRole("list", { name: "Vagas no Masters Seul" })
			.locator("strong"),
	).toHaveText(names);
	for (const choice of await guest
		.getByRole("button", { name: / vence$/ })
		.all())
		await expect(choice).toBeDisabled();
	expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBe(
		390,
	);
	await guest.getByRole("link", { name: "Fazer o meu" }).click();
	await expect(guest).toHaveURL(/\/simulacoes\/kickoff\?region=emea$/);
	await expect(guest.getByText("0/31")).toBeVisible();
	await other.close();
});

test("using a shared LEC season warns about saved picks and can be undone", async ({
	page,
	browser,
}) => {
	await page.goto("/simulacoes/lec");
	await fill(page);
	await page.getByRole("link", { name: "Ir para os playoffs" }).click();
	await fill(page);
	const podium = (target: Page) =>
		target.getByRole("list", { name: "Pódio da LEC" }).locator("strong");
	const names = await podium(page).allTextContents();
	await share(page).click();
	const url = await sharedUrl(page);

	const other = await browser.newContext();
	const guest = await other.newPage();
	await guest.goto("/simulacoes/lec");
	await guest
		.getByRole("button", { name: / vence$/ })
		.first()
		.click();
	const saved = () =>
		guest.evaluate(() => localStorage.getItem("lec-winter-2027-picks-v1"));
	const before = await saved();
	await guest.goto(url);
	await expect(podium(guest)).toHaveText(names);
	await expect(
		guest.getByText("Usar esta troca o seu palpite salvo."),
	).toBeVisible();
	expect(await saved()).toBe(before);
	await guest.getByRole("link", { name: "1. Fase de pontos" }).click();
	await expect(guest.getByText("Simulação compartilhada.")).toBeVisible();
	await guest.getByRole("button", { name: "Usar este palpite" }).click();
	await expect(guest.getByText("45/45")).toBeVisible();
	await expect(guest).toHaveURL(/\/simulacoes\/lec$/);
	expect(await saved()).not.toBe(before);
	await guest
		.getByRole("listitem")
		.filter({ hasText: "Agora esta simulação é sua." })
		.getByRole("button", { name: "Desfazer" })
		.click();
	await expect(guest.getByText("1/45")).toBeVisible();
	expect(await saved()).toBe(before);
	await other.close();
});

test("incomplete brackets share only the link, and a blocked copy leaves it selected", async ({
	page,
}) => {
	await page.addInitScript(() => {
		navigator.clipboard.writeText = () => Promise.reject(new Error("blocked"));
	});
	await page.goto("/simulacoes/kickoff");
	await page.getByRole("button", { name: "LEVIATÁN vence" }).first().click();
	await share(page).click();
	const dialog = page.getByRole("dialog");
	await expect(dialog.getByText(/Defina o pódio completo/)).toBeVisible();
	await expect(dialog.getByRole("img")).toHaveCount(0);
	await dialog.getByRole("button", { name: "Copiar link" }).click();
	await expect(dialog.getByText(/O navegador bloqueou a cópia/)).toBeVisible();
	expect(await page.evaluate(() => getSelection()?.toString())).toContain(
		"palpite=",
	);
	const url = await sharedUrl(page);
	await page.goto(url);
	await expect(page.getByText("Simulação compartilhada.")).toBeVisible();
	await page.goto(url.slice(0, -4));
	await expect(page.getByRole("alert")).toContainText(
		"Este link não abre nenhuma simulação.",
	);
	await page.getByRole("link", { name: "Abrir o simulador" }).click();
	await expect(page.getByText("1/31")).toBeVisible();
});

test("missing logos and image failures never block sharing", async ({
	page,
}) => {
	await page.route("**/api/team-logo/**", (route) =>
		route.fulfill({ status: 502 }),
	);
	await page.goto("/simulacoes/kickoff");
	await fill(page);
	await share(page).click();
	const dialog = page.getByRole("dialog");
	await expect(dialog.getByRole("img")).toBeVisible();
	await dialog.getByRole("button", { name: "Fechar" }).click();

	await page.evaluate(() => {
		const original = HTMLCanvasElement.prototype.toBlob;
		HTMLCanvasElement.prototype.toBlob = (callback) => {
			HTMLCanvasElement.prototype.toBlob = original;
			callback(null);
		};
	});
	await share(page).click();
	await expect(
		dialog.getByText(/Não foi possível gerar a imagem/),
	).toBeVisible();
	await dialog.getByRole("button", { name: "Tentar de novo" }).click();
	await expect(dialog.getByRole("img")).toBeVisible();
});
