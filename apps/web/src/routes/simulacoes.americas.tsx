import {
	type AmericasDraft,
	type AmericasRegion,
	americasRegionIds,
	americasRegions,
	americasTeams,
	applyAmericasPublished,
	newAmericasDraft,
	parseAmericasDraft,
	type QualifierMatch,
	type QualifierStage,
	simulateAmericas,
	validRosters,
} from "@esports-simulator/api/vct/americas";
import { officialAmericas } from "@esports-simulator/api/vct/official-results";
import {
	americasPublished,
	americasSnapshotDate,
} from "@esports-simulator/api/vct/published";
import { vctIsStale } from "@esports-simulator/api/vct/results";
import type { Score } from "@esports-simulator/api/worlds/model";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Dices, Undo2 } from "lucide-react";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { PickLegend, Places } from "@/components/simulator-parts";
import { EventHeader } from "@/components/site-shell";
import { MatchCard } from "@/components/tournament-bracket";
import { orpc } from "@/utils/orpc";

export const Route = createFileRoute("/simulacoes/americas")({
	component: AmericasSimulator,
	head: () => ({
		meta: [{ title: "Classificatórias VCT Americas 2027 · bracket" }],
	}),
});

const draftKey = "vct-americas-kickoff-qualifiers-2027-v1";
const stages = [
	{ id: "open1", name: "Seletiva 1" },
	{ id: "open2", name: "Seletiva 2" },
	{ id: "swiss", name: "Fase suíça" },
	{ id: "playoffs", name: "Playoffs" },
] as const;
const slots = [
	{ id: "br", title: "Brasil" },
	{ id: "na", title: "América do Norte" },
	{ id: "latam", title: "LATAM" },
	{ id: "lcq", title: "Última vaga, via LCQ" },
] as const;

function publishedDraft() {
	return americasRegionIds.reduce(
		(draft, region) => applyAmericasPublished(draft, region),
		newAmericasDraft(),
	);
}

function readDraft() {
	try {
		const raw = localStorage.getItem(draftKey);
		return (raw && parseAmericasDraft(JSON.parse(raw))) || publishedDraft();
	} catch {
		return publishedDraft();
	}
}

function randomScore(match: QualifierMatch): Score {
	const target = Math.ceil(match.bestOf / 2);
	const other = Math.floor(Math.random() * target);
	return Math.random() < 0.5 ? [target, other] : [other, target];
}

function AmericasSimulator() {
	const [draft, setDraft] = useState(readDraft);
	const [history, setHistory] = useState<AmericasDraft[]>([]);
	const [region, setRegion] = useState<AmericasRegion | "finals">("br");
	const [stage, setStage] = useState<QualifierStage>("open1");
	const [storageError, setStorageError] = useState(false);
	const live = useQuery({
		...orpc.vct.americas.queryOptions(),
		refetchInterval: 60_000,
		staleTime: 30_000,
	});
	const collected = live.data?.snapshot;
	const official = useMemo(
		() => (collected ? officialAmericas(collected) : null),
		[collected],
	);
	const simulation = useMemo(
		() => simulateAmericas(draft, undefined, official),
		[draft, official],
	);
	const teams = useMemo(
		() => americasTeams(draft, official),
		[draft, official],
	);

	useEffect(() => {
		try {
			localStorage.setItem(draftKey, JSON.stringify(draft));
			setStorageError(false);
		} catch {
			setStorageError(true);
		}
	}, [draft]);

	const visible = simulation.matches.filter(
		(match) =>
			match.region === region && (region === "finals" || match.stage === stage),
	);
	const rounds = [...new Set(visible.map((match) => match.round))];
	const config = region === "finals" ? null : americasRegions[region];
	const stageInfo = stages.find((item) => item.id === stage) ?? stages[0];
	const regionOfficial =
		region !== "finals" && simulation.regions[region].official;
	const published =
		region !== "finals" && draft.publishedRegions?.includes(region);
	const data = region === "finals" ? null : americasPublished[region];
	const date = config?.dates[stages.indexOf(stageInfo)];
	const playable = visible.some(
		(match) => !match.score && match.teams.every(Boolean),
	);

	function apply(next: AmericasDraft) {
		const updated = simulateAmericas(next, undefined, official);
		setHistory((items) => [...items, draft]);
		setDraft({
			...next,
			picks: updated.picks,
			lcqEliminated: updated.lcqEliminated,
		});
	}

	function setScore(match: QualifierMatch, score: Score | null) {
		const [a, b] = match.teams;
		if (!a || !b || match.origin === "real") return;
		const picks = { ...draft.picks };
		if (score) picks[match.id] = { teams: [a, b], score };
		else delete picks[match.id];
		const lcqGroupChanged =
			match.stage === "lcq" && match.round === "Todos contra todos";
		apply({
			...draft,
			picks,
			lcqEliminated: lcqGroupChanged ? undefined : draft.lcqEliminated,
		});
	}

	function simulateStage() {
		const result = simulateAmericas(
			draft,
			(match) =>
				match.region === region &&
				(region === "finals" || match.stage === stage)
					? randomScore(match)
					: undefined,
			official,
		);
		apply({
			...draft,
			picks: result.picks,
			lcqEliminated: result.lcqEliminated,
		});
	}

	function undo() {
		const previous = history.at(-1);
		if (!previous) return;
		setDraft(previous);
		setHistory((items) => items.slice(0, -1));
	}

	function chooseRegion(next: AmericasRegion | "finals") {
		setRegion(next);
		setStage("open1");
	}

	const teamNames = (ids: string[]) =>
		ids.map((id) => teams.get(id)?.name ?? id).join(", ");

	return (
		<>
			<EventHeader id="americas">
				<nav className="tabs" aria-label="Regiões da classificatória">
					{americasRegionIds.map((id) => (
						<button
							key={id}
							type="button"
							aria-pressed={region === id}
							onClick={() => chooseRegion(id)}
						>
							{americasRegions[id].name}
						</button>
					))}
					<button
						type="button"
						aria-pressed={region === "finals"}
						onClick={() => chooseRegion("finals")}
					>
						Final LATAM e LCQ
					</button>
				</nav>
			</EventHeader>
			<main className="wrap">
				<Places
					label="Vagas no Kickoff"
					official={slots.every(({ id }) => simulation.confirmed[id])}
					places={slots.map(({ id, title }) => ({
						title,
						detail: simulation.confirmed[id]
							? "Vaga confirmada"
							: "Vaga no Kickoff",
						team: teams.get(simulation.qualifiers[id] ?? ""),
					}))}
				/>

				<section aria-label="Controles da classificatória" className="toolbar">
					<div className="toolbar-actions">
						{region === "finals" ? (
							<h2 className="section-title">Decisões das Américas</h2>
						) : (
							<nav aria-label="Fases da região" className="segmented">
								{stages.map(({ id, name }) => (
									<button
										key={id}
										type="button"
										aria-pressed={stage === id}
										onClick={() => setStage(id)}
									>
										{name}
									</button>
								))}
							</nav>
						)}
						<p>{date ?? "Final LATAM em 16 dez. LCQ em 17 e 18 dez."}</p>
					</div>
					<div className="toolbar-actions">
						<PickLegend />
						<button
							className="btn"
							type="button"
							disabled={!history.length}
							onClick={undo}
						>
							<Undo2 size={15} aria-hidden="true" /> Desfazer
						</button>
						<button
							className="btn btn-primary"
							type="button"
							disabled={!playable}
							onClick={simulateStage}
						>
							<Dices size={15} aria-hidden="true" /> Simular etapa
						</button>
					</div>
				</section>
				{collected && vctIsStale(collected.collectedAt) && (
					<p className="notice">
						Os resultados oficiais podem estar desatualizados. Última coleta do
						VLR em{" "}
						<time dateTime={collected.collectedAt}>
							{new Date(collected.collectedAt).toLocaleString("pt-BR")}
						</time>
						.
					</p>
				)}
				{storageError && (
					<p role="alert" className="notice">
						O navegador não conseguiu salvar os palpites.
					</p>
				)}

				{region !== "finals" && (
					<div className="section-note mt-5 space-y-2">
						{stage === "open1" && (
							<p>
								Séries em MD3.{" "}
								{published ? data?.qualified.length : config?.openSpots}{" "}
								classificados na fase suíça.
							</p>
						)}
						{stage === "open2" && (
							<p>
								{regionOfficial
									? "O VLR não separa as séries da Seletiva 2. Estas equipes chegaram à fase suíça por ela ou por vaga pendente."
									: simulation.regions[region].open2Short
										? "Adicione mais equipes à Seletiva 2. As que avançaram pela Seletiva 1 já estão classificadas."
										: "Eliminação simples em MD3. A Seletiva 2 libera quando a Seletiva 1 termina."}
							</p>
						)}
						{stage === "swiss" && (
							<p>
								Duas vitórias classificam, duas derrotas eliminam.{" "}
								{regionOfficial
									? "Confrontos e placares oficiais, coletados do VLR."
									: "Complete as duas seletivas para montar a primeira rodada."}
							</p>
						)}
						{stage === "playoffs" && (
							<p>
								Chaves superior e inferior. O campeão regional avança e os vices
								de Brasil e América do Norte vão ao LCQ.
							</p>
						)}
						{(stage === "open1" || stage === "open2") &&
							simulation.regions[region][stage].length > 0 && (
								<p className="text-fg font-semibold">
									Na fase suíça: {teamNames(simulation.regions[region][stage])}
								</p>
							)}
						{stage === "swiss" &&
							simulation.regions[region].standings.length > 0 && (
								<Standings
									standings={simulation.regions[region].standings}
									teams={teams}
								/>
							)}
					</div>
				)}
				{region === "finals" && (
					<div className="section-note mt-5 space-y-3">
						<p>
							A final LATAM é em MD5. Os vices de Brasil, América do Norte e
							LATAM jogam entre si em MD3 no LCQ. Os dois melhores disputam a
							última vaga em MD5.
						</p>
						{simulation.lcqStandings.length > 0 && (
							<Standings standings={simulation.lcqStandings} teams={teams} />
						)}
						{simulation.tied.length > 0 && (
							<label className="block font-semibold">
								Empate pela última vaga na final do LCQ. Escolha a equipe
								eliminada no seu cenário.
								<select
									className="border-line-strong bg-surface ml-2 border px-2 py-1"
									value={simulation.lcqEliminated ?? ""}
									onChange={(event) =>
										apply({
											...draft,
											lcqEliminated: event.target.value || undefined,
										})
									}
								>
									<option value="">Selecione uma equipe</option>
									{simulation.tied.map((id) => (
										<option value={id} key={id}>
											{teams.get(id)?.name}
										</option>
									))}
								</select>
							</label>
						)}
					</div>
				)}

				<div className="rounds is-wide">
					{rounds.map((round) => (
						<section key={round} aria-label={round}>
							<h3>{round}</h3>
							<div>
								{visible
									.filter((match) => match.round === round)
									.map((match) => (
										<div key={match.id} className="min-w-0">
											<p className="match-caption">
												{match.label} · MD{match.bestOf}
												{match.score && match.origin !== "real" && (
													<button
														type="button"
														className="link"
														onClick={() => setScore(match, null)}
													>
														Limpar placar
													</button>
												)}
											</p>
											<MatchCard
												key={JSON.stringify([match.teams, match.score])}
												match={match}
												teams={teams}
												onPick={(score) => setScore(match, score)}
											/>
										</div>
									))}
							</div>
						</section>
					))}
				</div>

				{data && region !== "finals" && (
					<section aria-label="Dados publicados" className="published">
						<div>
							<h2 className="section-title">
								{published ? "Equipes publicadas" : "Equipes de exemplo"}
							</h2>
							<p className="section-note">
								{regionOfficial && collected
									? `Seletiva 1 consultada em ${americasSnapshotDate}. Fase suíça e playoffs coletados do VLR em ${new Date(collected.collectedAt).toLocaleString("pt-BR")}.`
									: published
										? `Consultadas em ${americasSnapshotDate}. O sorteio e os confrontos futuros são simulados.`
										: "Edite as listas para montar o seu cenário."}
							</p>
						</div>
						{published ? (
							<button
								className="btn"
								type="button"
								onClick={() =>
									apply({
										...draft,
										rosters: {
											...draft.rosters,
											[region]: newAmericasDraft().rosters[region],
										},
										publishedRegions: draft.publishedRegions?.filter(
											(id) => id !== region,
										),
									})
								}
							>
								Criar cenário com equipes de exemplo
							</button>
						) : (
							<button
								className="btn"
								type="button"
								onClick={() => apply(applyAmericasPublished(draft, region))}
							>
								Usar dados publicados desta região
							</button>
						)}
						{published ? (
							<dl>
								<dt>Classificados da seletiva 1</dt>
								<dd>{data.qualified.join(", ")}</dd>
								<dt>Convidados e vagas pendentes</dt>
								<dd>{data.invited.join(", ")}</dd>
								<dt>Observação</dt>
								<dd>{data.note}</dd>
								<dt>Fontes</dt>
								<dd>
									{data.sources.map((source) => (
										<a key={source.url} href={source.url} className="link">
											{source.label}
										</a>
									))}
								</dd>
							</dl>
						) : (
							<RosterForm
								key={region + JSON.stringify(draft.rosters[region])}
								region={region}
								roster={draft.rosters[region]}
								onSave={(roster) =>
									apply({
										...draft,
										rosters: { ...draft.rosters, [region]: roster },
									})
								}
							/>
						)}
					</section>
				)}

				<footer className="sources">
					<p>
						Os pareamentos seguem a ordem das equipes. A fase suíça junta
						campanhas iguais e evita revanche; vagas empatadas usam saldo de
						mapas e a ordem inicial.
					</p>
					<a
						href={config?.source ?? americasRegions.br.source}
						className="link"
					>
						Formato oficial
					</a>
				</footer>
			</main>
		</>
	);
}

function RosterForm({
	region,
	roster,
	onSave,
}: {
	region: AmericasRegion;
	roster: AmericasDraft["rosters"][AmericasRegion];
	onSave: (roster: AmericasDraft["rosters"][AmericasRegion]) => void;
}) {
	const [error, setError] = useState(false);
	const { openSpots } = americasRegions[region];

	function save(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const values = new FormData(event.currentTarget);
		const lines = (field: keyof typeof roster) =>
			String(values.get(field) ?? "")
				.split(/\r?\n/)
				.map((name) => name.trim())
				.filter(Boolean);
		const next = {
			open1: lines("open1"),
			open2: lines("open2"),
			invited: lines("invited"),
		};
		const valid = validRosters(region, next);
		setError(!valid);
		if (valid) onSave(next);
	}

	return (
		<details className="fold">
			<summary className="font-semibold">
				Editar equipes de {americasRegions[region].name}
			</summary>
			<form className="mt-4 space-y-3" onSubmit={save}>
				<p className="section-note">
					Uma equipe por linha, em ordem de seed. Para começar no suíço,
					preencha somente as {openSpots} equipes classificadas em cada seletiva
					e os {openSpots * 2} convidados.
				</p>
				<div className="grid gap-3 sm:grid-cols-3">
					{(["open1", "open2", "invited"] as const).map((field, index) => (
						<label key={field} className="text-sm font-semibold">
							{["Seletiva 1", "Seletiva 2", "Convidados"][index]}
							<textarea
								name={field}
								rows={5}
								className="border-line-strong mt-1 block w-full border px-2 py-1.5 text-sm font-normal"
								defaultValue={roster[field].join("\n")}
							/>
						</label>
					))}
				</div>
				{error && (
					<p role="alert" className="text-loss text-sm">
						Use de {openSpots} a 512 equipes por seletiva e {openSpots * 2}{" "}
						convidados. Os nomes devem ter até 60 caracteres, sem repetição na
						mesma lista ou entre convidados e seletivas.
					</p>
				)}
				<button className="btn" type="submit">
					Aplicar equipes
				</button>
			</form>
		</details>
	);
}

function Standings({
	standings,
	teams,
}: {
	standings: { team: string; wins: number; losses: number; maps: number }[];
	teams: ReturnType<typeof americasTeams>;
}) {
	return (
		<details className="fold">
			<summary className="text-fg font-semibold">Classificação</summary>
			<table className="stat-table mt-3">
				<thead>
					<tr>
						<th className="start">Equipe</th>
						<th>V–D</th>
						<th>Saldo de mapas</th>
					</tr>
				</thead>
				<tbody>
					{standings.map(({ team, wins, losses, maps }) => (
						<tr key={team}>
							<td className="start">{teams.get(team)?.name}</td>
							<td>
								{wins}–{losses}
							</td>
							<td>
								{maps > 0 ? "+" : ""}
								{maps}
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</details>
	);
}
