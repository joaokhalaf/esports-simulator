import { Link, type LinkOptions, useRouter } from "@tanstack/react-router";
import { Check, Copy, Download, Send, Share2, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import { type ChampionshipId, championshipById } from "@/lib/championships";
import { drawPodium, type PodiumPlace } from "@/lib/podium-image";
import { PickLegend, type SimulatorTeam } from "./simulator-parts";

type ImageState =
	| { status: "idle" | "loading" | "failed" }
	| { status: "ready"; file: File; url: string };

function completePodium(
	places: readonly { title: string; team: SimulatorTeam | undefined }[],
): [PodiumPlace, ...PodiumPlace[]] | null {
	const filled = places.flatMap(({ title, team }) =>
		team ? [{ title, team }] : [],
	);
	const [champion, ...others] = filled;
	return champion && filled.length === places.length
		? [champion, ...others]
		: null;
}

export function ShareSimulation({
	id,
	link,
	places,
	disabled,
}: {
	id: ChampionshipId;
	link: LinkOptions;
	places: readonly { title: string; team: SimulatorTeam | undefined }[];
	disabled: boolean;
}) {
	const { name } = championshipById(id);
	const router = useRouter();
	const titleId = useId();
	const dialog = useRef<HTMLDialogElement>(null);
	const input = useRef<HTMLInputElement>(null);
	const drawing = useRef(0);
	const [copy, setCopy] = useState<"idle" | "done" | "blocked">("idle");
	const [image, setImage] = useState<ImageState>({ status: "idle" });
	const podium = completePodium(places);
	const url = `${location.origin}${router.buildLocation(link).href}`;

	async function draw() {
		if (!podium) return;
		const current = ++drawing.current;
		setImage({ status: "loading" });
		try {
			const blob = await drawPodium(name, podium);
			if (current !== drawing.current) return;
			setImage({
				status: "ready",
				file: new File([blob], `bracket-${id}.png`, { type: "image/png" }),
				url: URL.createObjectURL(blob),
			});
		} catch {
			if (current === drawing.current) setImage({ status: "failed" });
		}
	}
	function open() {
		dialog.current?.showModal();
		void draw();
	}
	function reset() {
		drawing.current++;
		if (image.status === "ready") URL.revokeObjectURL(image.url);
		setImage({ status: "idle" });
		setCopy("idle");
	}
	async function copyLink() {
		try {
			await navigator.clipboard.writeText(url);
			setCopy("done");
		} catch {
			setCopy("blocked");
			input.current?.select();
		}
	}
	async function send(file: File) {
		try {
			await navigator.share({ files: [file], text: url });
		} catch (error) {
			if (!(error instanceof DOMException && error.name === "AbortError"))
				toast.error(
					"Não foi possível enviar. Baixe a imagem e envie pelo app.",
				);
		}
	}

	return (
		<>
			<button type="button" className="btn" disabled={disabled} onClick={open}>
				<Share2 size={15} aria-hidden="true" /> Compartilhar
			</button>
			<dialog
				ref={dialog}
				className="share-dialog"
				aria-labelledby={titleId}
				onClose={reset}
			>
				<header>
					<h2 id={titleId} className="section-title">
						Compartilhar simulação
					</h2>
					<button
						type="button"
						className="share-close"
						aria-label="Fechar"
						onClick={() => dialog.current?.close()}
					>
						<X size={18} aria-hidden="true" />
					</button>
				</header>

				<div className="share-link">
					<input
						ref={input}
						readOnly
						value={url}
						aria-label="Link da simulação"
						onFocus={(event) => event.currentTarget.select()}
					/>
					<button type="button" className="btn btn-primary" onClick={copyLink}>
						{copy === "done" ? (
							<Check size={15} aria-hidden="true" />
						) : (
							<Copy size={15} aria-hidden="true" />
						)}
						{copy === "done" ? "Link copiado" : "Copiar link"}
					</button>
				</div>
				<p className="section-note" role="status">
					{copy === "blocked"
						? "O navegador bloqueou a cópia. O link está selecionado para você copiar."
						: "Quem abrir vê a simulação como ela está agora."}
				</p>

				{podium ? (
					<>
						<div className="share-image" aria-busy={image.status === "loading"}>
							{image.status === "ready" ? (
								<img
									src={image.url}
									alt={`${name}. ${podium.map(({ title, team }) => `${title}: ${team.name}`).join(". ")}.`}
								/>
							) : (
								<p role="status">
									{image.status === "failed"
										? "Não foi possível gerar a imagem. O link funciona normalmente."
										: "Gerando a imagem…"}
								</p>
							)}
						</div>
						<div className="share-actions">
							{image.status === "failed" ? (
								<button type="button" className="btn" onClick={draw}>
									Tentar de novo
								</button>
							) : image.status === "ready" ? (
								<>
									<a
										className="btn"
										href={image.url}
										download={image.file.name}
									>
										<Download size={15} aria-hidden="true" /> Baixar imagem
									</a>
									{navigator.canShare?.({ files: [image.file] }) && (
										<button
											type="button"
											className="btn"
											onClick={() => send(image.file)}
										>
											<Send size={15} aria-hidden="true" /> Enviar imagem
										</button>
									)}
								</>
							) : (
								<button type="button" className="btn" disabled>
									<Download size={15} aria-hidden="true" /> Baixar imagem
								</button>
							)}
						</div>
					</>
				) : (
					<p className="notice">
						Defina o pódio completo para gerar também uma imagem.
					</p>
				)}
			</dialog>
		</>
	);
}

/** Replaces the toolbar while someone else's simulation is on screen. */
export function SharedToolbar({
	id,
	ownPicks,
	onUse,
}: {
	id: ChampionshipId;
	ownPicks: number;
	onUse: () => void;
}) {
	return (
		<div className="toolbar">
			<p>
				<strong>Simulação compartilhada.</strong>{" "}
				{ownPicks === 0
					? "Faça a sua ou comece a partir desta."
					: ownPicks === 1
						? "Usar esta troca o seu palpite salvo."
						: `Usar esta troca os seus ${ownPicks} palpites salvos.`}
			</p>
			<div className="toolbar-actions">
				<PickLegend pick="Palpite" />
				<button type="button" className="btn" onClick={onUse}>
					Usar este palpite
				</button>
				<Link {...championshipById(id).link} className="btn btn-primary">
					{ownPicks ? "Voltar ao meu" : "Fazer o meu"}
				</Link>
			</div>
		</div>
	);
}

export function BrokenShare({ id }: { id: ChampionshipId }) {
	return (
		<div className="notice" role="alert">
			<p>
				<strong>Este link não abre nenhuma simulação.</strong> Ele pode ter sido
				cortado ao copiar, ou a chave do campeonato mudou desde então.
			</p>
			<Link {...championshipById(id).link} className="btn btn-primary">
				Abrir o simulador
			</Link>
		</div>
	);
}
