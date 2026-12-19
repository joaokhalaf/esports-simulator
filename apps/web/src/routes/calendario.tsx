import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays } from "lucide-react";
import {
	type CalendarEvent,
	lolInternationalEvents,
	lolRegionalEvents,
	vctInternationalEvents,
	vctQualifiers,
	vctRegionalEvents,
} from "@/lib/calendar-events";
import {
	type ChampionshipId,
	championshipById,
	eventLogo,
} from "@/lib/championships";

export const Route = createFileRoute("/calendario")({
	component: InternationalCalendar,
	head: () => ({ meta: [{ title: "Calendário internacional · bracket" }] }),
	validateSearch: (search: Record<string, unknown>): { game?: "valorant" } =>
		search.game === "valorant" ? { game: "valorant" } : {},
});

function InternationalCalendar() {
	const { game } = Route.useSearch();
	const isValorant = game === "valorant";
	return (
		<>
			<header className="event-header">
				<div className="wrap">
					<div className="event-title">
						<div>
							<h1>Calendário internacional</h1>
							<p className="event-meta">
								Datas oficiais de ligas, classificatórias e torneios de 2026 e
								2027.
							</p>
						</div>
					</div>
					<nav className="tabs" aria-label="Jogos no calendário">
						<Link to="/calendario" search={{}} activeOptions={{ exact: true }}>
							League of Legends
						</Link>
						<Link
							to="/calendario"
							search={{ game: "valorant" }}
							activeOptions={{ exact: true }}
						>
							Valorant
						</Link>
					</nav>
				</div>
			</header>
			<main className="wrap calendar">
				{isValorant ? <ValorantCalendar /> : <LolCalendar />}
				<p className="sources">
					<span>
						Fontes consultadas em{" "}
						<time dateTime="2026-11-08">8 de novembro de 2026</time>.
					</span>
				</p>
			</main>
		</>
	);
}

function SimulatorLinks({
	items,
}: {
	items: readonly { id: ChampionshipId; action: string }[];
}) {
	return (
		<section aria-label="Simuladores abertos">
			<h2 className="section-title">Abertos para simular</h2>
			<ul>
				{items.map(({ id, action }) => {
					const { name, dates, logo, link } = championshipById(id);
					return (
						<li key={id}>
							<span className="home-logo">
								<img src={logo} alt="" />
							</span>
							<div>
								<h3>{name}</h3>
								<p>{dates}</p>
							</div>
							<Link {...link} className="btn">
								{action}
								<ArrowRight size={15} aria-hidden="true" />
							</Link>
						</li>
					);
				})}
			</ul>
		</section>
	);
}

function LolCalendar() {
	return (
		<>
			<SimulatorLinks
				items={[
					{ id: "lec", action: "Simular a LEC" },
					{ id: "cblol", action: "Simular a Copa CBLOL" },
					{ id: "worlds", action: "Simular Worlds 2026" },
				]}
			/>
			<EventSection title="Ligas regionais" events={lolRegionalEvents} />
			<EventSection
				title="Internacionais de 2027"
				events={lolInternationalEvents}
			/>
		</>
	);
}

function ValorantCalendar() {
	return (
		<>
			<SimulatorLinks
				items={[
					{ id: "kickoff-americas", action: "Simular o Kickoff Americas" },
					{ id: "kickoff-emea", action: "Simular o Kickoff EMEA" },
					{ id: "brasil", action: "Simular qualificatório brasileiro" },
					{ id: "americas", action: "Simular classificatórias das Américas" },
				]}
			/>
			{vctQualifiers.map(({ region, events }) => (
				<EventSection
					key={region}
					title={region}
					events={events}
					logo={eventLogo(region.replace("VCT", "Kickoff"))}
				/>
			))}
			<EventSection
				title="Etapas regionais de 2027"
				events={vctRegionalEvents}
			/>
			<EventSection
				title="Torneios internacionais"
				events={vctInternationalEvents}
			/>
		</>
	);
}

function EventSection({
	title,
	events,
	logo: sectionLogo,
}: {
	title: string;
	events: CalendarEvent[];
	logo?: string;
}) {
	return (
		<section aria-label={title}>
			<h2 className="section-title">{title}</h2>
			<ul>
				{events.map((event) => {
					const logo = eventLogo(event.name) ?? sectionLogo;
					return (
						<li key={event.name}>
							<span className="home-logo">
								{logo ? <img src={logo} alt="" /> : <CalendarDays size={17} />}
							</span>
							<div>
								<h3>{event.name}</h3>
								<p>{event.detail}</p>
							</div>
							<b className={event.date ? undefined : "is-open"}>
								{event.date ?? "Datas a confirmar"}
							</b>
							<a
								href={event.source}
								aria-label={`Fonte oficial de ${event.name}`}
								className="link"
							>
								Fonte
							</a>
						</li>
					);
				})}
			</ul>
		</section>
	);
}
