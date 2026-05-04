# Escopo e regras de negocio

## Modulos obrigatorios

### 1. Dashboard

Deve exibir os mesmos indicadores principais da planilha:

- estudo mensal
- estudo semanal
- acompanhamento de leitura
- tempo total por disciplina
- percentual de acertos
- painel de exercicios e acertos

### 2. Agenda

Responsavel por registrar cada sessao de estudo.

Campos minimos:

- data
- hora
- materia
- tempo estudado
- observacao/controle
- exercicios resolvidos
- acertos
- marcos de revisao

### 3. Cronograma

Responsavel por cadastrar materias, cursos ou trilhas em andamento.

Campos minimos:

- materia
- data inicial
- data final
- dias de estudo
- estudo diario
- estudo semanal
- estudo total
- status
- local ou link

### 4. Leitura

Responsavel por controlar livros e progresso de leitura.

Campos minimos:

- titulo
- autor
- pagina inicial
- ultima pagina
- saldo
- pagina atual
- data de inicio
- prazo
- meta de leitura
- status
- observacoes
- paginas por dia
- percentual lido

### 5. Configuracoes

Parametros de calculo e exibicao:

- intervalos de revisao
- regras de status
- metas padrao
- preferencias futuras do modulo

## Regras de negocio principais

### Sessao de estudo

- uma sessao pertence a uma materia
- o tempo deve ser armazenado em minutos
- exercicios resolvidos e acertos devem aceitar zero
- a taxa de acerto deve ser calculada somente quando houver exercicios

Formula:

- `taxa_acerto = acertos / exercicios_resolvidos`

### Cronograma

- `dias_de_estudo = data_final - data_inicial`
- `estudo_diario = soma do tempo da materia no dia atual`
- `estudo_semanal = soma do tempo da materia na semana atual`
- `estudo_total = soma historica do tempo da materia`

### Leitura

- `saldo = ultima_pagina - pagina_atual + 1`
- `total_paginas = ultima_pagina - pagina_inicial + 1`
- `percentual_lido = 1 - (saldo / total_paginas)`
- `paginas_por_dia = saldo / dias_restantes`

### Revisoes

Marcos identificados na planilha:

- 7 dias
- 15 dias
- 20 dias
- 25 dias
- 30 dias
- 90 dias
- 120 dias
- 150 dias
- 180 dias

Esses marcos devem ser gerados a partir da data da sessao de estudo.

## Status recomendados

### Materias e cursos

- `em_andamento`
- `concluido`
- `pausado`
- `cancelado`

### Leitura

- `em_andamento`
- `concluido`
- `pausado`

## Fora do MVP

Itens que podem ser adiados sem perder o nucleo do sistema:

- sons/alertas do Excel
- customizacoes visuais identicas a planilha
- automacoes de interface muito especificas do VBA
- importacao recorrente da planilha depois da migracao inicial
