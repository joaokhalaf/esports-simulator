# Qualificatório brasileiro · VCT Americas Kickoff 2027

A experiência em `/simulacoes/brasil` mostra o resultado final do
qualificatório, em uma base curada consultada em 25/12/2026.
Acesso pelo catálogo Valorant na home e pelo calendário. Não depende de coleta ou
API externa em runtime. É só leitura: não há
palpites. Cenários continuam disponíveis em `/simulacoes/americas`.

## Participantes e resultados

São seis classificados da primeira seletiva (incluindo repescagem), quatro da
segunda e seis convidados. As fontes ficam visíveis na tela: formato/datas da
Riot, suíço e playoffs da Liquipedia (CC BY-SA), participantes do VLR e cobertura da primeira seletiva THESPIKE.
A notícia sobre convidados NA não é fonte dos convites brasileiros.

A segunda seletiva classificou SÓ TEM VELHO, ARRANCA DREAMS, Master Bank e
0 intelecto. Os resultados mostrados são um recorte confirmado de séries decisivas,
não toda a chave aberta. W.O. é modelado separadamente e não recebe placar de mapas.
As séries reais não podem ser editadas. A fonte dos 16 participantes é
https://www.vlr.gg/event/3183/vct-2027-america-kickoff-brazil-qualifier-playoffs/swiss-stage.

A fase suíça (20–22/11) teve 16 equipes: duas vitórias classificaram e duas
derrotas eliminaram. Oito avançaram à dupla eliminação (26–29/11 e 3–6/12). A
2GAME foi campeã e está no Kickoff. A Elevate foi vice e jogou o Americas LCQ, que
aparece em `/simulacoes/americas`.

## Contrato

`brazilPlayed`, em `vct/brazil.ts`, deriva partidas, classificação, campeão e vice
do mesmo motor e dos mesmos dados (`played.ts`) da página das Américas. A página
não lê nem grava `localStorage`; palpites antigos em `vct-brazil-2027-draft-v1`
são ignorados.

## Verificação

- `pnpm --filter @esports-simulator/api exec tsx --test test/brazil.test.ts` cobre
  os 16 participantes, os placares, campeão e vice, e o W.O. sem placar de mapas.
- `pnpm exec playwright test tests/e2e/brazil.spec.ts` cobre os caminhos públicos,
  os resultados travados e a ausência de ações de simulação. O mesmo arquivo
  integra a suíte Cloudflare com D1 efêmero, sem PostgreSQL.
- `pnpm run ci` e `pnpm --filter web run check-types` validam políticas e build.
