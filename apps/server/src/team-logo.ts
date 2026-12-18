const source = "https://static.lolesports.com/teams/";
const types: Record<string, string> = {
	png: "image/png",
	jpg: "image/jpeg",
	jpeg: "image/jpeg",
	webp: "image/webp",
};
// The source labels part of its PNG files as generic binary.
const accepted = [...Object.values(types), "binary/octet-stream"];

/** Same-origin copy of a team logo, because the source does not allow drawing it on a canvas. */
export async function teamLogo(file: string, fetcher: typeof fetch = fetch) {
	const extension = /^[\w-][\w.-]{0,150}\.(png|jpe?g|webp)$/i.exec(file)?.[1];
	const type = types[extension?.toLowerCase() ?? ""];
	if (!type) return new Response("Not found", { status: 404 });
	try {
		const response = await fetcher(`${source}${file}`, {
			redirect: "manual",
			signal: AbortSignal.timeout(8_000),
		});
		const received = response.headers.get("content-type")?.split(";")[0] ?? "";
		if (!response.ok || !accepted.includes(received)) {
			await response.body?.cancel();
			return new Response("Not found", { status: 404 });
		}
		return new Response(response.body, {
			headers: {
				"Content-Type": type,
				"Cache-Control": "public, max-age=604800",
				"X-Content-Type-Options": "nosniff",
			},
		});
	} catch {
		return new Response("Logo unavailable", { status: 502 });
	}
}
