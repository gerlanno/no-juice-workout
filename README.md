# NOJUICE Workout

App de musculação para registrar o próprio treino: rotinas, séries com
carga/reps e desempenho anterior, timer de descanso, biblioteca de
697 exercícios com vídeo e progresso (carga, volume, 1RM estimado,
recordes, peso corporal).

Modelo inspirado nos registradores Hevy/Strong. Paleta: fundo
`#0F1604`, acento verde-limão `#BAEB5B`, texto `#F1F2EF`,
superfícies `#41433B`.

## Estrutura

- `client/` — interface (React + TypeScript)
- `server/` — camada de servidor; chama o Supabase via proxy com
  whitelist das tabelas `fit_*`, usando a chave publishable + JWT do
  usuário (RLS). A chave secret nunca entra no app.
- `supabase/schema.sql` — tabelas `fit_*` com RLS por usuário
  (rodar no SQL Editor do Supabase)

## Dados dos exercícios

Catálogo de 697 exercícios com nomes/descrições em pt-BR a partir de
[gerlanno/exercise-database](https://github.com/gerlanno/exercise-database).
Dados de exercícios: [MoveKit](https://movekit.com), licenciados sob
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Os vídeos
são previews com marca d'água para desenvolvimento/avaliação;
publicação comercial exige pack licenciado ou outra mídia.
