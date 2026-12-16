import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowUpRight, CalendarDays, Trophy } from "lucide-react";
import {
	type CalendarEvent,
	lolInternationalEvents,
	lolRegionalEvents,
	vctInternationalEvents,
	vctQualifiers,
	vctRegionalEvents,
} from "@/lib/calendar-events";

export const Route = createFileRoute("/calendario")({
	component: InternationalCalendar,
	head: () => ({ meta: [{ title: "bracket. · Calendário internacional" }] }),
	validateSearch: (search: Record<string, unknown>): { game?: "valorant" } =>
		search.game === "valorant" ? { game: "valorant" } : {},
});

const worlds2026 = "https://lolesports.com/en-GB/news/worlds-2026-primer";

function InternationalCalendar() {
	const { game } = Route.useSearch();
	const isValorant = game === "valorant";
	return (
		<main className="bg-bg text-fg min-h-svh px-5 py-8 sm:px-10 sm:py-12">
			<div className="mx-auto max-w-4xl">
				<Link
					to="/"
					className="text-brand-text inline-flex items-center gap-2 text-sm font-semibold hover:underline"
				>
					<ArrowLeft size={16} aria-hidden="true" /> Voltar aos campeonatos
				</Link>
				<header className="my-8">
					<p className="text-brand-text mb-2 flex items-center gap-2 text-xs font-bold tracking-widest uppercase">
						<CalendarDays size={16} aria-hidden="true" /> Esports · 2026–2027
					</p>
					<h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
						Calendário internacional
					</h1>
					<p className="text-fg-muted mt-3 max-w-xl text-sm sm:text-base">
						Datas oficiais de ligas regionais, classificatórias e torneios
						internacionais.
					</p>
				</header>
				<nav
					aria-label="Jogos no calendário"
					className="mb-6 flex flex-wrap gap-2"
				>
					<Link
						to="/calendario"
						search={{}}
						activeOptions={{ exact: true }}
						className="border-line-strong text-brand-text hover:bg-brand-soft aria-[current=page]:border-brand aria-[current=page]:bg-brand aria-[current=page]:text-on-brand rounded-md border px-4 py-2 text-sm font-semibold"
					>
						League of Legends
					</Link>
					<Link
						to="/calendario"
						search={{ game: "valorant" }}
						activeOptions={{ exact: true }}
						className="border-line-strong text-brand-text hover:bg-brand-soft aria-[current=page]:border-brand aria-[current=page]:bg-brand aria-[current=page]:text-on-brand rounded-md border px-4 py-2 text-sm font-semibold"
					>
						Valorant
					</Link>
				</nav>
				{isValorant ? <ValorantCalendar /> : <LolCalendar />}
				<p className="text-fg-muted mt-5 text-xs">
					Fontes consultadas em{" "}
					<time dateTime="2026-11-08">8 de novembro de 2026</time>.
				</p>
			</div>
		</main>
	);
}

function LolCalendar() {
	return (
		<>
			<section
				aria-labelledby="worlds-calendar-heading"
				className="bg-hero text-hero-text rounded-2xl p-6 sm:p-8"
			>
				<p className="text-hero-muted mb-3 flex items-center gap-2 text-xs font-bold tracking-widest uppercase">
					<Trophy size={16} aria-hidden="true" /> Encerrado · 2026
				</p>
				<h2 id="worlds-calendar-heading" className="text-2xl font-bold">
					Worlds 2026
				</h2>
				<p className="text-hero-muted mt-2 text-sm">
					15 de outubro a 14 de novembro · Estados Unidos
				</p>
				<p className="mt-3 font-semibold">
					Grande final em <time dateTime="2026-11-14">14 de novembro</time> ·
					Brooklyn, Nova York
				</p>
				<div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm font-semibold">
					<Link
						to="/simulacoes/worlds"
						className="bg-brand text-on-brand rounded-md px-3 py-2 font-semibold hover:brightness-110"
					>
						Simular Worlds 2026
					</Link>
					<a
						href={worlds2026}
						className="inline-flex items-center gap-1 hover:underline"
					>
						Anúncio oficial <ArrowUpRight size={15} aria-hidden="true" />
					</a>
				</div>
			</section>
			<section className="bg-hero text-hero-text mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6 sm:px-8">
				<div>
					<h2 className="text-xl font-bold">LEC Winter 2027</h2>
					<p className="text-hero-muted mt-2 text-sm">
						15 de janeiro a 14 de março · 10 times, 6 nos playoffs
					</p>
				</div>
				<Link
					to="/simulacoes/lec"
					className="bg-brand text-on-brand rounded-md px-3 py-2 text-sm font-semibold hover:brightness-110"
				>
					Simular a LEC
				</Link>
			</section>
			<EventSection title="Ligas regionais" events={lolRegionalEvents} />
			<EventSection
				title="Internacionais · 2027"
				events={lolInternationalEvents}
			/>
		</>
	);
}

function ValorantCalendar() {
	return (
		<>
			<section className="bg-hero text-hero-text rounded-2xl p-6 sm:p-8">
				<h2 className="text-2xl font-bold">
					Classificatórias para o VCT Kickoff 2027
				</h2>
				<p className="text-hero-muted mt-2 text-sm">
					As seletivas acontecem em 2026 e valem vagas no Kickoff de janeiro de
					2027. As datas seguem o calendário local de cada organizador.
				</p>
				<Link
					to="/simulacoes/kickoff"
					className="bg-brand text-on-brand mt-5 mr-3 inline-flex rounded-md px-3 py-2 text-sm font-semibold hover:brightness-110"
				>
					Simular o Kickoff
				</Link>
				<Link
					to="/simulacoes/brasil"
					className="border-hero-muted mt-5 mr-3 inline-flex rounded-md border px-3 py-2 text-sm font-semibold hover:underline"
				>
					Simular qualificatório brasileiro
				</Link>
				<Link
					to="/simulacoes/americas"
					className="border-hero-muted mt-5 mr-3 inline-flex rounded-md border px-3 py-2 text-sm font-semibold hover:underline"
				>
					Simular classificatórias das Américas
				</Link>
			</section>
			{vctQualifiers.map(({ region, events }) => (
				<EventSection key={region} title={region} events={events} />
			))}
			<EventSection
				title="Etapas regionais · 2027"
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
}: {
	title: string;
	events: CalendarEvent[];
}) {
	return (
		<section aria-label={title} className="mt-8">
			<h2 className="mb-4 text-xl font-bold">{title}</h2>
			<ul className="divide-line border-line bg-surface divide-y overflow-hidden rounded-xl border">
				{events.map((event) => (
					<li
						key={event.name}
						className="grid gap-2 p-4 sm:grid-cols-[11rem_1fr_auto] sm:items-center sm:gap-4 sm:p-5"
					>
						<p className="text-brand-text text-sm font-bold">
							{event.date ?? "Datas a confirmar"}
						</p>
						<div>
							<h3 className="font-semibold">{event.name}</h3>
							<p className="text-fg-muted mt-1 text-sm">{event.detail}</p>
						</div>
						<a
							href={event.source}
							aria-label={`Fonte oficial de ${event.name}`}
							className="text-brand-text inline-flex w-fit items-center gap-1 text-xs font-semibold hover:underline"
						>
							Fonte oficial <ArrowUpRight size={14} aria-hidden="true" />
						</a>
					</li>
				))}
			</ul>
		</section>
	);
}
