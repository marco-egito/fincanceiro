export type ImportSourceType = 'ofx' | 'csv' | 'invoice_pdf';

export interface ImportIdentityInput {
  origem: ImportSourceType;
  sourceRecordKey: string;
  data: string;
  valor: number;
  descricao: string;
  tipoOriginal: string;
}

function normalizeImportText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

function hashString(value: string): string {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(36);
}

export function buildImportFingerprint(input: ImportIdentityInput): string {
  const normalizedPayload = [
    input.origem,
    input.sourceRecordKey,
    input.data,
    input.valor.toFixed(2),
    normalizeImportText(input.descricao),
    normalizeImportText(input.tipoOriginal),
  ].join('|');

  return `imp_${hashString(normalizedPayload)}`;
}

export function buildImportRegistryId(
  userId: string,
  contaId: string,
  fingerprint: string
): string {
  return `registry_${userId}_${contaId}_${fingerprint}`;
}
