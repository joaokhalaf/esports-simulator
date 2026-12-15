import { Link } from "@tanstack/react-router";
import { Trophy } from "lucide-react";
import "./tournament-home.css";

export function SiteHeader({ current }: { current: "home" | "simulator" }) {
	return (
		<header className="home-header">
			<div className="home-header-inner">
				<Link to="/" className="home-brand">
					<Trophy size={25} />
					<span>
						bracket<span className="brand-dot">.</span>
					</span>
				</Link>
				<nav aria-label="Navegação principal">
					<Link to="/" aria-current={current === "home" ? "page" : undefined}>
						Campeonatos
					</Link>
					<Link to="/calendario">Calendário</Link>
					<Link
						to="/simulacoes/kickoff"
						aria-current={current === "simulator" ? "page" : undefined}
					>
						Simulador
					</Link>
				</nav>
				<span className="home-season">TEMPORADA 2026 / 27</span>
			</div>
		</header>
	);
}
