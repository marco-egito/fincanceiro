# Arquitetura e integracao sugeridas

## Estrategia

A melhor estrategia e integrar o modulo de estudos ao site atual, em vez de abrir um segundo app isolado.

Beneficios:

- reaproveita login
- reaproveita layout
- reaproveita Firebase
- reduz manutencao

## Rotas sugeridas

- `/estudos/dashboard`
- `/estudos/agenda`
- `/estudos/cronograma`
- `/estudos/leitura`
- `/estudos/configuracoes`

## Estrutura sugerida no codigo atual

```text
src/
  pages/
    estudos/
      EstudosDashboard.tsx
      EstudosAgenda.tsx
      EstudosCronograma.tsx
      EstudosLeitura.tsx
      EstudosConfiguracoes.tsx
  components/
    estudos/
      StudySessionModal.tsx
      StudyPlanModal.tsx
      ReadingItemModal.tsx
      ReviewTimeline.tsx
      StudyDashboardCharts.tsx
  services/
    db/
      StudySubjectsRepository.ts
      StudyPlansRepository.ts
      StudySessionsRepository.ts
      ReadingItemsRepository.ts
      StudySettingsRepository.ts
    estudos/
      calculators.ts
      dashboard.ts
      importacaoPlanilha.ts
  types/
    estudos.ts
```

## Responsabilidades

### Frontend

- formularios
- listagens
- filtros
- graficos
- validacao de entrada

### Firestore

- persistencia principal
- consultas por periodo
- leitura por usuario

### Functions

Usar somente quando necessario para:

- importacao pesada
- agregacoes de dashboard
- tarefas de consolidacao

## Importacao inicial da planilha

Pipeline sugerido:

1. extrair dados de `Cronograma`
2. extrair dados de `AGENDA`
3. extrair dados de `Leitura`
4. normalizar tempo, datas e links
5. gravar no Firestore
6. comparar totais com a planilha

## Decisoes tecnicas recomendadas

### Agenda

- manter cada sessao como documento proprio
- gerar revisoes no momento da gravacao

### Dashboard

- comecar com calculo on-demand
- criar snapshots apenas se performance virar problema

### Leitura

- guardar pagina atual e calcular saldo no codigo
- nao armazenar formulas importadas do Excel

### Cronograma

- separar entidade `subject` da entidade `plan`
- isso evita misturar cadastro com acompanhamento temporal
