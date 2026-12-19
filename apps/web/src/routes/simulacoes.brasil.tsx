import {
	type BrazilDraft,
	brazilResults,
	brazilSnapshot,
	newBrazilDraft,
	parseBrazilDraft,
	setBrazilScore,
	simulateBrazil,
	simulateBrazilStage,
} from "@esports-simulator/api/vct/brazil";
import { officialBrazil } from "@esports-simulator/api/vct/official-results";
import { vctIsStale } from "@esports-simulator/api/vct/results";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Dices, RotateCcw, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";
import { PickLegend, Places } from "@/components/simulator-parts";
import { EventHeader } from "@/components/site-shell";
import { MatchCard } from "@/components/tournament-bracket";
import { orpc } from "@/utils/orpc";

export const Route = createFileRoute("/simulacoes/brasil")({
	component: BrazilQualifier,
	head: () => ({
		meta: [{ title: "Qualificatório brasileiro VCT 2027 · bracket" }],
	}),
});

const draftKey = "vct-brazil-2027-draft-v1";
const tabs = [
	{ id: "swiss", label: "Fase suíça" },
	{ id: "playoffs", label: "Playoffs" },
	{ id: "results", label: "Resultados das seletivas" },
	{ id: "teams", label: "Participantes" },
	{ id: "vlr", label: "Partidas · VLR" },
] as const;
function readDraft() {
	try {
		const raw = localStorage.getItem(draftKey);
		return raw
			? (parseBrazilDraft(JSON.parse(raw)) ?? newBrazilDraft())
			: newBrazilDraft();
	} catch {
		return newBrazilDraft();
	}
}

function BrazilQualifier() {
	const [draft, setDraft] = useState(readDraft);
	const [history, setHistory] = useState<BrazilDraft[]>([]);
	const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("swiss");
	const [mode, setMode] = useState<"beginning" | "current">(() =>
		Object.keys(draft.picks).length ? "beginning" : "current",
	);
	const [storageError, setStorageError] = useState(false);
	const live = useQuery({
		...orpc.vct.americas.queryOptions(),
		refetchInterval: 60_000,
		staleTime: 30_000,
	});
	const collected = live.data?.snapshot;
	const finished = useMemo(
		() => (collected ? officialBrazil(collected) : null),
		[collected],
	);
	const official = mode === "current" ? finished : null;
	const brazilMatches =
		collected?.matches.filter(({ eventId }) => eventId === 3183) ?? [];
	const result = official ?? simulateBrazil(draft);
	const phase = tab === "swiss" || tab === "playoffs" ? tab : null;
	const matches = result.matches.filter((match) => match.stage === phase);
	const rounds = [...new Set(matches.map((match) => match.round))];
	const playable = matches.some(
		(match) => !match.score && match.teams.every(Boolean),
	);
	const name = (id: string | null) =>
		id ? (result.teams.get(id)?.name ?? id) : "A definir";

	function save(next: BrazilDraft) {
		setDraft(next);
		try {
			localStorage.setItem(draftKey, JSON.stringify(next));
			setStorageError(false);
		} catch {
			setStorageError(true);
		}
	}
	function apply(next: BrazilDraft) {
		if (next === draft) return;
		setHistory([...history, draft]);
		setMode("beginning");
		save(next);
	}
	function undo() {
		const previous = history.at(-1);
		if (!previous) return;
		setHistory(history.slice(0, -1));
		save(previous);
	}

	return (
		<>
			<EventHeader id="brasil">
				<nav className="tabs" aria-label="Etapas do qualificatório brasileiro">
					{tabs.map((item) => (
						<button
							key={item.id}
							type="button"
							onClick={() => setTab(item.id)}
							aria-pressed={tab === item.id}
						>
							{item.label}
						</button>
					))}
				</nav>
			</EventHeader>
			<main className="wrap">
				{phase && (
					<>
						<Places
							label="Vagas brasileiras"
							official={Boolean(official)}
							places={[
								{
									title: "Campeão",
									detail: "Vaga direta no Kickoff",
									team: result.teams.get(result.champion ?? ""),
								},
								{
									title: "Vice",
									detail: "Disputa o Americas LCQ",
									team: result.teams.get(result.runnerUp ?? ""),
								},
							]}
						/>
						<div className="toolbar">
							<div className="toolbar-actions">
								{finished && (
									<fieldset className="segmented" aria-label="Cenário">
										<button
											type="button"
											aria-pressed={!official}
											onClick={() => setMode("beginning")}
										>
											Do início
										</button>
										<button
											type="button"
											aria-pressed={Boolean(official)}
											onClick={() => setMode("current")}
										>
											Resultado oficial
										</button>
									</fieldset>
								)}
								<p>
									{official
										? "Torneio encerrado. Para dar seus palpites, escolha Do início."
										: phase === "swiss"
											? "Duas vitórias classificam, duas derrotas eliminam. Séries MD3."
											: "Oito times em dupla eliminação. O vice segue para o LCQ."}
								</p>
							</div>
							{!official && (
								<div className="toolbar-actions">
									<PickLegend />
									<button
										type="button"
										className="btn"
										disabled={!history.length}
										onClick={undo}
									>
										<Undo2 size={15} aria-hidden="true" />
										Desfazer
									</button>
									<button
										type="button"
										className="btn"
										disabled={!Object.keys(draft.picks).length}
										onClick={() => apply(newBrazilDraft())}
									>
										<RotateCcw size={15} aria-hidden="true" />
										Reiniciar simulação
									</button>
									<button
										type="button"
										className="btn btn-primary"
										disabled={!playable}
										onClick={() => apply(simulateBrazilStage(draft, phase))}
									>
										<Dices size={15} aria-hidden="true" />
										Simular etapa
									</button>
								</div>
							)}
						</div>
						{storageError && (
							<p role="alert" className="notice">
								Não foi possível salvar no navegador. Seus palpites continuam
								disponíveis nesta sessão.
							</p>
						)}
						{phase === "playoffs" && result.qualified.length !== 8 && (
							<p className="notice">
								Complete a fase suíça para definir os oito participantes dos
								playoffs.
							</p>
						)}
						<div className={phase === "swiss" ? "stage-split" : undefined}>
							<div className={phase === "swiss" ? "rounds" : "rounds is-wide"}>
								{rounds.map((round) => (
									<section key={round} aria-label={round}>
										<h3>{round}</h3>
										<div>
											{matches
												.filter((match) => match.round === round)
												.map((match) => (
													<MatchCard
														key={`${match.id}:${match.teams.join(":")}`}
														match={match}
														teams={result.teams}
														onPick={(score) =>
															apply(setBrazilScore(draft, match.id, score))
														}
													/>
												))}
										</div>
									</section>
								))}
							</div>
							{phase === "swiss" && (
								<section aria-label="Classificação brasileira">
									<h2 className="section-title">
										Classificação · {result.qualified.length}/8 nos playoffs
									</h2>
									<table className="stat-table">
										<thead>
											<tr>
												<th className="start">Equipe</th>
												<th>V</th>
												<th>D</th>
												<th>Situação</th>
											</tr>
										</thead>
										<tbody>
											{result.standings.map((team) => (
												<tr key={team.team}>
													<th>{name(team.team)}</th>
													<td>{team.wins}</td>
													<td>{team.losses}</td>
													<td>
														{team.wins === 2
															? "Classificada"
															: team.losses === 2
																? "Eliminada"
																: "Em disputa"}
													</td>
												</tr>
											))}
										</tbody>
									</table>
								</section>
							)}
						</div>
						<p className="section-note mt-6">
							{official
								? "Resultados coletados do VLR. Seus palpites continuam salvos em Do início."
								: "Os pareamentos e seeds deste cenário são simulados, não o sorteio oficial. Os resultados oficiais não alteram seus palpites."}
						</p>
					</>
				)}

				{tab === "results" && (
					<section className="mt-7" aria-label="Resultados reais das seletivas">
						<h2 className="section-title">
							Resultados reais · seletivas encerradas
						</h2>
						<p className="section-note mt-1 max-w-3xl">
							Recorte confirmado das séries decisivas; não é a chave completa
							das seletivas. Piranhas do Caribe também avançou pela repescagem
							da seletiva 1 por W.O., sem placar de mapas atribuído.
						</p>
						<div className="result-grid">
							{brazilResults.map((match) => (
								<article
									key={match.id}
									aria-label={`${match.stage}: ${match.teams.join(" contra ")}`}
									className="result-card"
								>
									<p className="section-note">
										{match.stage} · {match.label}
									</p>
									<p className="mt-1 font-bold">
										{match.teams[0]}{" "}
										<span className="text-fg-muted font-normal">×</span>{" "}
										{match.teams[1]}
									</p>
									<p className="mt-1 font-bold">
										{match.outcome.kind === "played"
											? match.outcome.score.join(" – ")
											: `W.O. · ${match.outcome.winner} avança`}
									</p>
									<p className="section-note mt-2">
										Resultado real · não editável
									</p>
								</article>
							))}
						</div>
					</section>
				)}

				{tab === "teams" && (
					<section className="mt-7" aria-label="Participantes brasileiros">
						<h2 className="section-title">16 participantes da fase suíça</h2>
						<p className="section-note mt-1 max-w-3xl">
							Seis pela primeira seletiva, quatro pela segunda e seis
							convidados. A ordem desta lista não é o seed oficial.
						</p>
						<div className="result-grid">
							{[
								{
									label: "Seletiva 1 · 6 classificados",
									names: brazilSnapshot.open1,
								},
								{
									label: "Seletiva 2 · 4 classificados",
									names: brazilSnapshot.open2,
								},
								{ label: "6 convidados", names: brazilSnapshot.invited },
							].map((group) => (
								<div key={group.label} className="result-card">
									<h3 className="font-bold">{group.label}</h3>
									<ul className="mt-3 space-y-2 text-sm">
										{group.names.map((team) => (
											<li key={team}>{team}</li>
										))}
									</ul>
								</div>
							))}
						</div>
					</section>
				)}

				{tab === "vlr" && (
					<section className="mt-7" aria-label="Partidas coletadas do VLR">
						<h2 className="section-title">Partidas brasileiras · VLR</h2>
						<p className="section-note mt-1 max-w-3xl">
							Consulta periódica ao VLR, sem alterar seus palpites ou os
							pareamentos simulados. Placares parciais não são resultados
							finais.
						</p>
						{live.isPending && (
							<p className="mt-4" role="status">
								Carregando resultados…
							</p>
						)}
						{(live.isError || live.data?.storageAvailable === false) && (
							<p className="mt-4" role="status">
								Coleta indisponível. A base curada e sua simulação continuam
								disponíveis.
							</p>
						)}
						{!live.isPending && !collected && (
							<p className="mt-4">
								Ainda não há coleta publicada. Consulte os resultados
								confirmados das seletivas.
							</p>
						)}
						{collected && (
							<>
								<p className="mt-3 text-sm">
									Última coleta válida:{" "}
									<time dateTime={collected.collectedAt}>
										{new Date(collected.collectedAt).toLocaleString("pt-BR")}
									</time>
									. {brazilMatches.length} partidas.
								</p>
								{vctIsStale(collected.collectedAt) && (
									<p className="notice">
										Dados podem estar desatualizados; última versão válida
										preservada.
									</p>
								)}
								{collected.events.find((e) => e.id === 3183)?.count === 0 && (
									<p className="mt-3 text-sm">
										O VLR ainda não publicou partidas da fase suíça/playoffs.
									</p>
								)}
								<div className="result-grid">
									{brazilMatches.map((match) => (
										<article
											key={match.id}
											className="result-card"
											aria-label={`VLR: ${match.teams.join(" contra ")}`}
										>
											<p className="section-note">
												{match.stage} · {match.round}
											</p>
											<p className="mt-1 font-bold">
												{match.teams.join(" × ")}
											</p>
											<p className="section-note mt-1">
												{match.status === "live"
													? "Em andamento · placar parcial"
													: match.status === "upcoming"
														? "Agendada"
														: "Encerrada segundo o VLR"}
											</p>
											<p className="mt-1 font-bold">
												{match.outcome.kind === "reported-score"
													? match.outcome.score.join(" – ")
													: match.outcome.kind === "forfeit"
														? `W.O. · ${match.teams[match.outcome.winner]}`
														: "Placar não informado"}
											</p>
											<a className="link mt-2 inline-block" href={match.url}>
												Conferir no VLR
											</a>
										</article>
									))}
								</div>
							</>
						)}
					</section>
				)}

				<footer className="sources">
					<p>Base curada consultada em {brazilSnapshot.checkedAt}.</p>
					{brazilSnapshot.sources.map((source) => (
						<a key={source.url} href={source.url} className="link">
							{source.label}
						</a>
					))}
				</footer>
			</main>
		</>
	);
}
