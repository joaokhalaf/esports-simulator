# Coleta das Américas no VLR

O servidor coleta as páginas públicas de partidas de seis eventos do VLR: os
playoffs (suíço e dupla eliminação) do Brasil (3183), da América do Norte (3179),
do LATAM Norte (3184) e do LATAM Sul (3185), a final LATAM (3188) e o Last Chance
Qualifier (3180). As seletivas abertas ficam fora: as páginas misturam a seletiva
1 e a 2, e só os classificados importam para o simulador. Não usa uma API oficial
nem a instância pública de vlrggapi. As URLs são fixas; nenhum parâmetro de
usuário escolhe o destino. Redirects são recusados, cada resposta tem limite de
2 MB e timeout de 15 segundos. Cheerio/slim interpreta HTML, sem executar scripts
ou carregar recursos.

Node coleta no início e no timer existente; Worker coleta pelo cron existente de
cinco minutos. Entre 5/nov e 20/dez/2026 o cache compartilhado tem TTL de cinco
minutos; fora da janela, 24 horas. Não existe endpoint público de coleta. O
frontend lê a API de cache a cada minuto. Falhas não sobrescrevem o último dado
válido. A data mostrada é a última coleta válida, não a última tentativa.

O parser exige identidade da página, contador de partidas, quantidade exata de
cards, IDs únicos e campos válidos. Não aceita truncamento, desafios ou redução
de cobertura em relação à versão armazenada. Alterações legítimas que removam
partidas exigem revisar a fonte e o contrato; não limpar o cache automaticamente.
A escrita usa timestamp condicional para impedir publicação atrasada.

Snapshots ficam em vct_results, separados do Worlds, nos adapters PostgreSQL e
D1. A API pública vct.americas só lê o cache. O stream /api/stream emite americas
com o identificador dentro do payload, preservando o Last-Event-ID do Worlds.

Placares parciais têm indicação própria e nunca viram resultado oficial.
Completed com 0–0 ou contra TBD sem placar completo é indisponível, sem inferir
W.O.; forfeit só aparece com anotação explícita e vencedor inequívoco. Placares
numéricos são identificados como informados pelo VLR, sem garantir mapas jogados.

`officialAmericas` transforma o snapshot em resultados oficiais. Uma região só
vira oficial quando todas as séries do suíço e dos playoffs estão encerradas com
placar válido; até lá, a página simula a região como antes. A final LATAM, o
grupo do LCQ e a final do LCQ entram série a série, pelo par de equipes. O motor
das Américas usa esses resultados só nas regiões com dados publicados; um
cenário com equipes de exemplo continua livre. Nomes do VLR que diferem da base
curada passam pela tabela de apelidos em `official-results.ts`.

O simulador do Kickoff Americas usa o mesmo snapshot para nomear as vagas LATAM e LCQ
assim que cada final termina. Quando a Riot publica o confronto de estreia, os dados
dela substituem o nome vindo do VLR.

A aba Partidas · VLR da página do Brasil mostra só o evento 3183.

As fixtures offline são as páginas reais dos seis eventos, salvas em 18/dez/2026,
antes da final do LCQ. Os testes não acessam o site.

Antes de implantar, aplique as migrações PostgreSQL ou D1 pelos scripts existentes.
Os testes de Worker aplicam todas as migrações D1 em banco efêmero.
Não foram alteradas credenciais nem proteções do forge. Revisão de segurança
focada cobre destinos fixos, redirects, limites, HTML como dados e leitura pública
sem mutação. Isso não constitui auditoria completa com sandbox de execução.
