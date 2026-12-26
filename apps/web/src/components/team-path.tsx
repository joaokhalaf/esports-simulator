import type { BracketSeries } from "@esports-simulator/api/formats/bracket";
import type { ReactNode } from "react";
import { type SimulatorTeam, TeamLogo } from "./simulator-parts";

/** Half the gap between two rounds plus the card border, so vertical lines meet mid-gap. */
const gutter = 13;
/** Height of the horizontal run in the empty band above a lane. */
const band = 10;

export function teamCampaign(series: readonly BracketSeries[], team: string) {
	const all = series.filter(({ teams }) => teams.includes(team));
	return {
		all,
		last: all.at(-1),
		wins: all.filter(({ winner }) => winner === team).length,
		losses: all.filter(({ loser }) => loser === team).length,
	};
}

export function revealSeries(area: Element | null, key: string) {
	const card = area?.querySelector(`[data-series="${key}"]`);
	const scroller = card?.closest(".sim-scroll");
	if (!card || !scroller) return;
	const from = scroller.getBoundingClientRect();
	const to = card.getBoundingClientRect();
	scroller.scrollBy({
		left: to.left + to.width / 2 - from.left - from.width / 2,
		behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
			? "auto"
			: "smooth",
	});
}

export function TeamPicker({
	teams,
	selected,
	onSelect,
	children,
}: {
	teams: readonly (SimulatorTeam & { id: string })[];
	selected: string | null;
	onSelect: (team: string | null) => void;
	children: ReactNode;
}) {
	return (
		<section className="path-picker" aria-label="Trajetória de um time">
			<fieldset aria-label="Time para seguir na chave">
				{teams.map((team) => (
					<button
						key={team.id}
						type="button"
						aria-pressed={selected === team.id}
						aria-label={`Ver trajetória: ${team.name}`}
						title={team.name}
						onClick={() => onSelect(selected === team.id ? null : team.id)}
					>
						<TeamLogo key={team.image} team={team} />
						{team.code}
					</button>
				))}
			</fieldset>
			{selected && <p role="status">{children}</p>}
		</section>
	);
}

function pathBetween(svg: SVGSVGElement, path: SVGPathElement) {
	const area = svg.parentElement;
	const { from, to, team, lost } = path.dataset;
	const row = (key: string | undefined) =>
		area?.querySelector(`[data-series="${key}"] [data-team="${team}"]`);
	const source = row(from);
	const target = row(to);
	if (!source || !target) return "";
	const origin = svg.getBoundingClientRect();
	const a = source.getBoundingClientRect();
	const b = target.getBoundingClientRect();
	const x1 = a.right - origin.left;
	const y1 = a.top + a.height / 2 - origin.top;
	const x2 = b.left - origin.left;
	const y2 = b.top + b.height / 2 - origin.top;
	const exit = x1 + gutter;
	const enter = x2 - gutter;
	const away = lost === undefined ? 0 : origin.height;
	if (!a.width && !b.width) return "";
	const right = b.right - origin.left;
	const rises =
		lost === undefined &&
		source.closest(".sim-lane") !== target.closest(".sim-lane");
	if (rises && !a.width)
		return `M${right + gutter} ${origin.height}V${y2}H${right}`;
	if (rises && b.width) return `M${x1} ${y1}H${right + gutter}V${y2}H${right}`;
	if (!b.width) return `M${x1} ${y1}H${exit}V${away}`;
	if (!a.width) return `M${enter} ${origin.height - away}V${y2}H${x2}`;
	const sourceLane = source.closest(".sim-lane");
	const targetLane = target.closest(".sim-lane");
	if (sourceLane === targetLane) return `M${x1} ${y1}H${enter}V${y2}H${x2}`;
	const top = targetLane?.getBoundingClientRect().top ?? origin.top;
	const channel = top - origin.top - band;
	return `M${x1} ${y1}H${exit}V${channel}H${enter}V${y2}H${x2}`;
}

function drawPaths(svg: SVGSVGElement | null) {
	const area = svg?.parentElement;
	if (!svg || !area) return;
	const draw = () => {
		for (const path of svg.querySelectorAll("path"))
			path.setAttribute("d", pathBetween(svg, path));
	};
	draw();
	const resize = new ResizeObserver(draw);
	resize.observe(area);
	area.addEventListener("scroll", draw, true);
	return () => {
		resize.disconnect();
		area.removeEventListener("scroll", draw, true);
	};
}

/** Draws the team's way through the cards inside, dashed after each loss. */
export function TeamPathArea({
	series,
	team,
	children,
}: {
	series: readonly BracketSeries[];
	team: string | null;
	children: ReactNode;
}) {
	const steps = team ? teamCampaign(series, team).all : [];
	return (
		<div className="path-area" data-tracing={team ?? undefined}>
			{team && steps.length > 1 && (
				<svg ref={(svg) => drawPaths(svg)} aria-hidden="true">
					{steps.slice(1).map(({ key }, index) => (
						<path
							key={key}
							data-from={steps[index]?.key}
							data-to={key}
							data-team={team}
							data-lost={steps[index]?.loser === team ? "" : undefined}
						/>
					))}
				</svg>
			)}
			{children}
		</div>
	);
}
