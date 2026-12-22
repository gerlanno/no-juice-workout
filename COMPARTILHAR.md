# NOJUICE Workout — prompt pra compartilhar

Manda esse texto pra pessoa colar no Muse dela:

---

Cria pra mim um espaço chamado **NOJUICE Workout**, um app de
musculação pra eu registrar meu próprio treino, com banco SQLite
embutido no próprio espaço (sem login, sem Supabase, sem eu configurar
nada — você configura tudo).

Referência de código e visual: https://github.com/gerlanno/no-juice-workout
Se não conseguir acessar o repositório, constrói seguindo esta descrição:

- **Visual:** fundo escuro `#0F1604`, acento verde-limão `#BAEB5B`
  (texto escuro sobre ele), texto `#F1F2EF`, superfícies `#41433B`.
  Mobile-first, pt-BR, ícones Lucide, sem emoji como ícone.
- **Telas:** Hoje (semana, sequência, próxima rotina, último treino,
  recordes), Rotinas (criar/editar/excluir, adicionar exercícios com
  busca, séries/reps alvo, descanso), Treino em andamento (tabela de
  séries com desempenho anterior ao lado, concluir série dispara timer
  de descanso, adicionar série/exercício, finalizar gravando),
  Biblioteca (busca + filtro por músculo, detalhe com vídeo e
  descrição) e Progresso (gráfico de carga por exercício, 1RM
  estimado, recordes, calendário, peso corporal).
- **Catálogo:** importa automaticamente na primeira abertura os 697
  exercícios em pt-BR de
  https://github.com/gerlanno/exercise-database
  (`data/exercises.json` + `data/i18n/pt-BR.json`: nome, descrição,
  músculo, equipamento, poster e vídeo). Eu não quero configurar banco
  nem rodar SQL.
- **Créditos (manter no app):** footer discreto "Desenvolvido por
  Gerlanno Harrisson · GG Services" e um Sobre com o autor, Threads e
  Instagram @gerlanno.h, link do repositório
  https://github.com/gerlanno/no-juice-workout e o crédito "Dados de
  exercícios: MoveKit (CC BY 4.0)" — os vídeos são previews com marca
  d'água para uso pessoal/avaliação.
- Entrega o app zerado (só o catálogo importado), testado: criar
  rotina, registrar treino e ver o progresso refletindo.

---

Projeto open source de Gerlanno Harrisson (GG Services) —
Threads/Instagram: @gerlanno.h
