import { cblolTeams } from "@esports-simulator/api/cblol/cup";
import {
	lecRegular,
	lecSchedule,
	lecTeams,
} from "@esports-simulator/api/lec/winter";
import { kickoffs } from "@esports-simulator/api/vct/kickoff";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Search } from "lucide-react";
import { useState } from "react";
import {
	type CalendarEvent,
	lolInternationalEvents,
	lolRegionalEvents,
	vctInternationalEvents,
	vctRegionalEvents,
} from "@/lib/calendar-events";
import {
	type Championship,
	type ChampionshipId,
	championshipById,
	championships,
	eventLogo,
	savedPicks,
} from "@/lib/championships";
import { formatMatchDate, TeamLogo } from "./simulator-parts";

type Game = "lol" | "valorant";
type Event = CalendarEvent & { game: Game; region: string };

const leagueRegions: Record<string, string> = {
	CBLOL: "Brasil",
	LCS: "Américas",
	LEC: "EMEA",
	LCK: "Coreia",
	LPL: "China",
	LCP: "Pacífico",
	Americas: "Américas",
	EMEA: "EMEA",
	Pacific: "Pacífico",
	CN: "China",
};
const withRegion =
	(game: Game) =>
	(event: CalendarEvent): Event => ({
		...event,
		game,
		region:
			event.name
				.split(" ")
				.map((word) => leagueRegions[word])
				.find(Boolean) ?? "Global",
	});
const events = [
	...lolRegionalEvents
		.filter(({ name }) => name.endsWith("2027"))
		.map(withRegion("lol")),
	...vctRegionalEvents.map(withRegion("valorant")),
	...lolInternationalEvents.map(withRegion("lol")),
	...vctInternationalEvents
		.filter(({ name }) => name.endsWith("2027"))
		.map(withRegion("valorant")),
].sort((a, b) => Number(!!b.simulator) - Number(!!a.simulator));
const regions = ["Todas", ...new Set(events.map(({ region }) => region))];
const games = [
	{ id: "all", label: "Todos" },
	{ id: "lol", label: "League of Legends" },
	{ id: "valorant", label: "Valorant" },
] as const;

const lineups: Partial<Record<ChampionshipId, readonly { image: string }[]>> = {
	lec: lecTeams,
	cblol: cblolTeams,
	"kickoff-americas": kickoffs.americas.teams,
	"kickoff-emea": kickoffs.emea.teams,
};
const featured = championships.filter(({ id }) => lineups[id]);
const season2026 = championships.filter(({ id }) => !lineups[id]);

function nextGames() {
	const now = Date.now();
	return lecRegular.series
		.map(({ key, slots }) => ({
			key,
			startTime: lecSchedule.get(key) ?? "",
			teams: slots.map((slot) =>
				slot.from === "entrant" ? lecTeams[slot.index] : undefined,
			),
		}))
		.filter(({ startTime }) => Date.parse(startTime) > now)
		.sort((a, b) => a.startTime.localeCompare(b.startTime))
		.slice(0, 8);
}

export function TournamentHome() {
	const [game, setGame] = useState<(typeof games)[number]["id"]>("all");
	const [region, setRegion] = useState("Todas");
	const [query, setQuery] = useState("");
	const search = query.trim().toLocaleLowerCase("pt-BR");
	const visible = events.filter(
		(event) =>
			(game === "all" || event.game === game) &&
			(region === "Todas" || event.region === region) &&
			`${event.name} ${event.detail}`
				.toLocaleLowerCase("pt-BR")
				.includes(search),
	);
	const upcoming = nextGames();

	return (
		<main className="wrap home">
			<header className="home-heading">
				<h1>Simule os campeonatos de LoL e Valorant</h1>
				<p>
					Toque em quem vence cada série. A tabela e a chave mudam na hora, e
					seus palpites ficam salvos aqui.
				</p>
			</header>

			<section aria-label="Começam em janeiro">
				<ul className="home-featured">
					{featured.map((championship) => (
						<FeaturedChampionship
							key={championship.id}
							championship={championship}
						/>
					))}
				</ul>
			</section>

			<section className="home-archive" aria-labelledby="season-2026">
				<h2 id="season-2026" className="section-title">
					Temporada 2026
				</h2>
				<ul>
					{season2026.map((championship) => (
						<li key={championship.id}>
							<Link {...championship.link}>
								<span className="home-logo">
									<img src={championship.logo} alt="" />
								</span>
								<span>
									<h3>{championship.name}</h3>
									<small>{championship.dates}</small>
								</span>
								<PicksStatus championship={championship} />
							</Link>
						</li>
					))}
				</ul>
			</section>

			<div className="home-columns">
				<section aria-labelledby="agenda">
					<div className="home-agenda-heading">
						<h2 id="agenda" className="section-title">
							Agenda de 2027
						</h2>
						<Link
							to="/calendario"
							search={game === "valorant" ? { game: "valorant" } : {}}
							className="link"
						>
							Calendário completo
						</Link>
					</div>
					<div className="home-filters">
						<fieldset className="segmented" aria-label="Filtrar por jogo">
							{games.map(({ id, label }) => (
								<button
									key={id}
									type="button"
									aria-pressed={game === id}
									onClick={() => setGame(id)}
								>
									{label}
								</button>
							))}
						</fieldset>
						<label className="home-search">
							<Search size={16} aria-hidden="true" />
							<input
								aria-label="Buscar campeonato"
								placeholder="Buscar campeonato"
								value={query}
								onChange={(event) => setQuery(event.target.value)}
							/>
						</label>
						<label className="home-region">
							Região
							<select
								value={region}
								onChange={(event) => setRegion(event.target.value)}
							>
								{regions.map((item) => (
									<option key={item}>{item}</option>
								))}
							</select>
						</label>
					</div>
					<div className="home-agenda" aria-live="polite">
						{visible.map((event) => (
							<AgendaRow key={`${event.game}-${event.name}`} event={event} />
						))}
						{visible.length === 0 && (
							<div className="home-empty">
								<h3>Nenhum campeonato encontrado</h3>
								<p>Tente outro nome, jogo ou região.</p>
								<button
									type="button"
									className="btn"
									onClick={() => {
										setQuery("");
										setRegion("Todas");
										setGame("all");
									}}
								>
									Limpar filtros
								</button>
							</div>
						)}
					</div>
				</section>

				{upcoming.length > 0 && (
					<section aria-labelledby="next-games">
						<h2 id="next-games" className="section-title">
							Próximos jogos da LEC
						</h2>
						<ol className="home-games">
							{upcoming.map(({ key, startTime, teams }) => (
								<li key={key}>
									<time dateTime={startTime}>{formatMatchDate(startTime)}</time>
									{teams.map((team) => (
										<span key={team?.id}>
											<TeamLogo team={team} />
											{team?.name}
										</span>
									))}
								</li>
							))}
						</ol>
						<Link to="/simulacoes/lec" search={{}} className="btn">
							Dar palpites na LEC <ArrowRight size={15} aria-hidden="true" />
						</Link>
					</section>
				)}
			</div>
		</main>
	);
}

function PicksStatus({ championship }: { championship: Championship }) {
	const picks = savedPicks(championship);
	return (
		<strong className={picks ? "home-status has-picks" : "home-status"}>
			{picks
				? `Continuar · ${picks}`
				: championship.storageKey
					? "Simular"
					: "Ver resultados"}
			<ArrowRight size={15} aria-hidden="true" />
		</strong>
	);
}

function FeaturedChampionship({
	championship,
}: {
	championship: Championship;
}) {
	const { id, name, game, dates, format, logo, link } = championship;
	return (
		<li>
			<Link {...link}>
				<div className="home-poster">
					<img src={logo} alt="" />
					<h2>{name}</h2>
					<div className="home-lineup" aria-hidden="true">
						{lineups[id]
							?.filter(({ image }) => image)
							.map(({ image }) => (
								<img key={image} src={image} alt="" />
							))}
					</div>
				</div>
				<div className="home-facts">
					<p>
						<b>{dates}</b>
						<span>{game}</span>
						<span>{format}</span>
					</p>
					<PicksStatus championship={championship} />
				</div>
			</Link>
		</li>
	);
}

function AgendaRow({ event }: { event: Event }) {
	const logo = eventLogo(event.name);
	const content = (
		<>
			<span className="home-logo">
				{logo ? (
					<img src={logo} alt="" />
				) : event.game === "lol" ? (
					"LoL"
				) : (
					"VAL"
				)}
			</span>
			<h3>{event.name}</h3>
			<span className="home-agenda-region">{event.region}</span>
			<span className={event.date ? "home-date" : "home-date is-open"}>
				{event.date ?? "A confirmar"}
			</span>
			<span className="home-agenda-action">
				{event.simulator ? (
					"Simular"
				) : (
					<ArrowUpRight size={15} aria-hidden="true" />
				)}
			</span>
		</>
	);
	return event.simulator ? (
		<Link
			className="home-event"
			{...championshipById(event.simulator).link}
			aria-label={`Simular ${event.name}`}
		>
			{content}
		</Link>
	) : (
		<a
			className="home-event"
			href={event.source}
			target="_blank"
			rel="noreferrer"
			aria-label={`${event.name}, fonte oficial`}
		>
			{content}
		</a>
	);
}
