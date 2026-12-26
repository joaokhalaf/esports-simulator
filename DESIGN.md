# bracket · guia de design

Registro do que existe no código em 16/12/2026. O que aparece como "(assumido)" ainda não foi confirmado.

## Product

Simulador de campeonatos de esports. A pessoa escolhe placares e vê quem avança. Não é site de notícias. Entra, simula e sai com um cenário, sem cadastro. Meta: reunir todos os campeonatos de LoL e Valorant de forma fácil e rápida.

## Audience and voice

Jogadores e fãs brasileiros. Português do Brasil, frases curtas. Termos do cenário continuam como a comunidade usa (Kickoff, MD3, LCQ). Muitos acessos pelo celular (assumido).

## Mood

Tabela de campeonato impressa, marcada com caneta marca-texto. Denso, direto, sem enfeite. Claro e escuro seguem o sistema, com botão para trocar.

## Brand

- Design system source: `apps/web/src/styles/`. `theme.css` tem os tokens, `site.css` as peças comuns (cabeçalho, abas, botões, vagas, tabela), `simulator.css` a chave de um toque, `worlds.css` o card com confirmação, as classificatórias e o calendário.
- Marca: "bracket" com o desenho de uma chave em amarelo.
- **Amarelo (`--pick`) significa só uma coisa: escolha da pessoa.** Palpite, progresso salvo, campeão da simulação e onde ela está no menu. Nunca enfeite.
- Preto cheio (`--solid`, branco no escuro) é resultado oficial, com cadeado. Também é o botão principal e o filtro ativo.
- O resto é neutro. As outras cores vêm dos logos, sempre sobre quadrado preto, porque os arquivos oficiais são feitos para fundo escuro.
- Fonte: Archivo variável, servida pelo próprio site. Títulos largos e pesados (`font-stretch` 108 a 118%), números tabulares.
- Linhas finas, cantos retos ou de 4px, sombra só em menu flutuante.

## References

- VLR.gg: pegar a densidade e o card de chave em linhas; evitar o texto minúsculo.
- FotMob: pegar o cabeçalho único do campeonato com abas; evitar os cards arredondados.
- Strafe: pegar a faixa de campeonatos sempre visível.
- LoL Esports e VCT: pegar logos e datas como protagonistas; evitar banners.
- Evitar sempre: slogan, troféu decorativo, rótulo em maiúsculas espaçadas, brilho ciano em azul-marinho, confete, cara de portal de notícias.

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
- 2026-12-16 — Redesign completo a pedido do dono do projeto, que achou o visual anterior genérico. Direção: tabela impressa com marca-texto amarelo. As decisões de 15/12 sobre fluxo continuam; as visuais foram substituídas.
- 2026-12-16 — Todas as páginas usam a mesma casca: faixa de campeonatos, cabeçalho do campeonato com abas e barra de ações. A barra lateral do Worlds saiu.
- 2026-12-16 — A home mostra primeiro os campeonatos abertos, com os times, e o botão vira "Continuar" quando há palpites salvos. Substitui abrir em Valorant.
- 2026-12-16 — `lib/championships.ts` é a lista única de simuladores. Campeonato novo entra ali e aparece na faixa, na home e no cabeçalho.
- 2026-12-16 — Confete e halo do campeão deram lugar a uma faixa amarela com o nome do time.
- 2026-12-16 — Qualificatório brasileiro abre no resultado oficial, travado, quando o torneio termina. "Do início" guarda os palpites; quem já tem palpites salvos abre neles.
- 2026-12-16 — Compartilhar começa pela LEC e pelos Kickoffs. O link leva a simulação inteira, sem login e sem banco, e quem abre vê a chave como estava no envio.
- 2026-12-16 — A imagem mostra o pódio, não a chave: 31 séries não se leem no celular. Só existe com o pódio completo.
- 2026-12-16 — "Usar este palpite" avisa quantos palpites salvos serão trocados e oferece desfazer.
- 2026-12-18 — Copa CBLOL reaproveita a página da LEC; a fase de entrada vira uma terceira chave, antes da superior.
- 2026-12-18 — Na Copa, sem escolha da pessoa, o 1º enfrenta o pior colocado que venceu as quartas. A escolha aparece acima da chave.
- 2026-12-18 — Série MD1 não mostra seletor de placar: só existe 1–0.
- 2026-12-25 — Resumo da off-season do VCT: página só de leitura por região, aberta por uma chamada no topo dos Kickoffs e pela terceira aba. No calendário ninguém acharia, e uma aba no menu principal teria cara de portal de notícias.
- 2026-12-25 — O resumo tem final, data, lugar e até quatro frases com fonte. Não é notícia: só entram campeonatos encerrados com times do VCT.
- 2026-12-25 — Nada aparece vazio: pódio e campeão só entram na tela quando há time. Com a grande final montada e sem vencedor, os dois finalistas ocupam o lugar de campeão e vice. Substitui "A definir".
- 2026-12-25 — No Kickoff, escolher um time desenha a trajetória dele nas três chaves: linha cheia depois de vitória, tracejada depois de derrota. A chave não muda. Foram testadas e descartadas por enquanto uma série por vez e uma tabela por time.
- 2026-12-26 — Sem legenda explicativa: saem a regra ao lado do nome da chave, "séries decididas. Toque em quem vence", as fontes do Kickoff e o aviso de resultados fora do ar. Texto só quando muda o que a pessoa faz ou quando o resultado oficial está atrasado.

## Open questions

- O regulamento da LEC 2027 ainda não saiu. Desempates e chave seguem o de 2026.
- O regulamento da Copa CBLOL 2027 não foi encontrado. A chave e os desempates foram deduzidos dos resultados da Copa 2026; o último desempate (ordem da Copa anterior) é escolha nossa.
- O card do Worlds e das classificatórias ainda pede confirmação do placar; Kickoff e LEC resolvem em um toque. Unificar?
