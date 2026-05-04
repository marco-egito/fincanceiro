# Analise das planilhas de estudos e plano de migracao para site

Data da analise: 2026-05-04

## Arquivos comparados

- `E:\Notebook Alugado\Estudos\1-Estudos - 2025.xlsm`
- `C:\Users\psima\OneDrive\Marco Aurélio\Planilha de controle estudos\Planilha de controle estudos\EstudosVazia.xlsm`

## Conclusao

A planilha mais atualizada e mais completa para servir de referencia principal do site e:

`1-Estudos - 2025.xlsm`

## Evidencias principais

1. Foi salva por ultimo.
   `1-Estudos - 2025.xlsm`: `2026-05-04 19:04:48`
   `EstudosVazia.xlsm`: `2026-05-04 19:02:50`

2. Tem mais estrutura funcional.
   `1-Estudos - 2025.xlsm`: 8 abas
   `EstudosVazia.xlsm`: 6 abas

3. Tem muito mais dados reais em uso.
   `AGENDA`: 1454 celulas preenchidas vs 15
   `Cronograma`: 1275 celulas preenchidas vs 9
   `Leitura`: 204 celulas preenchidas vs 17

4. Tem mais formulas operacionais.
   `DADOS`: 456 formulas vs 494 no template, mas no arquivo atual as formulas estao conectadas a uma base real
   `Leitura`: 71 formulas vs 0
   `Cronograma`: 611 formulas vs 0

5. O dashboard principal esta mais rico.
   `1-Estudos - 2025.xlsm`: 6 graficos
   `EstudosVazia.xlsm`: 5 graficos

6. O projeto VBA do arquivo atual e maior.
   `1-Estudos - 2025.xlsm`: `294400` bytes
   `EstudosVazia.xlsm`: `271360` bytes

7. O arquivo atual contem links reais de estudo no `Cronograma`.
   Foram encontrados 47 hyperlinks associados a cursos, plataformas e trilhas de estudo.

## Diferencas relevantes entre as duas planilhas

### 1. Planilha operacional

`1-Estudos - 2025.xlsm` parece ser a versao que ja esta sendo usada no dia a dia:

- possui agenda preenchida com historico real
- possui cronograma com status e links
- possui leitura com livros, progresso e metas
- possui dashboard com um grafico extra para desempenho/acertos
- possui duas abas auxiliares ocultas: `Cronograma (2)` e `AGENDA (2)`

### 2. Planilha template

`EstudosVazia.xlsm` parece ser uma base vazia ou de testes:

- tem pouca ou nenhuma base operacional preenchida
- a aba `Cronograma` esta praticamente so com cabecalho
- a aba `AGENDA` esta praticamente so com cabecalho
- a aba `Leitura` esta praticamente so com estrutura
- o VBA parece parecido, mas com sinais de versao de apoio/teste

## Estrutura que o site precisa cobrir

### Modulos principais

1. Dashboard principal
   Graficos identificados:
   - estudo mensal
   - estudo semanal
   - acompanhamento de leitura
   - tempo total de estudo por disciplina
   - percentual de acertos
   - painel extra de desempenho em exercicios/acertos

2. Agenda de estudos
   Campos observados:
   - data
   - hora
   - materia
   - tempo estudado
   - controle/anotacao
   - exercicios
   - acertos
   - marcos de revisao em 7, 15, 20, 25, 30, 90, 120, 150 e 180 dias

3. Cronograma
   Campos observados:
   - materia
   - data inicial
   - data final
   - dias de estudo
   - estudo diario
   - estudo semanal
   - estudo total
   - status
   - local/link

4. Controle de leitura
   Campos observados:
   - titulo
   - autor
   - pagina inicial
   - ultima pagina
   - saldo
   - pagina atual
   - inicio
   - prazo
   - meta de leitura
   - status
   - observacoes
   - paginas por dia
   - percentual lido

5. Configuracoes e calculos
   Observado na aba `DADOS`:
   - calendario mensal
   - consolidacao de horas por periodo
   - consolidacao por materia
   - consolidacao de exercicios e acertos
   - conexao Power Query com tabela auxiliar

6. Automacoes hoje feitas por VBA
   Strings identificadas indicam recursos como:
   - `Atualizar Leitura`
   - `LimparAgenda`
   - `LimparCronograma`
   - ordenacao/classificacao do cronograma
   - eventos de clique duplo e clique direito
   - formularios de entrada de dados

## Recomendacao de referencia

Usar `1-Estudos - 2025.xlsm` como fonte canonica de regras e telas.

Usar `EstudosVazia.xlsm` apenas como apoio para validar:

- layout base
- diferencas de template
- comportamento esperado quando nao houver dados

## Plano para implementar tudo em um site

### Fase 1. Mapeamento funcional

1. Catalogar cada aba como um modulo do sistema.
2. Listar todas as formulas criticas que viram regras de backend ou frontend.
3. Mapear todos os botoes/macros para acoes do sistema.
4. Definir quais campos sao entrada manual e quais sao calculados.

### Fase 2. Modelo de dados

Criar entidades principais:

- `subjects`
- `study_sessions`
- `study_plans`
- `reading_items`
- `exercise_stats`
- `review_checkpoints`
- `settings`

Relacionamentos principais:

- uma materia possui varias sessoes de estudo
- uma materia pode ter um item de cronograma ativo
- uma sessao pode registrar tempo, exercicios e acertos
- um livro possui progresso e metas

### Fase 3. Backend e regras

Implementar servicos para:

- calcular estudo diario, semanal e total
- calcular revisoes automaticas por janelas de dias
- calcular saldo e percentual de leitura
- calcular exercicios resolvidos e taxa de acerto
- consolidar indicadores do dashboard

### Fase 4. Telas do site

1. Dashboard
   KPIs e graficos equivalentes ao `PRINCIPAL`

2. Agenda
   Cadastro rapido de sessoes de estudo

3. Cronograma
   Cadastro e acompanhamento das materias

4. Leitura
   Cadastro de livros e progresso

5. Configuracoes
   Parametros gerais e regras de calculo

### Fase 5. Substituicao do VBA

Trocar os macros por fluxos do sistema:

- formularios web no lugar de `UserForm`
- acoes de exclusao com confirmacao
- ordenacao server-side ou client-side
- recalculo automatico no salvamento
- importacao inicial da planilha historica

### Fase 6. Migracao de dados

1. Extrair `Cronograma`, `AGENDA`, `Leitura` e `DADOS`.
2. Normalizar datas, duracoes e links.
3. Importar historico real do arquivo `1-Estudos - 2025.xlsm`.
4. Validar totais do site contra os totais da planilha.

### Fase 7. Validacao

Checklist minimo:

- total de horas por materia bate com a planilha
- total mensal bate com a planilha
- percentual de leitura bate com a planilha
- exercicios e acertos batem com a planilha
- revisoes futuras sao geradas corretamente

## Decisao sugerida

Se a implementacao comecar agora, a melhor estrategia e:

1. adotar `1-Estudos - 2025.xlsm` como verdade principal
2. modelar o site em cima de `Cronograma`, `AGENDA`, `Leitura` e `Dashboard`
3. usar `EstudosVazia.xlsm` so para conferir comportamento de estado vazio
