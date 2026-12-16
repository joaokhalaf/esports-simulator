# bracket. · guia de design

Registro do que já existe no código em 15/12/2026. O que aparece como "(assumido)" ainda não foi confirmado.

## Product

Simulador de campeonatos de esports. A pessoa escolhe placares e vê quem avança. Não é site de notícias. Entra, simula e sai com um cenário, sem cadastro. Meta: reunir todos os campeonatos de LoL e Valorant de forma fácil e rápida.

## Audience and voice

Jogadores e fãs brasileiros. Português do Brasil, frases curtas. Termos do cenário continuam como a comunidade usa (Kickoff, MD3, LCQ). Muitos acessos pelo celular (assumido).

## Mood

Escuro, competitivo e limpo (assumido, a partir do redesign). Segue o tema do sistema: claro e escuro.

## Brand

Design system source: `apps/web/src/theme.css` (tokens) e `apps/web/src/index.css` (peças). Marca: "bracket." com troféu. Destaque ciano, fonte Inter.

## References

A confirmar. A evitar: cara de portal de notícias.

## Constraints

- Cores só pelos tokens; nada de valor solto na página.
- Sem novo `useEffect` (ver `AGENTS.md`).
- Palpites ficam no navegador.
- Resultado real, palpite e vaga em aberto precisam ser distintos sem depender só de cor.

## Decisions log

- 2026-12-15 — Kickoff usa a home nova e o redesign, para não desenhar a tela duas vezes.
- 2026-12-15 — Kickoff com três chaves empilhadas no desktop e uma por vez no celular, para mostrar quem cai para onde sem espremer os nomes.
- 2026-12-15 — Um toque no vencedor já avança o time (2–0 ou 3–0); o placar se ajusta no próprio card. Com 31 séries, três toques por série cansam.
- 2026-12-15 — Resultados oficiais entram travados, com cadeado e texto. Série ao vivo continua aberta a palpite.
- 2026-12-15 — Home abre em Valorant, com os campeonatos simuláveis primeiro, enquanto o Kickoff é o próximo evento.
- 2026-12-16 — LEC em duas etapas (fase de pontos e playoffs), escolha do dono do projeto. No celular, jogos e tabela viram abas.
- 2026-12-16 — Playoffs da LEC só aceitam palpite com os 45 jogos decididos; antes, a chave mostra a projeção da tabela de agora.
- 2026-12-16 — A tabela da LEC diz qual critério deixou o time atrás, para o desempate não parecer erro.
- 2026-12-16 — Card de série, escudo, avisos e rascunho viram peças comuns (`simulator-parts.tsx`, `simulator.css`) para os próximos campeonatos.

## Open questions

- O regulamento da LEC 2027 ainda não saiu. Desempates e chave seguem o de 2026.
- Referências visuais.
