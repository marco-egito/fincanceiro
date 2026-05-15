import type { ContaBancaria } from './ContasRepository';

const hasOwn = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key);

const normalizeText = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

const normalizeCurrency = (value: unknown) => {
  const numericValue = Number(value ?? 0);
  return Number.isFinite(numericValue) ? Number(numericValue.toFixed(2)) : 0;
};

export function normalizeContaRecord(data: Partial<ContaBancaria> & { id?: string }): ContaBancaria {
  return {
    id: data.id,
    userId: normalizeText(data.userId),
    nome: normalizeText(data.nome),
    banco: normalizeText(data.banco),
    agencia: normalizeText(data.agencia),
    numeroConta: normalizeText(data.numeroConta),
    saldoInicial: normalizeCurrency(data.saldoInicial),
    cor: normalizeText(data.cor),
  };
}

export function buildContaCreatePayload(userId: string, data: Omit<ContaBancaria, 'id' | 'userId'>): Omit<ContaBancaria, 'id'> {
  const normalized = normalizeContaRecord({ ...data, userId });
  return {
    userId: normalized.userId,
    nome: normalized.nome,
    banco: normalized.banco,
    agencia: normalized.agencia,
    numeroConta: normalized.numeroConta,
    saldoInicial: normalized.saldoInicial,
    cor: normalized.cor,
  };
}

export function buildContaUpdatePayload(data: Partial<Omit<ContaBancaria, 'id' | 'userId'>>) {
  const payload: Partial<Omit<ContaBancaria, 'id' | 'userId'>> = {};

  if (hasOwn(data, 'nome')) {
    payload.nome = normalizeText(data.nome);
  }

  if (hasOwn(data, 'banco')) {
    payload.banco = normalizeText(data.banco);
  }

  if (hasOwn(data, 'agencia')) {
    payload.agencia = normalizeText(data.agencia);
  }

  if (hasOwn(data, 'numeroConta')) {
    payload.numeroConta = normalizeText(data.numeroConta);
  }

  if (hasOwn(data, 'saldoInicial')) {
    payload.saldoInicial = normalizeCurrency(data.saldoInicial);
  }

  if (hasOwn(data, 'cor')) {
    payload.cor = normalizeText(data.cor);
  }

  return payload;
}
