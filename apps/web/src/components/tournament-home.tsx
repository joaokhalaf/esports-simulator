import { Link, linkOptions } from "@tanstack/react-router";
import {
	ArrowRight,
	ArrowUpRight,
	CalendarDays,
	ChevronRight,
	Globe2,
	Search,
	Trophy,
} from "lucide-react";
import { useState } from "react";
import {
	type CalendarEvent,
	lolInternationalEvents,
	lolRegionalEvents,
	vctInternationalEvents,
	vctRegionalEvents,
} from "@/lib/calendar-events";
import { SiteHeader } from "./site-header";
import "./tournament-home.css";

type Event = CalendarEvent & { game: string; category: string; region: string };
const simulators = {
	"kickoff-americas": linkOptions({ to: "/simulacoes/kickoff", search: {} }),
	"kickoff-emea": linkOptions({
		to: "/simulacoes/kickoff",
		search: { region: "emea" },
	}),
	lec: linkOptions({ to: "/simulacoes/lec", search: {} }),
};
const regions: Record<string, string> = {
	CBLOL: "Brasil",
	LCS: "Américas",
	LEC: "EMEA",
	LCK: "Coreia",
	LPL: "China",
	LCP: "Pacífico",
};
const events: Event[] = [
	...lolInternationalEvents.map((event) => ({
		...event,
		game: "lol",
		category: "Internacional",
		region: "Global",
	})),
	...lolRegionalEvents
		.filter((event) => event.name.endsWith("2027"))
		.map((event) => ({
			...event,
			game: "lol",
			category: "Liga regional",
			region: regions[event.name.split(" ")[0]] ?? "Global",
		})),
	...vctRegionalEvents.map((event) => ({
		...event,
		game: "valorant",
		category: "Circuito regional",
		region: event.name.includes("Americas")
			? "Américas"
			: event.name.includes("EMEA")
				? "EMEA"
				: event.name.includes("Pacific")
					? "Pacífico"
					: event.name.includes("CN")
						? "China"
						: "Global",
	})),
	...vctInternationalEvents.map((event) => ({
		...event,
		game: "valorant",
		category: "Internacional",
		region: "Global",
	})),
];

export function TournamentHome() {
	const [game, setGame] = useState("valorant");
	const [region, setRegion] = useState("Todas");
	const [query, setQuery] = useState("");
	const visible = events
		.filter(
			(event) =>
				event.game === game &&
				(region === "Todas" || event.region === region) &&
				`${event.name} ${event.detail}`
					.toLocaleLowerCase("pt-BR")
					.includes(query.toLocaleLowerCase("pt-BR")),
		)
		.sort((a, b) => Number(!!b.simulator) - Number(!!a.simulator));
	return (
		<div className="tournament-home">
			<SiteHeader current="home" />
			<main className="home-main">
				<section className="home-intro">
					<div>
						<p className="home-eyebrow">
							<span /> O JOGO CONTINUA
						</p>
						<h1>
							O próximo capítulo
							<br />
							começa aqui<span>.</span>
						</h1>
						<p>
							O Mundial acabou. A competição, não.
							<br />
							Explore os próximos campeonatos e entre no jogo.
						</p>
					</div>
					<div className="home-intro-mark" aria-hidden="true">
						<Trophy strokeWidth={0.7} />
						<span>
							UM NOVO CICLO.
							<br />
							NOVAS HISTÓRIAS.
						</span>
					</div>
				</section>
				<div className="home-content">
					<section className="home-events" aria-labelledby="events-heading">
						<fieldset className="home-game-tabs" aria-label="Filtrar por jogo">
							{[
								["lol", "League of Legends"],
								["valorant", "VALORANT"],
							].map(([id, label]) => (
								<button
									key={id}
									type="button"
									aria-pressed={game === id}
									onClick={() => setGame(id)}
								>
									<span className={`game-symbol ${id}`}>
										{id === "lol" ? "L" : "V"}
									</span>
									{label}
								</button>
							))}
						</fieldset>
						<div className="home-list-heading">
							<div>
								<p className="home-eyebrow">DE OLHO NO QUE VEM</p>
								<h2 id="events-heading">
									Próximos campeonatos <span>{visible.length}</span>
								</h2>
							</div>
							<CalendarDays size={22} />
						</div>
						<div className="home-filters">
							<label className="home-search">
								<Search size={16} />
								<input
									aria-label="Buscar campeonato"
									placeholder="Buscar campeonato…"
									value={query}
									onChange={(event) => setQuery(event.target.value)}
								/>
							</label>
							<label className="home-region">
								Região{" "}
								<select
									value={region}
									onChange={(event) => setRegion(event.target.value)}
								>
									{[
										"Todas",
										"Global",
										"Brasil",
										"Américas",
										"EMEA",
										"Coreia",
										"China",
										"Pacífico",
									].map((item) => (
										<option key={item}>{item}</option>
									))}
								</select>
							</label>
						</div>
						<div className="home-table-label">
							<span>CAMPEONATO</span>
							<span>QUANDO</span>
						</div>
						<div className="home-event-list" aria-live="polite">
							{visible.map((event) =>
								event.simulator ? (
									<Link
										className="home-event"
										{...simulators[event.simulator]}
										key={`${event.game}-${event.name}`}
										aria-label={`Simular ${event.name}`}
									>
										<EventRow event={event} />
									</Link>
								) : (
									<a
										className="home-event"
										href={event.source}
										target="_blank"
										rel="noreferrer"
										key={`${event.game}-${event.name}`}
										aria-label={`${event.name} — fonte oficial`}
									>
										<EventRow event={event} />
									</a>
								),
							)}
							{visible.length === 0 && (
								<div className="home-empty">
									<Search size={28} />
									<h3>Nenhum campeonato encontrado</h3>
									<p>Tente outro nome ou escolha outra região.</p>
									<button
										type="button"
										onClick={() => {
											setQuery("");
											setRegion("Todas");
										}}
									>
										Limpar filtros
									</button>
								</div>
							)}
						</div>
						<p className="home-source-note">
							Agenda do calendário editorial · Datas sujeitas a alterações. Os
							campeonatos sem simulador abrem a fonte oficial.
						</p>
					</section>
					<aside className="home-aside">
						<section className="home-feature">
							<p className="home-eyebrow">SEU PALPITE. SEU CAMPEÃO.</p>
							<div className="feature-art" aria-hidden="true">
								<div />
								<div />
								<Trophy size={64} strokeWidth={1} />
							</div>
							<h2>
								O próximo resultado
								<br />
								pode ser o seu.
							</h2>
							<p>
								Decida as 31 séries do VCT Kickoff e veja quem vai ao Masters
								Seul.
							</p>
							<Link to="/simulacoes/kickoff">
								Simular o Kickoff <ArrowRight size={17} />
							</Link>
							<span className="feature-tag">VALORANT · KICKOFF 2027</span>
						</section>
						<section className="home-archive">
							<span className="archive-label">ARQUIVO · ENCERRADO</span>
							<Trophy size={27} strokeWidth={1.5} />
							<h2>Worlds 2026</h2>
							<p>
								Uma temporada para revisitar.
								<br />
								Como seria o seu Mundial?
							</p>
							<Link to="/simulacoes/worlds">
								Abrir simulador <ArrowUpRight size={15} />
							</Link>
						</section>
						<Link
							className="home-calendar-link"
							to="/calendario"
							search={game === "valorant" ? { game: "valorant" } : {}}
						>
							<CalendarDays size={20} />
							<span>
								<strong>Planeje sua torcida</strong>
								<small>Explore o calendário completo</small>
							</span>
							<ArrowRight size={17} />
						</Link>
					</aside>
				</div>
			</main>
			<footer className="home-footer">
				<Link className="home-brand" to="/">
					bracket.
				</Link>
				<span>Para quem acompanha. Para quem imagina.</span>
				<span>Projeto independente de esports</span>
			</footer>
		</div>
	);
}

function EventRow({ event }: { event: Event }) {
	return (
		<>
			<span
				className={`event-emblem ${event.category === "Internacional" ? "international" : ""}`}
			>
				{event.category === "Internacional" ? (
					<Trophy size={24} strokeWidth={1.5} />
				) : (
					<Globe2 size={24} strokeWidth={1.5} />
				)}
			</span>
			<div className="home-event-description">
				<h3>{event.name}</h3>
				<p>
					{event.category} <span>·</span> {event.region}
				</p>
			</div>
			<div className="home-event-date">
				<strong>{event.date ?? "Datas a confirmar"}</strong>
				<span>
					{event.simulator
						? "Simulador aberto"
						: event.date
							? "Próximo evento"
							: "Aguardando anúncio"}
				</span>
			</div>
			<ChevronRight size={17} />
		</>
	);
}
