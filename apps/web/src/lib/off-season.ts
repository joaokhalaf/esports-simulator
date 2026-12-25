import {
	type KickoffRegion,
	kickoffs,
} from "@esports-simulator/api/vct/kickoff";
import type { Score } from "@esports-simulator/api/worlds/model";
import type { SimulatorTeam } from "@/components/simulator-parts";

type OffSeasonEvent = {
	region: "Americas" | "EMEA" | "China" | "Pacific";
	name: string;
	dates: string;
	place: string;
	final: { winner: SimulatorTeam; loser: SimulatorTeam; score: Score };
	summary: string;
	source: { name: string; url: string };
};

const kickoffTeams = [...kickoffs.americas.teams, ...kickoffs.emea.teams];
function kickoffTeam(id: string): SimulatorTeam {
	const team = kickoffTeams.find((item) => item.id === id);
	if (!team) throw new Error(`Time fora do Kickoff: ${id}.`);
	return team;
}

const leviatan = kickoffTeam("leviatan");
const thieves = kickoffTeam("100t");
const g2 = kickoffTeam("g2");
const fnatic = kickoffTeam("fnatic");
const gentleMates = kickoffTeam("gentle-mates");

export const offSeasonCheckedAt = "25/12/2026";
export const offSeasonEvents: readonly OffSeasonEvent[] = [
	{
		region: "Americas",
		name: "Red Bull Home Ground",
		dates: "10 a 13 dez.",
		place: "Los Angeles",
		final: { winner: fnatic, loser: g2, score: [3, 0] },
		summary:
			"Segundo título da Fnatic em uma semana. Perdeu só para a YFP, nos grupos. Na final, virou um 9 a 4 na Abyss e fechou a Bind na prorrogação. A LOUD parou na semifinal.",
		source: {
			name: "THESPIKE",
			url: "https://www.thespike.gg/valorant/news/fnatic-sweeps-g2-3-0-win-red-bull-home-ground-2026/9419",
		},
	},
	{
		region: "Americas",
		name: "SEN City Classic",
		dates: "18 a 20 dez.",
		place: "Los Angeles",
		final: { winner: thieves, loser: fnatic, score: [2, 0] },
		summary:
			"A 100 Thieves ganhou os oito mapas que jogou, com o mesmo elenco de 2026. A Sentinels, dona da casa, ficou em terceiro. A LOUD não venceu nenhuma série.",
		source: {
			name: "Hotspawn",
			url: "https://www.hotspawn.com/valorant/news/100-thieves-sen-city-classic-gen-g-ges-asia",
		},
	},
	{
		region: "EMEA",
		name: "Project Blender",
		dates: "18 a 20 dez.",
		place: "Online",
		final: {
			winner: gentleMates,
			loser: { name: "Eintracht Frankfurt", code: "SGE" },
			score: [3, 1],
		},
		summary:
			"A Gentle Mates estreou o elenco com Boaster e Alfajer e perdeu só um mapa antes da final. kozzy foi o destaque, mas fica fora do começo do Kickoff por causa da idade.",
		source: {
			name: "Hotspawn",
			url: "https://www.hotspawn.com/valorant/news/gentle-mates-project-blender",
		},
	},
	{
		region: "China",
		name: "Shanghai Esports Masters",
		dates: "5 e 6 dez.",
		place: "Xangai",
		final: {
			winner: fnatic,
			loser: { name: "Bilibili Gaming", code: "BLG" },
			score: [3, 2],
		},
		summary:
			"Primeiro campeonato do elenco novo da Fnatic, agora comandado por valyn. Única equipe de fora da China, passou pela Dragon Ranger e só decidiu a final no quinto mapa.",
		source: {
			name: "Liquipedia",
			url: "https://liquipedia.net/valorant/Shanghai_Esports_Masters/2026",
		},
	},
	{
		region: "China",
		name: "Radiant International Invitational",
		dates: "6 a 12 dez.",
		place: "Xiamen",
		final: {
			winner: leviatan,
			loser: { name: "All Gamers", code: "AG" },
			score: [3, 2],
		},
		summary:
			"A LEVIATÁN perdia a final por 2 a 0 e virou, com 13 a 2 na Summit. O melhor da decisão foi lukxo, que veio da LOUD junto com erde.",
		source: {
			name: "Hotspawn",
			url: "https://www.hotspawn.com/valorant/news/leviatan-valorant-radiant-international",
		},
	},
	{
		region: "Pacific",
		name: "Gwangju Esports Series Asia",
		dates: "19 e 20 dez.",
		place: "Gwangju",
		final: {
			winner: { name: "Coreia", code: "KR" },
			loser: { name: "Ásia", code: "ASIA" },
			score: [3, 1],
		},
		summary:
			"Duelo entre regiões, sem um time campeão. Gen.G e Nongshim RedForce jogaram pela Coreia; RRQ e QT DIG∞, pela Ásia. A única derrota coreana foi da Nongshim para a RRQ.",
		source: {
			name: "Hotspawn",
			url: "https://www.hotspawn.com/valorant/news/100-thieves-sen-city-classic-gen-g-ges-asia",
		},
	},
];

export const offSeasonHighlights: Record<
	KickoffRegion,
	{ champions: readonly SimulatorTeam[]; text: string }
> = {
	americas: {
		champions: [leviatan, thieves],
		text: "LEVIATÁN e 100 Thieves chegam com título. LOUD e Sentinels pararam na semifinal do Red Bull Home Ground.",
	},
	emea: {
		champions: [fnatic, gentleMates],
		text: "Fnatic chega com dois títulos e Gentle Mates, com um. Team Vitality e Team Liquid pararam em semifinais.",
	},
};
