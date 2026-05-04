# Mapeamento da planilha para o site

## Abas identificadas

### `PRINCIPAL`

Papel no site:

- pagina de dashboard
- consolidacao de graficos
- indicadores gerais

### `DADOS`

Papel no site:

- camada de calculo
- apoio para agregacoes
- configuracoes auxiliares

Observacao:

No site, essa logica nao deve virar uma tela igual ao Excel. Ela deve ser distribuida entre:

- servicos de calculo
- queries
- indicadores do dashboard
- parametros de configuracao

### `AGENDA`

Papel no site:

- tela de registro de sessoes
- historico de estudo
- base para revisoes futuras

### `Cronograma`

Papel no site:

- tela de materias/cursos
- acompanhamento de periodo
- links e locais de estudo
- acompanhamento por status

### `Leitura`

Papel no site:

- tela de livros
- acompanhamento de progresso
- calculo de saldo e metas

### `Planilha1`

Papel no site:

- consolidacao de exercicios por materia
- base para grafico de acertos

### `Cronograma (2)` e `AGENDA (2)`

Papel provavel no site:

- abas auxiliares
- templates internos
- apoio a formularios/macros

Nao precisam existir como telas separadas. A logica deve ser absorvida pelo frontend e backend.

## Graficos identificados

### Dashboard principal

- estudo mensal
- estudo semanal
- acompanhamento de leitura
- tempo total de estudo por disciplina
- percentual de acertos
- painel adicional de desempenho em exercicios/acertos

## Automacoes VBA percebidas

As strings do VBA indicam que a planilha usa automacoes para:

- atualizar leitura
- limpar agenda
- limpar cronograma
- confirmar exclusoes
- abrir formularios
- ordenar ou classificar cronograma
- reagir a clique duplo e clique direito

## Traducoes para o site

### UserForms do VBA

Virar:

- modais React
- formularios com validacao

### Macros de limpar/excluir

Virar:

- acoes com confirmacao
- exclusao segura
- feedback visual apos salvar ou excluir

### Formulas de consolidacao

Virar:

- servicos utilitarios em TypeScript
- consultas no Firestore
- agregacoes para dashboard

### Links no cronograma

Virar:

- campo clicavel na lista de materias
- acao "abrir local de estudo"
