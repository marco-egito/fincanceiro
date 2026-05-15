import type { Despesa } from '../../services/db/DespesasRepository';
import { formatIsoDate } from '../../utils/date.ts';
import { buildImportFingerprint, buildImportRegistryId } from '../../utils/importIdentity.ts';

export interface LinhaFaturaConciliacao {
  id: string;
  dataStr: string;
  descricao: string;
  valor: number;
  matchDespesaId?: string;
}

export interface InvoiceImportDraft extends LinhaFaturaConciliacao {
  isoDate: string | null;
  categoriaId: string;
  suggestedCategoriaId: string;
  ignorar: boolean;
  importable: boolean;
  importReason: 'matched' | 'credit' | 'missing-date' | 'pending';
  fingerprint: string;
  sourceRecordKey: string;
}

export interface InvoiceImportCommitItem {
  draftId: string;
  registryId: string;
  registryData: Record<string, unknown>;
  expenseData: Record<string, unknown>;
}

export interface ConciliacaoResumo {
  totalLinhas: number;
  matchedCount: number;
  unmatchedCount: number;
  creditCount: number;
}

const IGNORED_DESCRIPTION_TERMS = [
  'pagamento recebido',
  'pagamento fatura',
  'saldo anterior',
  'pagamento efetuado',
  'total fatura',
  'total a pagar',
  'fatura anterior',
  'fatura atual',
  'pagamento mínimo',
  'limite total',
  'limite disponível',
  'saldo em aberto',
  'período vigente',
  'emissão e envio',
  'alternativas de pagamento',
];

const INVOICE_LINE_REGEX =
  /(\d{2}\/\d{2}(?:\/\d{2,4})?|\d{2}\s+(?:de\s+)?(?:JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zA-Z]*(?:\.)?(?:\s+de\s+|\s+)?(?:\d{2,4})?)\s+(.{1,80}?)\s+((?:[-+]\s*)?(?:R\$\s*)?(?:\d{1,3}(?:[.,]\d{3})*|\d+)[.,]\d{2})/g;

const MONTH_NAME_INDEX: Record<string, number> = {
  JAN: 1,
  FEV: 2,
  MAR: 3,
  ABR: 4,
  MAI: 5,
  JUN: 6,
  JUL: 7,
  AGO: 8,
  SET: 9,
  OUT: 10,
  NOV: 11,
  DEZ: 12,
};

export function normalizeInvoicePdfText(text: string) {
  return text.replace(/\n|\r/g, ' ');
}

export function normalizeConciliationText(text: string) {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9 ]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

export function shouldIgnoreInvoiceDescription(description: string) {
  const descriptionLower = description.toLowerCase();
  return IGNORED_DESCRIPTION_TERMS.some((term) => descriptionLower.includes(term));
}

export function normalizeInvoiceAmount(rawValue: string, description: string) {
  let cleanAmount = rawValue.replace(/[^\d.,]/g, '');

  if (/,(\d{2})$/.test(cleanAmount)) {
    cleanAmount = cleanAmount.replace(/\./g, '').replace(',', '.');
  } else if (/\.(\d{2})$/.test(cleanAmount)) {
    cleanAmount = cleanAmount.replace(/,/g, '');
  }

  const descriptionLower = description.toLowerCase();
  const signal =
    rawValue.includes('-') ||
    descriptionLower.includes('desconto') ||
    descriptionLower.includes('estorno') ||
    descriptionLower.includes('cancelamento')
      ? -1
      : 1;

  const normalized = parseFloat(cleanAmount) * signal;
  return Number.isFinite(normalized) ? Number(normalized.toFixed(2)) : Number.NaN;
}

export function resolveInvoiceLineIsoDate(dataStr: string, referenceDate = new Date()) {
  const normalized = dataStr.trim().toUpperCase();
  let day = 0;
  let month = 0;
  let year: number | null = null;

  const slashMatch = normalized.match(/^(\d{2})\/(\d{2})(?:\/(\d{2,4}))?$/);
  if (slashMatch) {
    day = Number(slashMatch[1]);
    month = Number(slashMatch[2]);
    if (slashMatch[3]) {
      year = slashMatch[3].length === 2 ? Number(`20${slashMatch[3]}`) : Number(slashMatch[3]);
    }
  } else {
    const nameMatch = normalized.match(/^(\d{2})\s+(?:DE\s+)?([A-ZÇ]{3,})\.?(?:\s+DE)?(?:\s+(\d{2,4}))?$/);
    if (!nameMatch) {
      return null;
    }

    day = Number(nameMatch[1]);
    month = MONTH_NAME_INDEX[nameMatch[2].slice(0, 3)];
    if (nameMatch[3]) {
      year = nameMatch[3].length === 2 ? Number(`20${nameMatch[3]}`) : Number(nameMatch[3]);
    }
  }

  if (!day || !month) {
    return null;
  }

  const resolvedYear = year ?? referenceDate.getFullYear();
  const candidate = new Date(resolvedYear, month - 1, day);

  if (!year) {
    const maxFuture = new Date(referenceDate);
    maxFuture.setDate(maxFuture.getDate() + 35);
    if (candidate.getTime() > maxFuture.getTime()) {
      candidate.setFullYear(candidate.getFullYear() - 1);
    }
  }

  if (Number.isNaN(candidate.getTime())) {
    return null;
  }

  return formatIsoDate(candidate);
}

export function extractInvoiceLinesFromText(text: string): LinhaFaturaConciliacao[] {
  const normalizedText = normalizeInvoicePdfText(text);
  const lines: LinhaFaturaConciliacao[] = [];
  let match: RegExpExecArray | null;
  let lineId = 1;

  while ((match = INVOICE_LINE_REGEX.exec(normalizedText)) !== null) {
    const rawDate = match[1];
    const rawDescription = match[2].replace(/\s+[-+]\s*$/, '').trim();

    if (shouldIgnoreInvoiceDescription(rawDescription)) {
      continue;
    }

    const amount = normalizeInvoiceAmount(match[3], rawDescription);
    if (!Number.isFinite(amount) || amount === 0) {
      continue;
    }

    lines.push({
      id: `pdf-${lineId++}`,
      dataStr: rawDate.toUpperCase(),
      descricao: rawDescription,
      valor: amount,
    });
  }

  return lines;
}

export function filterInvoiceCandidateExpenses(despesas: Despesa[], selectedCartaoId = '') {
  return despesas.filter(
    (despesa) =>
      !despesa.pago &&
      despesa.status !== 'pago' &&
      despesa.formaPagamento === 'cartao_credito' &&
      (selectedCartaoId ? despesa.cartaoId === selectedCartaoId : true)
  );
}

export function reconcileInvoiceLines(
  lines: LinhaFaturaConciliacao[],
  despesas: Despesa[],
  tolerance = 1
): LinhaFaturaConciliacao[] {
  const usedExpenseIds = new Set<string>();

  return lines.map((line) => {
    if (line.valor < 0) {
      return { ...line };
    }

    const match = despesas
      .filter((despesa) => despesa.id && !usedExpenseIds.has(despesa.id))
      .find((despesa) => Math.abs(Number(despesa.valor) - line.valor) < tolerance);

    if (!match?.id) {
      return { ...line };
    }

    usedExpenseIds.add(match.id);
    return {
      ...line,
      matchDespesaId: match.id,
    };
  });
}

export function summarizeInvoiceConciliation(lines: LinhaFaturaConciliacao[]): ConciliacaoResumo {
  const matchedCount = lines.filter((line) => Boolean(line.matchDespesaId)).length;
  const creditCount = lines.filter((line) => line.valor < 0).length;

  return {
    totalLinhas: lines.length,
    matchedCount,
    unmatchedCount: lines.length - matchedCount,
    creditCount,
  };
}

export function suggestInvoiceCategoryId(line: LinhaFaturaConciliacao, historicalExpenses: Despesa[]) {
  const targetText = normalizeConciliationText(line.descricao);
  const targetTokens = targetText.split(' ').filter((token) => token.length >= 3);
  let bestCategoryId = '';
  let bestScore = 0;

  historicalExpenses.forEach((expense) => {
    if (!expense.categoriaId) {
      return;
    }

    const expenseText = normalizeConciliationText(expense.descricao);
    const expenseTokens = expenseText.split(' ').filter((token) => token.length >= 3);
    let score = 0;

    if (expenseText === targetText) {
      score += 100;
    } else if (expenseText.includes(targetText) || targetText.includes(expenseText)) {
      score += 70;
    }

    const matchingTokens = targetTokens.filter((token) => expenseTokens.includes(token)).length;
    score += matchingTokens * 12;

    if (Math.abs(Number(expense.valor) - line.valor) < 1) {
      score += 18;
    }

    if (score <= 0) {
      return;
    }

    if (score > bestScore) {
      bestCategoryId = expense.categoriaId;
      bestScore = score;
    }
  });

  return bestCategoryId;
}

export function buildInvoiceImportDrafts(
  lines: LinhaFaturaConciliacao[],
  historicalExpenses: Despesa[],
  cartaoId: string,
  referenceDate = new Date()
): InvoiceImportDraft[] {
  return lines.map((line) => {
    const isoDate = resolveInvoiceLineIsoDate(line.dataStr, referenceDate);
    const suggestedCategoriaId = suggestInvoiceCategoryId(line, historicalExpenses);
    const importReason = line.matchDespesaId
      ? 'matched'
      : line.valor < 0
        ? 'credit'
        : isoDate
          ? 'pending'
          : 'missing-date';

    const sourceRecordKey = `${cartaoId}|${line.dataStr}|${line.descricao}|${line.valor.toFixed(2)}`;
    const fingerprint = buildImportFingerprint({
      origem: 'invoice_pdf',
      sourceRecordKey,
      data: isoDate || line.dataStr,
      valor: line.valor,
      descricao: line.descricao,
      tipoOriginal: line.valor < 0 ? 'CREDIT' : 'DEBIT',
    });

    return {
      ...line,
      isoDate,
      categoriaId: suggestedCategoriaId,
      suggestedCategoriaId,
      ignorar: importReason !== 'pending',
      importable: importReason === 'pending',
      importReason,
      fingerprint,
      sourceRecordKey,
    };
  });
}

export function summarizeInvoiceImportDrafts(drafts: InvoiceImportDraft[]) {
  const importables = drafts.filter((draft) => draft.importable);
  const selected = importables.filter((draft) => !draft.ignorar);

  return {
    totalDrafts: drafts.length,
    importableCount: importables.length,
    selectedCount: selected.length,
    missingCategoryCount: selected.filter((draft) => !draft.categoriaId).length,
  };
}

export function buildInvoiceImportCommitItems(params: {
  userId: string;
  cartaoId: string;
  nomeCartao: string;
  drafts: InvoiceImportDraft[];
}): InvoiceImportCommitItem[] {
  const { userId, cartaoId, nomeCartao, drafts } = params;

  return drafts
    .filter((draft) => draft.importable && !draft.ignorar && draft.categoriaId && draft.isoDate)
    .map((draft) => {
      const registryId = buildImportRegistryId(userId, cartaoId, draft.fingerprint);

      return {
        draftId: draft.id,
        registryId,
        expenseData: {
          userId,
          descricao: draft.descricao,
          valor: Math.abs(draft.valor),
          data: draft.isoDate,
          categoriaId: draft.categoriaId,
          cartaoId,
          nomeCartao,
          formaPagamento: 'cartao_credito',
          pago: false,
          status: 'pendente',
          parcelaAtual: 1,
          totalParcelas: 1,
          importFingerprint: draft.fingerprint,
          importSourceType: 'invoice_pdf',
          importSourceRecordKey: draft.sourceRecordKey,
          externalTransactionId: null,
        },
        registryData: {
          userId,
          contaId: cartaoId,
          fingerprint: draft.fingerprint,
          sourceType: 'invoice_pdf',
          sourceRecordKey: draft.sourceRecordKey,
          externalTransactionId: null,
          transactionDate: draft.isoDate,
          transactionAmount: Math.abs(draft.valor),
          transactionDescription: draft.descricao,
          importedAs: 'despesa',
        },
      };
    });
}
