# Modelo de dados sugerido

## Principio

O site deve armazenar dados normalizados, e nao tentar reproduzir a estrutura da planilha coluna por coluna.

## Colecoes principais

### `studySubjects`

Representa uma materia, curso, trilha ou tema.

Campos sugeridos:

- `id`
- `name`
- `type` -> `curso | materia | leitura | outro`
- `provider`
- `locationLabel`
- `locationUrl`
- `active`
- `createdAt`
- `updatedAt`

### `studyPlans`

Representa o cronograma de estudo de uma materia.

Campos sugeridos:

- `id`
- `subjectId`
- `startDate`
- `endDate`
- `status`
- `notes`
- `createdAt`
- `updatedAt`

Campos derivados:

- `studyDays`
- `dailyMinutes`
- `weeklyMinutes`
- `totalMinutes`

### `studySessions`

Representa cada registro da agenda.

Campos sugeridos:

- `id`
- `subjectId`
- `sessionDate`
- `startTime`
- `durationMinutes`
- `notes`
- `exercisesResolved`
- `correctAnswers`
- `reviewDates`
- `source` -> `manual | importacao_planilha`
- `createdAt`
- `updatedAt`

Campos derivados:

- `accuracyRate`

### `readingItems`

Representa cada livro ou material de leitura.

Campos sugeridos:

- `id`
- `title`
- `author`
- `startPage`
- `endPage`
- `currentPage`
- `startDate`
- `dueDate`
- `dailyGoalPages`
- `notes`
- `status`
- `createdAt`
- `updatedAt`

Campos derivados:

- `remainingPages`
- `totalPages`
- `progressPercent`
- `pagesPerDayNeeded`

### `studySettings`

Representa configuracoes do modulo.

Campos sugeridos:

- `reviewIntervalsDays`
- `defaultStudyGoalMinutes`
- `defaultReadingGoalPages`
- `weekStartsOn`
- `updatedAt`

### `studyDashboards`

Opcional.

Pode ser usado para snapshots pre-processados quando o dashboard crescer muito.

Campos sugeridos:

- `periodKey`
- `monthlyTotals`
- `weeklyTotals`
- `subjectTotals`
- `readingSummary`
- `exerciseSummary`
- `updatedAt`

## Relacionamentos

- um `studySubject` pode ter um ou mais `studyPlans`
- um `studySubject` pode ter muitas `studySessions`
- um `readingItem` e independente, mas pode futuramente se relacionar a `studySubject`

## Padroes importantes

### Tempo

- armazenar duracao em minutos
- exibir no frontend em `hh:mm`

### Datas

- armazenar datas em formato consistente do Firestore
- evitar logica dependente de formato visual de Excel

### Campos calculados

Sempre que possivel:

- calcular no backend ou em utilitarios
- nao duplicar calculos em varias telas

## Consultas essenciais

- sessoes por materia
- sessoes por periodo
- total semanal por materia
- total mensal por materia
- livros em andamento
- livros concluidos
- exercicios/acertos por materia
