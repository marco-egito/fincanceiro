# Projeto de implantacao do modulo de estudos

## Objetivo

Este projeto organiza a implantacao das mesmas funcoes da planilha de estudos no site atual.

Referencia principal da regra de negocio:

- `1-Estudos - 2025.xlsm`

Referencia secundaria para estado vazio/template:

- `EstudosVazia.xlsm`

## Decisao tecnica inicial

O modulo de estudos deve reutilizar o stack atual do repositorio:

- React
- Vite
- TypeScript
- Firebase Auth
- Firestore

Isso reduz custo de implantacao, reaproveita autenticacao e permite colocar os estudos no mesmo site ja existente.

## Escopo do modulo

- dashboard de estudos
- agenda de estudos
- cronograma de materias/cursos
- controle de leitura
- configuracoes e parametros
- importacao do historico da planilha

## Estrutura desta pasta

- [01-escopo-e-regras.md](./01-escopo-e-regras.md)
- [02-mapeamento-planilha.md](./02-mapeamento-planilha.md)
- [03-modelo-de-dados.md](./03-modelo-de-dados.md)
- [04-arquitetura-e-integracao.md](./04-arquitetura-e-integracao.md)
- [05-roadmap.md](./05-roadmap.md)
- [06-backlog-mvp.md](./06-backlog-mvp.md)
- [07-criterios-de-validacao.md](./07-criterios-de-validacao.md)

Base tecnica inicial em TypeScript:

- `src/types.ts`
- `src/calculators.ts`
- `src/routes.ts`
- `src/index.ts`

## Resultado esperado

Ao final da implantacao, o site deve substituir os principais fluxos hoje cobertos pela planilha:

- registrar sessoes de estudo
- acompanhar horas e revisoes
- controlar materias/cursos em andamento
- acompanhar leitura de livros
- consolidar graficos e indicadores
- registrar exercicios e taxa de acerto

## Proxima acao sugerida

A pasta ja deixa a implantacao organizada. O proximo passo tecnico ideal e iniciar a Fase 1 do roadmap:

1. criar o modelo de dados no Firestore
2. criar as rotas do modulo de estudos
3. implementar `Cronograma` e `Agenda` primeiro
