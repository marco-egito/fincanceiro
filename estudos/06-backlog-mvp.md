# Backlog inicial do MVP

## P0 - Fundacao

- Criar tipos `StudySubject`, `StudyPlan`, `StudySession`, `ReadingItem`, `StudySettings`.
- Criar repositorios Firestore para materias, planos, sessoes e leitura.
- Criar rotas do modulo `/estudos/*`.
- Adicionar item "Estudos" na navegacao principal.

## P0 - Cronograma

- Criar tela de listagem de materias/cursos.
- Criar modal de cadastro/edicao de cronograma.
- Permitir informar nome, periodo, status e link/local.
- Exibir total diario, semanal e historico por materia.

## P0 - Agenda

- Criar tela de sessoes de estudo.
- Criar formulario rapido para registrar estudo.
- Permitir exercicios resolvidos e acertos.
- Gerar marcos de revisao automaticamente.
- Listar historico com filtros por data e materia.

## P0 - Leitura

- Criar tela de livros.
- Criar formulario de cadastro/edicao de leitura.
- Calcular saldo, progresso e paginas por dia.
- Exibir status `em_andamento` e `concluido`.

## P1 - Dashboard

- Criar cards de indicadores principais.
- Criar grafico de estudo mensal.
- Criar grafico de estudo semanal.
- Criar grafico de tempo por disciplina.
- Criar grafico de acertos.
- Criar resumo de leitura.

## P1 - Importacao

- Criar parser dos dados exportados da planilha.
- Importar `Cronograma`.
- Importar `AGENDA`.
- Importar `Leitura`.
- Marcar registros importados com `source=importacao_planilha`.

## P1 - Qualidade

- Criar utilitarios de calculo centralizados.
- Validar datas, numeros e duracoes.
- Criar testes para calculos criticos.
- Comparar totais do dashboard com a planilha.

## Definicao de pronto do MVP

O MVP estara pronto quando:

- o cronograma puder ser cadastrado e acompanhado
- a agenda puder registrar horas e exercicios
- a leitura puder ser controlada
- o dashboard apresentar os totais principais
- o historico principal puder ser importado
