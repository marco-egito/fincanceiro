import assert from 'node:assert/strict';
import {
  buildInvoiceImportCommitItems,
  buildInvoiceImportDrafts,
  extractInvoiceLinesFromText,
  filterInvoiceCandidateExpenses,
  reconcileInvoiceLines,
  resolveInvoiceLineIsoDate,
  summarizeInvoiceConciliation,
} from '../src/features/conciliacao/conciliacaoFaturaRules.ts';
import { computeDashboardMetrics } from '../src/features/dashboard/dashboardMetricsRules.ts';
import { buildCartaoCreatePayload, buildCartaoUpdatePayload, normalizeCartaoRecord } from '../src/services/db/cartoesRules.ts';
import { buildContaCreatePayload, buildContaUpdatePayload, normalizeContaRecord } from '../src/services/db/contasRules.ts';
import { buildDespesaParcelas, shouldDeleteDespesaInCascade } from '../src/services/db/despesasRules.ts';
import { analyzeInvoicePayment, buildInvoicePaymentPayload, buildInvoiceWindow } from '../src/services/db/faturaRules.ts';
import { buildReceitaPayload } from '../src/services/db/receitasRules.ts';
import { buildInvestmentMetrics } from '../src/features/investimentos/investmentMetrics.ts';
import {
  buildFinanceCsvDatasets,
  collectCounts,
  convertRowsToCsv,
  formatBackupBaseName,
  type FinanceBackupData,
} from '../src/utils/exportFinanceBackupRules.ts';

type TestCase = {
  name: string;
  run: () => void;
};

const tests: TestCase[] = [
  {
    name: 'buildDespesaParcelas divide compras parceladas de cartao com datas e status corretos',
    run: () => {
      const parcelas = buildDespesaParcelas(
        {
          descricao: 'Notebook',
          valor: 900,
          data: '2026-05-10',
          categoriaId: 'equipamentos',
          formaPagamento: 'cartao_credito',
          pago: false,
          totalParcelas: 3,
          parcelasPagas: 1,
        },
        'user-1',
        'compra-abc'
      );

      assert.equal(parcelas.length, 3);
      assert.deepEqual(
        parcelas.map((parcela) => ({
          descricao: parcela.descricao,
          valor: parcela.valor,
          data: parcela.data,
          status: parcela.status,
          pago: parcela.pago,
          compraId: parcela.compraId,
          parcelaAtual: parcela.parcelaAtual,
          totalParcelas: parcela.totalParcelas,
        })),
        [
          {
            descricao: 'Notebook (1/3)',
            valor: 300,
            data: '2026-05-10',
            status: 'pago',
            pago: true,
            compraId: 'compra-abc',
            parcelaAtual: 1,
            totalParcelas: 3,
          },
          {
            descricao: 'Notebook (2/3)',
            valor: 300,
            data: '2026-06-10',
            status: 'pendente',
            pago: false,
            compraId: 'compra-abc',
            parcelaAtual: 2,
            totalParcelas: 3,
          },
          {
            descricao: 'Notebook (3/3)',
            valor: 300,
            data: '2026-07-10',
            status: 'pendente',
            pago: false,
            compraId: 'compra-abc',
            parcelaAtual: 3,
            totalParcelas: 3,
          },
        ]
      );
    },
  },
  {
    name: 'buildDespesaParcelas preserva despesa simples sem compraId e shouldDeleteDespesaInCascade reconhece cascata',
    run: () => {
      const despesaUnica = buildDespesaParcelas(
        {
          descricao: 'Mercado',
          valor: 120.5,
          data: '2026-05-12',
          categoriaId: 'alimentacao',
          pago: true,
          status: 'pago',
        },
        'user-1'
      );

      assert.equal(despesaUnica.length, 1);
      assert.equal(despesaUnica[0].descricao, 'Mercado');
      assert.equal(despesaUnica[0].valor, 120.5);
      assert.equal(despesaUnica[0].status, 'pago');
      assert.equal(despesaUnica[0].pago, true);
      assert.equal(despesaUnica[0].compraId, undefined);

      assert.equal(shouldDeleteDespesaInCascade({ compraId: 'compra-1', totalParcelas: 4 }), true);
      assert.equal(shouldDeleteDespesaInCascade({ compraId: undefined, totalParcelas: 4 }), false);
      assert.equal(shouldDeleteDespesaInCascade({ compraId: 'compra-1', totalParcelas: 1 }), false);
    },
  },
  {
    name: 'buildReceitaPayload normaliza valor e injeta userId do workspace',
    run: () => {
      const payload = buildReceitaPayload('owner-9', {
        descricao: 'Freelance',
        valor: '1250.55' as unknown as number,
        data: '2026-05-12',
        categoriaId: 'servicos',
        contaId: 'conta-1',
        recebido: true,
        userId: 'nao-deve-ficar',
      });

      assert.deepEqual(payload, {
        descricao: 'Freelance',
        valor: 1250.55,
        data: '2026-05-12',
        categoriaId: 'servicos',
        contaId: 'conta-1',
        recebido: true,
        userId: 'owner-9',
      });
    },
  },
  {
    name: 'buildInvestmentMetrics consolida carteira, aplica venda, usa preco atual e soma rendimentos',
    run: () => {
      const metrics = buildInvestmentMetrics(
        [
          {
            id: 'inv-1',
            userId: 'user-1',
            ticker: 'MXRF11',
            data: '2026-01-10',
            tipo: 'FII',
            quantidade: 10,
            valorUnitario: 10,
            valorTotal: 100,
          },
          {
            id: 'inv-2',
            userId: 'user-1',
            ticker: 'TESOURO',
            data: '2026-02-05',
            tipo: 'Renda Fixa',
            quantidade: 1,
            valorUnitario: 500,
            valorTotal: 500,
          },
        ],
        [
          {
            id: 'evt-1',
            userId: 'user-1',
            ticker: 'MXRF11',
            data: '2026-02-15',
            tipo: 'dividendos',
            valor: 8,
          },
          {
            id: 'evt-2',
            userId: 'user-1',
            ticker: 'MXRF11',
            data: '2026-03-01',
            tipo: 'venda',
            quantidade: 2,
            valor: 28,
          },
          {
            id: 'evt-3',
            userId: 'user-1',
            ticker: 'TESOURO',
            data: '2026-03-15',
            tipo: 'rendimento',
            valor: 12,
          },
        ],
        {
          MXRF11: 14,
          TESOURO: 0,
        }
      );

      assert.equal(metrics.carteira.MXRF11.qtd, 8);
      assert.equal(Number(metrics.carteira.MXRF11.custoTotal.toFixed(2)), 80);
      assert.equal(Number(metrics.carteira.MXRF11.dividendos.toFixed(2)), 8);
      assert.equal(Number(metrics.carteira.TESOURO.dividendos.toFixed(2)), 12);
      assert.equal(Number(metrics.totalAplicado.toFixed(2)), 580);
      assert.equal(Number(metrics.totalRendimentos.toFixed(2)), 20);
      assert.equal(Number(metrics.patrimonioAtual.toFixed(2)), 624);
      assert.equal(Number(metrics.lucroPrejuizo.toFixed(2)), 64);
      assert.deepEqual(metrics.ativosEmCarteira.sort(), ['MXRF11', 'TESOURO']);
      assert.equal(metrics.chartAportesData.length >= 2, true);
      assert.equal(metrics.chartProventosData.length >= 2, true);
      assert.equal(metrics.chartSetoresData.some((item) => item.name.includes('FII')), true);
    },
  },
  {
    name: 'buildInvoiceWindow calcula a janela da fatura e o vencimento com virada de ano',
    run: () => {
      assert.deepEqual(buildInvoiceWindow('2026-05', 8, 15), {
        startDate: '2026-04-09',
        endDate: '2026-05-08',
        dueDate: '2026-06-15',
      });

      assert.deepEqual(buildInvoiceWindow('2026-01', 5, 12), {
        startDate: '2025-12-06',
        endDate: '2026-01-05',
        dueDate: '2026-02-12',
      });
    },
  },
  {
    name: 'buildInvoicePaymentPayload arredonda valores e identifica pagamento parcial da fatura',
    run: () => {
      const analysis = analyzeInvoicePayment(199.987, 250);
      assert.deepEqual(analysis, {
        paidAmount: 199.99,
        totalAmount: 250,
        carryoverAmount: 50.01,
        generatedCarryover: true,
      });

      const payload = buildInvoicePaymentPayload('owner-1', {
        cartaoId: ' card-7 ',
        nomeCartao: ' Nubank Black ',
        mesReferencia: '2026-05',
        valorPago: 199.987,
        valorTotalFatura: 250,
        startDate: '2026-04-09',
        endDate: '2026-05-08',
      });

      assert.deepEqual(payload, {
        ownerUserId: 'owner-1',
        cartaoId: 'card-7',
        nomeCartao: 'Nubank Black',
        mesReferencia: '2026-05',
        valorPago: 199.99,
        valorTotalFatura: 250,
        startDate: '2026-04-09',
        endDate: '2026-05-08',
      });
    },
  },
  {
    name: 'cartoesRules normaliza criação, leitura legada e update parcial sem zerar campos ausentes',
    run: () => {
      const createPayload = buildCartaoCreatePayload('owner-1', {
        nome: ' Visa Infinite ',
        banco: ' Nubank ',
        limite: '4500.199' as unknown as number,
        finalBandeira: ' 12ab3456 ',
        vencimento: 0,
        fechamento: 40,
        diaVencimento: 8,
        diaFechamento: 7,
        cor: ' from-blue-700 to-indigo-900 ',
      });

      assert.deepEqual(createPayload, {
        userId: 'owner-1',
        nome: 'Visa Infinite',
        banco: 'Nubank',
        limite: 4500.2,
        finalBandeira: '3456',
        fechamento: 31,
        diaFechamento: 31,
        vencimento: 1,
        diaVencimento: 1,
        cor: 'from-blue-700 to-indigo-900',
      });

      const normalized = normalizeCartaoRecord({
        id: 'card-1',
        userId: ' owner-1 ',
        nome: ' Cartão legado ',
        banco: ' Banco X ',
        limite: '3100.5' as unknown as number,
        diaFechamento: 12,
        diaVencimento: 23,
      });

      assert.equal(normalized.fechamento, 12);
      assert.equal(normalized.vencimento, 23);
      assert.equal(normalized.limite, 3100.5);
      assert.equal(normalized.nome, 'Cartão legado');

      const updatePayload = buildCartaoUpdatePayload({
        nome: ' Reserva ',
        finalBandeira: ' 9a8b ',
        fechamento: 15,
      });

      assert.deepEqual(updatePayload, {
        nome: 'Reserva',
        finalBandeira: '98',
        fechamento: 15,
        diaFechamento: 15,
      });
      assert.equal('limite' in updatePayload, false);
      assert.equal('vencimento' in updatePayload, false);
    },
  },
  {
    name: 'contasRules normaliza payloads e preserva update parcial com saldo zero explicito',
    run: () => {
      const createPayload = buildContaCreatePayload('owner-1', {
        nome: ' Conta Principal ',
        banco: ' Banco Inter ',
        agencia: ' 0001 ',
        numeroConta: ' 12345-6 ',
        saldoInicial: '1500.755' as unknown as number,
        cor: ' emerald ',
      });

      assert.deepEqual(createPayload, {
        userId: 'owner-1',
        nome: 'Conta Principal',
        banco: 'Banco Inter',
        agencia: '0001',
        numeroConta: '12345-6',
        saldoInicial: 1500.76,
        cor: 'emerald',
      });

      const normalized = normalizeContaRecord({
        id: 'conta-1',
        userId: ' owner-1 ',
        nome: ' Reserva ',
        banco: ' Itaú ',
        saldoInicial: '99.9' as unknown as number,
      });

      assert.equal(normalized.userId, 'owner-1');
      assert.equal(normalized.nome, 'Reserva');
      assert.equal(normalized.banco, 'Itaú');
      assert.equal(normalized.saldoInicial, 99.9);

      const updatePayload = buildContaUpdatePayload({
        nome: ' Caixa diária ',
        saldoInicial: 0,
      });

      assert.deepEqual(updatePayload, {
        nome: 'Caixa diária',
        saldoInicial: 0,
      });
      assert.equal('banco' in updatePayload, false);
      assert.equal('numeroConta' in updatePayload, false);
    },
  },
  {
    name: 'conciliacaoFaturaRules extrai linhas validas, ignora totais e concilia sem reutilizar a mesma despesa',
    run: () => {
      const linhas = extractInvoiceLinesFromText(`
        12/05 MERCADO CENTRAL 150,90
        13/05 UBER TRIP 42,30
        14/05 ESTORNO PROMOCIONAL - 10,00
        15/05 TOTAL FATURA 203,20
        16/05 UBER TRIP 42,30
      `);

      assert.deepEqual(
        linhas.map((linha) => ({ descricao: linha.descricao, valor: linha.valor, dataStr: linha.dataStr })),
        [
          { descricao: 'MERCADO CENTRAL', valor: 150.9, dataStr: '12/05' },
          { descricao: 'UBER TRIP', valor: 42.3, dataStr: '13/05' },
          { descricao: 'ESTORNO PROMOCIONAL', valor: -10, dataStr: '14/05' },
          { descricao: 'UBER TRIP', valor: 42.3, dataStr: '16/05' },
        ]
      );

      const despesas = filterInvoiceCandidateExpenses([
        {
          id: 'desp-1',
          userId: 'owner-1',
          descricao: 'Mercado',
          valor: 150.9,
          data: '2026-05-12',
          categoriaId: 'alimentacao',
          formaPagamento: 'cartao_credito',
          cartaoId: 'card-1',
          pago: false,
          status: 'pendente',
        },
        {
          id: 'desp-2',
          userId: 'owner-1',
          descricao: 'Uber',
          valor: 42.3,
          data: '2026-05-13',
          categoriaId: 'transporte',
          formaPagamento: 'cartao_credito',
          cartaoId: 'card-1',
          pago: false,
          status: 'pendente',
        },
        {
          id: 'desp-3',
          userId: 'owner-1',
          descricao: 'Pago fora da fatura',
          valor: 42.3,
          data: '2026-05-13',
          categoriaId: 'transporte',
          formaPagamento: 'pix',
          cartaoId: 'card-1',
          pago: false,
          status: 'pendente',
        },
      ], 'card-1');

      assert.equal(despesas.length, 2);

      const conciliadas = reconcileInvoiceLines(linhas, despesas);
      assert.deepEqual(
        conciliadas.map((linha) => ({
          descricao: linha.descricao,
          matchDespesaId: linha.matchDespesaId ?? null,
        })),
        [
          { descricao: 'MERCADO CENTRAL', matchDespesaId: 'desp-1' },
          { descricao: 'UBER TRIP', matchDespesaId: 'desp-2' },
          { descricao: 'ESTORNO PROMOCIONAL', matchDespesaId: null },
          { descricao: 'UBER TRIP', matchDespesaId: null },
        ]
      );

      assert.deepEqual(summarizeInvoiceConciliation(conciliadas), {
        totalLinhas: 4,
        matchedCount: 2,
        unmatchedCount: 2,
        creditCount: 1,
      });
    },
  },
  {
    name: 'conciliacaoFaturaRules prepara drafts importaveis com data, sugestao de categoria e payload de commit',
    run: () => {
      assert.equal(resolveInvoiceLineIsoDate('12/05', new Date('2026-05-20T12:00:00Z')), '2026-05-12');
      assert.equal(resolveInvoiceLineIsoDate('28/12', new Date('2026-01-10T12:00:00Z')), '2025-12-28');
      assert.equal(resolveInvoiceLineIsoDate('22 de jan. 2026', new Date('2026-05-20T12:00:00Z')), '2026-01-22');

      const drafts = buildInvoiceImportDrafts(
        [
          {
            id: 'pdf-1',
            dataStr: '12/05',
            descricao: 'UBER TRIP',
            valor: 38.5,
          },
          {
            id: 'pdf-2',
            dataStr: '22 de jan. 2026',
            descricao: 'PADARIA CENTRAL',
            valor: 19.9,
          },
          {
            id: 'pdf-3',
            dataStr: 'SEM DATA',
            descricao: 'LINHA INVALIDA',
            valor: 9.9,
          },
        ],
        [
          {
            id: 'hist-1',
            userId: 'owner-1',
            descricao: 'Uber Trip Sao Paulo',
            valor: 38.4,
            data: '2026-04-05',
            categoriaId: 'transporte',
            formaPagamento: 'cartao_credito',
            pago: true,
          },
          {
            id: 'hist-2',
            userId: 'owner-1',
            descricao: 'Padaria Central',
            valor: 21,
            data: '2026-01-18',
            categoriaId: 'alimentacao',
            formaPagamento: 'cartao_credito',
            pago: true,
          },
        ],
        'card-9',
        new Date('2026-05-20T12:00:00Z')
      );

      assert.deepEqual(
        drafts.map((draft) => ({
          id: draft.id,
          isoDate: draft.isoDate,
          categoriaId: draft.categoriaId,
          importable: draft.importable,
          importReason: draft.importReason,
        })),
        [
          {
            id: 'pdf-1',
            isoDate: '2026-05-12',
            categoriaId: 'transporte',
            importable: true,
            importReason: 'pending',
          },
          {
            id: 'pdf-2',
            isoDate: '2026-01-22',
            categoriaId: 'alimentacao',
            importable: true,
            importReason: 'pending',
          },
          {
            id: 'pdf-3',
            isoDate: null,
            categoriaId: '',
            importable: false,
            importReason: 'missing-date',
          },
        ]
      );

      const commitItems = buildInvoiceImportCommitItems({
        userId: 'owner-1',
        cartaoId: 'card-9',
        nomeCartao: 'Cartao Principal',
        drafts: drafts.map((draft, index) =>
          index === 1
            ? { ...draft, ignorar: true }
            : draft
        ),
      });

      assert.equal(commitItems.length, 1);
      assert.equal(commitItems[0].registryId.startsWith('registry_owner-1_card-9_imp_'), true);
      assert.deepEqual(commitItems[0].expenseData, {
        userId: 'owner-1',
        descricao: 'UBER TRIP',
        valor: 38.5,
        data: '2026-05-12',
        categoriaId: 'transporte',
        cartaoId: 'card-9',
        nomeCartao: 'Cartao Principal',
        formaPagamento: 'cartao_credito',
        pago: false,
        status: 'pendente',
        parcelaAtual: 1,
        totalParcelas: 1,
        importFingerprint: drafts[0].fingerprint,
        importSourceType: 'invoice_pdf',
        importSourceRecordKey: drafts[0].sourceRecordKey,
        externalTransactionId: null,
      });
    },
  },
  {
    name: 'computeDashboardMetrics calcula insight e acoes rapidas conforme o periodo resumido',
    run: () => {
      const metrics = computeDashboardMetrics(
        {
          totalReceitas: 5000,
          totalDespesas: 4700,
          totalPendentes: 850,
          balanco: 300,
          receitasCount: 2,
          despesasCount: 9,
          categoryBreakdown: [
            { key: 'moradia', total: 2300 },
            { key: 'lazer', total: 900 },
          ],
          familyBreakdown: [
            { userId: 'u1', name: 'Marco', total: 3200 },
            { userId: 'u2', name: 'Ana', total: 1500 },
          ],
          cardUsage: [
            { cardId: 'c1', name: 'Nubank', limite: 3000, valor: 2400, porcentagem: 80 },
            { cardId: 'c2', name: 'Inter', limite: 5000, valor: 500, porcentagem: 10 },
          ],
          flowData: [
            { key: '2026-05-01', label: '01/05', receitas: 2500, despesas: 1200, saldo: 1300 },
            { key: '2026-05-15', label: '15/05', receitas: 5000, despesas: 4700, saldo: 300 },
          ],
          generatedAt: '2026-05-13T20:00:00.000Z',
        },
        {
          moradia: { id: 'moradia', nome: 'Moradia', icone: 'fa-house', tipo: 'despesa', ativo: true },
          lazer: { id: 'lazer', nome: 'Lazer', icone: 'fa-film', tipo: 'despesa', ativo: true },
        } as Record<string, {
          id: string;
          nome: string;
          icone: string;
          tipo: string;
          ativo: boolean;
        }>,
        null
      );

      assert.equal(metrics.percentualCusto, 94);
      assert.equal(metrics.burnRateData[0].fill, '#ef4444');
      assert.equal(metrics.compGastosData[0].name, 'Moradia');
      assert.equal(metrics.partFamiliarData[0].name, 'Marco');
      assert.equal(metrics.cartoesAnaliseData[0].color.length > 0, true);
      assert.equal(metrics.fluxoData.length, 2);
      assert.equal(metrics.insight.tone, 'red');
      assert.equal(metrics.insight.text.includes('94%'), true);
      assert.deepEqual(
        metrics.smartActions.map((action) => action.title),
        ['Quitar pendencias', 'Revisar credito', 'Levar sobra para investimentos']
      );
      assert.equal(metrics.formatBRL(300), 'R$ 300,00');
    },
  },
  {
    name: 'exportFinanceBackupRules monta datasets CSV, contagens e manifesto achatado',
    run: () => {
      const backupData: FinanceBackupData = {
        version: 1,
        generatedAt: '2026-05-13T18:00:00.000Z',
        ownerUserId: 'owner-1',
        profile: {
          id: 'owner-1',
          nome: 'Marco',
          preferencias: {
            moeda: 'BRL',
          },
        },
        config: {
          id: 'owner-1',
          tema: 'dark',
        },
        family: {
          connectedMembers: [
            {
              id: 'member-1',
              nome: 'Ana',
            },
          ],
        },
        collections: {
          receitas: {
            count: 1,
            items: [
              {
                id: 'rec-1',
                descricao: 'Salario, fixo',
                valor: 3200,
                tags: ['mensal', 'principal'],
              },
            ],
          },
          despesas: {
            count: 1,
            items: [
              {
                id: 'desp-1',
                descricao: 'Curso "Premium"',
                valor: 199.9,
                pago: true,
              },
            ],
          },
        },
      };

      assert.equal(formatBackupBaseName(backupData.generatedAt), 'financeiro-backup-2026-05-13');
      assert.deepEqual(collectCounts(backupData), {
        users: 1,
        user_configs: 1,
        family_members: 1,
        receitas: 1,
        despesas: 1,
      });

      const datasets = buildFinanceCsvDatasets(backupData);
      assert.deepEqual(
        datasets.map((dataset) => dataset.name),
        ['users', 'user_configs', 'family_members', 'receitas', 'despesas', 'manifest']
      );

      const userRow = datasets.find((dataset) => dataset.name === 'users')?.rows[0] as Record<string, unknown>;
      assert.equal(userRow['preferencias.moeda'], 'BRL');

      const manifestRow = datasets.find((dataset) => dataset.name === 'manifest')?.rows[0] as Record<string, unknown>;
      assert.deepEqual(manifestRow, {
        generatedAt: '2026-05-13T18:00:00.000Z',
        ownerUserId: 'owner-1',
        users: 1,
        user_configs: 1,
        family_members: 1,
        receitas: 1,
        despesas: 1,
      });

      const receitasCsv = convertRowsToCsv(datasets.find((dataset) => dataset.name === 'receitas')?.rows ?? []);
      assert.equal(receitasCsv.includes('descricao'), true);
      assert.equal(receitasCsv.includes('"Salario, fixo"'), true);
      assert.equal(receitasCsv.includes('[""mensal"",""principal""]'), true);

      const despesasCsv = convertRowsToCsv(datasets.find((dataset) => dataset.name === 'despesas')?.rows ?? []);
      assert.equal(despesasCsv.includes('"Curso ""Premium"""'), true);
    },
  },
];

let failures = 0;

for (const testCase of tests) {
  try {
    testCase.run();
    console.log(`PASS ${testCase.name}`);
  } catch (error) {
    failures += 1;
    console.error(`FAIL ${testCase.name}`);
    console.error(error);
  }
}

if (failures > 0) {
  process.exitCode = 1;
} else {
  console.log(`\n${tests.length} testes passaram.`);
}
