# Criterios de validacao

## Validacao funcional

### Cronograma

- uma materia pode ser criada, editada e arquivada
- o status e persistido corretamente
- o link/local de estudo fica acessivel
- o total da materia reflete as sessoes registradas

### Agenda

- uma sessao pode ser criada com data, duracao e observacao
- exercicios e acertos podem ser informados
- revisoes sao geradas para os intervalos configurados
- filtros por periodo e materia funcionam

### Leitura

- livro pode ser criado e atualizado
- pagina atual nao pode ficar menor que pagina inicial
- pagina atual nao pode ultrapassar pagina final
- saldo e percentual lido batem com o esperado

### Dashboard

- estudo mensal bate com soma das sessoes
- estudo semanal bate com soma das sessoes da semana
- tempo por disciplina bate com agregacao por materia
- percentual de acerto bate com exercicios e acertos

## Validacao de migracao

- quantidade de materias importadas bate com a planilha
- quantidade de sessoes importadas bate com a planilha
- quantidade de livros importados bate com a planilha
- totais consolidados batem com a referencia

## Casos de conferencia minima

- materia com varias sessoes no mesmo dia
- materia sem exercicios
- livro concluido
- livro em andamento com prazo futuro
- curso com link externo
- sessao importada da planilha

## Meta de confianca antes do uso real

Considerar o modulo apto para uso continuo quando:

- os calculos principais baterem com a planilha em amostra manual
- a importacao nao perder dados obrigatorios
- a navegacao principal do modulo estiver completa
- os formularios estiverem estaveis em desktop e mobile
