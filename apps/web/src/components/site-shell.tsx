import { Link } from "@tanstack/react-router";
import { Moon, Sun } from "lucide-react";
import type { ReactNode } from "react";
import {
	type ChampionshipId,
	championshipById,
	championships,
} from "@/lib/championships";
import { useTheme } from "./theme-provider";

export function SiteHeader() {
	const { resolvedTheme, setTheme } = useTheme();
	return (
		<header className="site-header">
			<div className="wrap site-bar">
				<Link to="/" className="site-brand">
					<svg width="24" height="20" viewBox="0 0 24 20" aria-hidden="true">
						<path
							d="M1 2h10v16H1M11 10h12"
							fill="none"
							stroke="currentColor"
							strokeWidth="3.5"
						/>
					</svg>
					bracket
				</Link>
				<nav aria-label="Navegação principal">
					<Link to="/" activeOptions={{ exact: true }}>
						Campeonatos
					</Link>
					<Link to="/calendario">Calendário</Link>
				</nav>
				<button
					type="button"
					className="site-theme"
					aria-label="Alternar tema claro e escuro"
					onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
				>
					<Sun size={18} className="sun" aria-hidden="true" />
					<Moon size={18} className="moon" aria-hidden="true" />
				</button>
			</div>
			<nav className="site-events" aria-label="Simuladores">
				<ul className="wrap">
					{championships.map(({ id, short, logo, link }) => (
						<li key={id}>
							<Link
								{...link}
								activeOptions={{ exact: id.startsWith("kickoff") }}
							>
								<img src={logo} alt="" />
								{short}
							</Link>
						</li>
					))}
				</ul>
			</nav>
		</header>
	);
}

export function SiteFooter() {
	return (
		<footer className="site-footer">
			<div className="wrap">
				<p>Seus palpites ficam salvos neste navegador.</p>
				<p>Projeto independente, sem vínculo com a Riot Games.</p>
			</div>
		</footer>
	);
}

export function EventLogo({ src, name }: { src?: string; name: string }) {
	return (
		<span className="event-logo" aria-hidden="true">
			{src ? <img src={src} alt="" /> : name.slice(0, 3).toUpperCase()}
		</span>
	);
}

export function EventHeader({
	id,
	place,
	children,
}: {
	id: ChampionshipId;
	place?: string;
	children?: ReactNode;
}) {
	const { name, game, dates, format, logo } = championshipById(id);
	return (
		<PageHeader
			name={name}
			logo={logo}
			facts={[game, dates, place, format].filter((item) => item !== undefined)}
		>
			{children}
		</PageHeader>
	);
}

export function PageHeader({
	name,
	logo,
	mark = name,
	facts,
	children,
}: {
	name: string;
	logo?: string;
	mark?: string;
	facts: readonly string[];
	children?: ReactNode;
}) {
	return (
		<header className="event-header">
			<div className="wrap">
				<div className="event-title">
					<EventLogo src={logo} name={mark} />
					<div>
						<h1>{name}</h1>
						<p className="event-meta">
							{facts.map((item) => (
								<span key={item}>{item}</span>
							))}
						</p>
					</div>
				</div>
				{children}
			</div>
		</header>
	);
}
