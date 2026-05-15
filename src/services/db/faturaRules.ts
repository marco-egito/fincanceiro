export interface InvoiceWindow {
  startDate: string;
  endDate: string;
  dueDate: string;
}

export interface InvoicePaymentInput {
  cartaoId: string;
  nomeCartao: string;
  mesReferencia: string;
  valorPago: number;
  valorTotalFatura: number;
  startDate: string;
  endDate: string;
}

export interface InvoicePaymentPayload extends InvoicePaymentInput {
  ownerUserId: string;
}

export interface InvoicePaymentAnalysis {
  paidAmount: number;
  totalAmount: number;
  carryoverAmount: number;
  generatedCarryover: boolean;
}

const toIsoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const normalizeText = (value: string) => value.trim();
const normalizeCurrency = (value: number) => {
  const numericValue = Number(value || 0);
  return Number.isFinite(numericValue) ? Number(numericValue.toFixed(2)) : 0;
};

const assertRequiredText = (value: string, fieldName: string) => {
  const normalized = normalizeText(value);
  if (!normalized) {
    throw new Error(`${fieldName} é obrigatório.`);
  }

  return normalized;
};

export function buildInvoiceWindow(monthRef: string, fechamento: number, vencimento: number): InvoiceWindow {
  const [year, month] = monthRef.split('-').map(Number);
  const currentMonthStart = new Date(year, month - 1, 1);
  const nextMonthStart = new Date(year, month, 1);

  const closingDate = new Date(currentMonthStart);
  closingDate.setDate(fechamento);

  const startDate = new Date(currentMonthStart);
  startDate.setMonth(startDate.getMonth() - 1);
  startDate.setDate(fechamento + 1);

  const dueDate = new Date(nextMonthStart);
  dueDate.setDate(vencimento);

  return {
    startDate: toIsoDate(startDate),
    endDate: toIsoDate(closingDate),
    dueDate: toIsoDate(dueDate),
  };
}

export function analyzeInvoicePayment(valorPago: number, valorTotalFatura: number): InvoicePaymentAnalysis {
  const paidAmount = normalizeCurrency(valorPago);
  const totalAmount = normalizeCurrency(valorTotalFatura);
  const carryoverAmount = normalizeCurrency(Math.max(totalAmount - paidAmount, 0));

  return {
    paidAmount,
    totalAmount,
    carryoverAmount,
    generatedCarryover: paidAmount < totalAmount,
  };
}

export function buildInvoicePaymentPayload(ownerUserId: string, input: InvoicePaymentInput): InvoicePaymentPayload {
  const payment = analyzeInvoicePayment(input.valorPago, input.valorTotalFatura);

  return {
    ownerUserId: assertRequiredText(ownerUserId, 'ownerUserId'),
    cartaoId: assertRequiredText(input.cartaoId, 'cartaoId'),
    nomeCartao: assertRequiredText(input.nomeCartao, 'nomeCartao'),
    mesReferencia: assertRequiredText(input.mesReferencia, 'mesReferencia'),
    startDate: assertRequiredText(input.startDate, 'startDate'),
    endDate: assertRequiredText(input.endDate, 'endDate'),
    valorPago: payment.paidAmount,
    valorTotalFatura: payment.totalAmount,
  };
}
