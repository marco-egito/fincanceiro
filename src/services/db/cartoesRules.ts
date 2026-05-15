import type { Cartao } from './CartoesRepository';

const hasOwn = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key);

const normalizeText = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

const normalizeCurrency = (value: unknown) => {
  const numericValue = Number(value ?? 0);
  return Number.isFinite(numericValue) ? Number(numericValue.toFixed(2)) : 0;
};

const normalizeDay = (value: unknown, fallback = 1) => {
  const numericValue = Math.trunc(Number(value ?? fallback));
  if (!Number.isFinite(numericValue)) {
    return fallback;
  }

  return Math.min(31, Math.max(1, numericValue));
};

const normalizeFinalDigits = (value: unknown) => normalizeText(value).replace(/\D/g, '').slice(-4);

export function normalizeCartaoRecord(data: Partial<Cartao> & { id?: string }): Cartao {
  const fechamento = normalizeDay(data.fechamento ?? data.diaFechamento, 1);
  const vencimento = normalizeDay(data.vencimento ?? data.diaVencimento, 1);

  return {
    id: data.id,
    userId: normalizeText(data.userId),
    nome: normalizeText(data.nome),
    banco: normalizeText(data.banco),
    limite: normalizeCurrency(data.limite),
    finalBandeira: normalizeFinalDigits(data.finalBandeira),
    fechamento,
    diaFechamento: fechamento,
    vencimento,
    diaVencimento: vencimento,
    cor: normalizeText(data.cor),
  };
}

export function buildCartaoCreatePayload(userId: string, data: Omit<Cartao, 'id' | 'userId'>): Omit<Cartao, 'id'> {
  const normalized = normalizeCartaoRecord({ ...data, userId });
  return {
    userId: normalized.userId,
    nome: normalized.nome,
    banco: normalized.banco,
    limite: normalized.limite,
    finalBandeira: normalized.finalBandeira,
    fechamento: normalized.fechamento,
    diaFechamento: normalized.diaFechamento,
    vencimento: normalized.vencimento,
    diaVencimento: normalized.diaVencimento,
    cor: normalized.cor,
  };
}

export function buildCartaoUpdatePayload(data: Partial<Omit<Cartao, 'id' | 'userId'>>) {
  const payload: Partial<Omit<Cartao, 'id' | 'userId'>> = {};

  if (hasOwn(data, 'nome')) {
    payload.nome = normalizeText(data.nome);
  }

  if (hasOwn(data, 'banco')) {
    payload.banco = normalizeText(data.banco);
  }

  if (hasOwn(data, 'limite')) {
    payload.limite = normalizeCurrency(data.limite);
  }

  if (hasOwn(data, 'finalBandeira')) {
    payload.finalBandeira = normalizeFinalDigits(data.finalBandeira);
  }

  if (hasOwn(data, 'cor')) {
    payload.cor = normalizeText(data.cor);
  }

  if (hasOwn(data, 'fechamento') || hasOwn(data, 'diaFechamento')) {
    const fechamento = normalizeDay(data.fechamento ?? data.diaFechamento, 1);
    payload.fechamento = fechamento;
    payload.diaFechamento = fechamento;
  }

  if (hasOwn(data, 'vencimento') || hasOwn(data, 'diaVencimento')) {
    const vencimento = normalizeDay(data.vencimento ?? data.diaVencimento, 1);
    payload.vencimento = vencimento;
    payload.diaVencimento = vencimento;
  }

  return payload;
}
