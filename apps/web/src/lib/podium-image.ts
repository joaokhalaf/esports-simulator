import { ENV } from "../env.public";

type PodiumTeam = { name: string; code: string; image?: string };
export type PodiumPlace = { title: string; team: PodiumTeam };

const size = 1080;
const edge = 72;
const colors = {
	ink: "#141414",
	tile: "#060607",
	line: "#333331",
	text: "#f6f6f3",
	muted: "#a9a9a3",
	pick: "#ffd60a",
};
const font = (weight: number, pixels: number) =>
	`${weight} ${pixels}px "Archivo Variable", "Helvetica Neue", Arial, sans-serif`;

async function loadLogo({ image }: PodiumTeam) {
	const file = image?.split("/teams/")[1];
	if (!file) return null;
	try {
		const response = await fetch(
			`${ENV.VITE_SERVER_URL.replace(/\/$/, "")}/api/team-logo/${file}`,
			{ signal: AbortSignal.timeout(8_000) },
		);
		return response.ok ? await createImageBitmap(await response.blob()) : null;
	} catch {
		return null;
	}
}

function wrap(context: CanvasRenderingContext2D, text: string, width: number) {
	const lines: string[] = [];
	for (const word of text.split(" ")) {
		const line = [lines.at(-1), word].filter(Boolean).join(" ");
		if (lines.length && context.measureText(line).width <= width)
			lines[lines.length - 1] = line;
		else lines.push(word);
	}
	return lines;
}

/** Largest text that fits the box, in up to `maxLines` lines centered on `middle`. */
function fitText(
	context: CanvasRenderingContext2D,
	text: string,
	box: {
		x: number;
		middle: number;
		width: number;
		largest: number;
		maxLines: number;
	},
) {
	let pixels = box.largest;
	let lines: string[];
	do {
		context.font = font(800, pixels);
		lines = wrap(context, text, box.width);
		if (
			lines.length <= box.maxLines &&
			lines.every((line) => context.measureText(line).width <= box.width)
		)
			break;
		pixels -= 4;
	} while (pixels > 24);
	const height = pixels * 1.05;
	for (const [index, line] of lines.entries())
		context.fillText(
			line,
			box.x,
			box.middle + (index - (lines.length - 1) / 2) * height,
		);
}

function drawLogo(
	context: CanvasRenderingContext2D,
	logo: ImageBitmap | null,
	team: PodiumTeam,
	x: number,
	y: number,
	side: number,
) {
	context.fillStyle = colors.tile;
	context.fillRect(x, y, side, side);
	if (logo) {
		const scale = (side * 0.7) / Math.max(logo.width, logo.height);
		const width = logo.width * scale;
		const height = logo.height * scale;
		context.drawImage(
			logo,
			x + (side - width) / 2,
			y + (side - height) / 2,
			width,
			height,
		);
		return;
	}
	context.fillStyle = colors.muted;
	context.font = font(700, side * 0.24);
	context.textAlign = "center";
	context.fillText(team.code.slice(0, 5), x + side / 2, y + side / 2);
	context.textAlign = "left";
}

export async function drawPodium(
	championship: string,
	[champion, ...others]: readonly [PodiumPlace, ...PodiumPlace[]],
): Promise<Blob> {
	const [logos] = await Promise.all([
		Promise.all([champion, ...others].map(({ team }) => loadLogo(team))),
		document.fonts.load(font(800, 48)),
	]);
	const canvas = document.createElement("canvas");
	canvas.width = size;
	canvas.height = size;
	const context = canvas.getContext("2d");
	if (!context) throw new Error("Canvas indisponível.");
	context.textBaseline = "middle";
	context.fillStyle = colors.ink;
	context.fillRect(0, 0, size, size);

	context.fillStyle = colors.text;
	fitText(context, championship, {
		x: edge,
		middle: 98,
		width: size - edge * 2,
		largest: 60,
		maxLines: 1,
	});
	context.fillStyle = colors.muted;
	context.font = font(500, 32);
	context.fillText("Minha simulação", edge, 154);

	context.fillStyle = colors.pick;
	context.fillRect(edge, 210, size - edge * 2, 430);
	drawLogo(context, logos[0] ?? null, champion.team, edge + 40, 265, 320);
	context.fillStyle = colors.ink;
	context.font = font(600, 36);
	context.fillText(champion.title, edge + 400, 290);
	fitText(context, champion.team.name, {
		x: edge + 400,
		middle: 440,
		width: 496,
		largest: 92,
		maxLines: 3,
	});

	for (const [index, { title, team }] of others.entries()) {
		const top = 672 + index * 132;
		drawLogo(context, logos[index + 1] ?? null, team, edge, top, 108);
		context.fillStyle = colors.muted;
		context.font = font(500, 28);
		context.fillText(title, edge + 136, top + 28);
		context.fillStyle = colors.text;
		fitText(context, team.name, {
			x: edge + 136,
			middle: top + 74,
			width: size - edge * 2 - 136,
			largest: 46,
			maxLines: 1,
		});
	}

	context.fillStyle = colors.line;
	context.fillRect(edge, 950, size - edge * 2, 2);
	context.strokeStyle = colors.pick;
	context.lineWidth = 8;
	context.beginPath();
	context.moveTo(edge, 994);
	context.lineTo(edge + 26, 994);
	context.lineTo(edge + 26, 1026);
	context.lineTo(edge, 1026);
	context.moveTo(edge + 26, 1010);
	context.lineTo(edge + 48, 1010);
	context.stroke();
	context.fillStyle = colors.text;
	context.font = font(800, 38);
	context.fillText("bracket", edge + 68, 1010);
	context.fillStyle = colors.muted;
	context.font = font(500, 28);
	if (context.measureText(location.host).width < 600) {
		context.textAlign = "right";
		context.fillText(location.host, size - edge, 1010);
	}
	for (const logo of logos) logo?.close();

	return new Promise((resolve, reject) =>
		canvas.toBlob(
			(blob) =>
				blob ? resolve(blob) : reject(new Error("Imagem não gerada.")),
			"image/png",
		),
	);
}
